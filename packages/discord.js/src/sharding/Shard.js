/* eslint-disable promise/prefer-await-to-callbacks, promise/prefer-await-to-then, no-use-before-define */
import path from 'node:path';
import process from 'node:process';
import { setTimeout, clearTimeout } from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';
import { SHARE_ENV } from 'node:worker_threads';
import { AsyncEventEmitter } from '@vladfrangu/async_event_emitter';
import { DiscordjsError, ErrorCodes } from '../errors/index.js';
import { ShardEvents } from '../util/ShardEvents.js';
import { makeError, makePlainError } from '../util/Util.js';

let childProcess = null;
let Worker = null;

/**
 * A self-contained shard created by the {@link ShardingManager}. Each one has a {@link ChildProcess} that contains
 * an instance of the bot and its {@link Client}. When its child process/worker exits for any reason, the shard will
 * spawn a new one to replace it as necessary.
 *
 * @extends {AsyncEventEmitter}
 */
export class Shard extends AsyncEventEmitter {
  constructor(manager, id) {
    super();

    switch (manager.mode) {
      case 'process':
        childProcess = process.getBuiltinModule('node:child_process');
        break;
      case 'worker':
        Worker = process.getBuiltinModule('node:worker_threads').Worker;
        break;
      default:
        throw new Error(`Invalid sharding mode in Shard ${id}`);
    }

    /**
     * Manager that created the shard
     *
     * @type {ShardingManager}
     */
    this.manager = manager;

    /**
     * The shard's id in the manager
     *
     * @type {number}
     */
    this.id = id;

    /**
     * Whether to pass silent flag to the shard's process (only when {@link ShardingManager#mode} is `process`)
     *
     * @type {boolean}
     */
    this.silent = manager.silent;

    /**
     * Arguments for the shard's process/worker
     *
     * @type {string[]}
     */
    this.args = manager.shardArgs ?? [];

    /**
     * Arguments for the shard's process/worker executable
     *
     * @type {string[]}
     */
    this.execArgv = manager.execArgv;

    /**
     * Environment variables for the shard's process, or workerData for the shard's worker
     *
     * @type {Object}
     */
    this.env = {
      ...process.env,
      SHARDING_MANAGER: true,
      SHARDS: this.id,
      SHARD_COUNT: this.manager.totalShards,
      DISCORD_TOKEN: this.manager.token,
    };

    /**
     * Whether the shard's {@link Client} is ready
     *
     * @type {boolean}
     */
    this.ready = false;

    /**
     * Process of the shard (if {@link ShardingManager#mode} is `process`)
     *
     * @type {?ChildProcess}
     */
    this.process = null;

    /**
     * Worker of the shard (if {@link ShardingManager#mode} is `worker`)
     *
     * @type {?Worker}
     */
    this.worker = null;

    /**
     * Pending evaluations keyed by script
     *
     * @type {Map<string, PromiseWithResolvers>}
     * @private
     */
    this._evals = new Map();

    /**
     * Pending property fetches keyed by property path
     *
     * @type {Map<string, PromiseWithResolvers>}
     * @private
     */
    this._fetches = new Map();

    /**
     * Listener for messages from the current process/worker
     *
     * @type {Function}
     * @private
     */
    this._messageListener = this._handleMessage.bind(this);

    /**
     * Listener function for the {@link ChildProcess}' `exit` event
     *
     * @type {Function}
     * @private
     */
    this._exitListener = null;
  }

  /**
   * Forks a child process or creates a worker thread for the shard.
   * <warn>You should not need to call this manually.</warn>
   *
   * @param {number} [timeout=30000] The amount in milliseconds to wait until the {@link Client} has become ready
   * before resolving (`-1` or `Infinity` for no wait)
   * @returns {Promise<ChildProcess>}
   */
  async spawn(timeout = 30_000) {
    if (this.process) throw new DiscordjsError(ErrorCodes.ShardingProcessExists, this.id);
    if (this.worker) throw new DiscordjsError(ErrorCodes.ShardingWorkerExists, this.id);

    this._exitListener = this._handleExit.bind(this, undefined, timeout);

    switch (this.manager.mode) {
      case 'process':
        this.process = childProcess.fork(path.resolve(this.manager.file), this.args, {
          env: this.env,
          execArgv: this.execArgv,
          silent: this.silent,
        });
        break;
      case 'worker':
        this.worker = new Worker(path.resolve(this.manager.file), {
          workerData: this.env,
          env: SHARE_ENV,
          execArgv: this.execArgv,
          argv: this.args,
        });
        break;
      default:
        break;
    }

    const child = this.process ?? this.worker;
    child.on('message', this._messageListener).on('exit', this._exitListener);

    /**
     * Emitted upon the creation of the shard's child process/worker.
     *
     * @event Shard#spawn
     * @param {ChildProcess|Worker} process Child process/worker that was created
     */
    this.emit(ShardEvents.Spawn, child);

    if (timeout === -1 || timeout === Infinity) return child;
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(spawnTimeoutTimer);
        this.off('ready', onReady);
        this.off('disconnect', onDisconnect);
        this.off('death', onDeath);
      };

      const onReady = () => {
        cleanup();
        resolve(child);
      };

      const onDisconnect = () => {
        cleanup();
        reject(new DiscordjsError(ErrorCodes.ShardingReadyDisconnected, this.id));
      };

      const onDeath = () => {
        cleanup();
        reject(new DiscordjsError(ErrorCodes.ShardingReadyDied, this.id));
      };

      const onTimeout = () => {
        cleanup();
        reject(new DiscordjsError(ErrorCodes.ShardingReadyTimeout, this.id));
      };

      const spawnTimeoutTimer = setTimeout(onTimeout, timeout);
      this.once('ready', onReady);
      this.once('disconnect', onDisconnect);
      this.once('death', onDeath);
    });
  }

  /**
   * Immediately kills the shard's process/worker and does not restart it.
   */
  kill() {
    if (this.process) {
      this.process.removeListener('exit', this._exitListener);
      this.process.kill();
    } else {
      this.worker.removeListener('exit', this._exitListener);
      this.worker.terminate();
    }

    this._handleExit(false);
  }

  /**
   * Options used to respawn a shard.
   *
   * @typedef {Object} ShardRespawnOptions
   * @property {number} [delay=500] How long to wait between killing the process/worker and
   * restarting it (in milliseconds)
   * @property {number} [timeout=30000] The amount in milliseconds to wait until the {@link Client}
   * has become ready before resolving (`-1` or `Infinity` for no wait)
   */

  /**
   * Kills and restarts the shard's process/worker.
   *
   * @param {ShardRespawnOptions} [options] Options for respawning the shard
   * @returns {Promise<ChildProcess>}
   */
  async respawn({ delay = 500, timeout = 30_000 } = {}) {
    this.kill();
    if (delay > 0) await sleep(delay);
    return this.spawn(timeout);
  }

  /**
   * Sends a message to the shard's process/worker.
   *
   * @param {*} message Message to send to the shard
   * @returns {Promise<Shard>}
   */
  async send(message) {
    return new Promise((resolve, reject) => {
      if (this.process) {
        this.process.send(message, err => {
          if (err) reject(err);
          else resolve(this);
        });
      } else {
        this.worker.postMessage(message);
        resolve(this);
      }
    });
  }

  /**
   * Fetches a client property value of the shard.
   *
   * @param {string} prop Name of the client property to get, using periods for nesting
   * @returns {Promise<*>}
   * @example
   * shard.fetchClientValue('guilds.cache.size')
   *   .then(count => console.log(`${count} guilds in shard ${shard.id}`))
   *   .catch(console.error);
   */
  async fetchClientValue(prop) {
    return this._request('_fetchProp', prop);
  }

  /**
   * Evaluates a script or function on the shard, in the context of the {@link Client}.
   *
   * @param {string|Function} script JavaScript to run on the shard
   * @param {*} [context] The context for the eval
   * @returns {Promise<*>} Result of the script execution
   */
  async eval(script, context) {
    // Stringify the script if it's a Function
    const _eval = typeof script === 'function' ? `(${script})(this, ${JSON.stringify(context)})` : script;

    return this._request('_eval', _eval);
  }

  /**
   * Sends a request to the current child, sharing pending requests for the same key.
   *
   * @param {'_eval'|'_fetchProp'} type The request type
   * @param {string} key The script or property path
   * @returns {Promise<*>}
   * @private
   */
  _request(type, key) {
    if (!this.process && !this.worker) {
      return Promise.reject(new DiscordjsError(ErrorCodes.ShardingNoChildExists, this.id));
    }

    const requests = type === '_eval' ? this._evals : this._fetches;
    const pending = requests.get(key);
    if (pending) return pending.promise;

    const request = Promise.withResolvers();
    requests.set(key, request);
    this.send({ [type]: key }).catch(error => {
      // A replacement child may already have a new request for the same key.
      if (requests.get(key) !== request) return;
      requests.delete(key);
      request.reject(error);
    });
    return request.promise;
  }

  /**
   * Sends a result or error back to the child that requested it.
   *
   * @param {Object} response The original request identifiers
   * @param {Promise<*>} result The result of the manager operation
   * @private
   */
  async _respond(response, result) {
    const child = this.process ?? this.worker;
    const isCurrent = () => child === (this.process ?? this.worker) && child.connected !== false;
    try {
      response._result = await result;
    } catch (error) {
      response._error = makePlainError(error);
    }

    if (!isCurrent()) return;
    try {
      await this.send(response);
    } catch (error) {
      if (isCurrent()) this.emit(ShardEvents.Error, error);
    }
  }

  /**
   * Handles a message received from the child process/worker.
   *
   * @param {*} message Message received
   * @private
   */
  _handleMessage(message) {
    if (message) {
      // Shard is ready
      if (message._ready) {
        this.ready = true;
        /**
         * Emitted upon the shard's {@link Client#event:clientReady} event.
         *
         * @event Shard#ready
         */
        this.emit(ShardEvents.Ready);
        return;
      }

      // Shard has disconnected
      if (message._disconnect) {
        this.ready = false;
        /**
         * Emitted upon the shard's {@link WebSocketShardEvents#Closed} event.
         *
         * @event Shard#disconnect
         */
        this.emit(ShardEvents.Disconnect);
        return;
      }

      // Shard has resumed
      if (message._resume) {
        this.ready = true;
        /**
         * Emitted upon the shard's {@link WebSocketShardEvents#Resumed} event.
         *
         * @event Shard#resume
         */
        this.emit(ShardEvents.Resume);
        return;
      }

      // Shard is requesting a property fetch
      if (message._sFetchProp) {
        const resp = { _sFetchProp: message._sFetchProp, _sFetchPropShard: message._sFetchPropShard };
        this._respond(resp, this.manager.fetchClientValues(message._sFetchProp, message._sFetchPropShard));
        return;
      }

      // Shard is requesting an eval broadcast
      if (message._sEval) {
        const resp = { _sEval: message._sEval, _sEvalShard: message._sEvalShard };
        this._respond(resp, this.manager._performOnShards('eval', [message._sEval], message._sEvalShard));
        return;
      }

      // Shard is requesting a respawn of all shards
      if (message._sRespawnAll) {
        const { shardDelay, respawnDelay, timeout } = message._sRespawnAll;
        this.manager.respawnAll({ shardDelay, respawnDelay, timeout }).catch(() => {
          // Do nothing
        });
        return;
      }

      // Settle replies before forwarding the message to user listeners.
      if (message._eval !== undefined || message._fetchProp !== undefined) {
        const requests = message._eval === undefined ? this._fetches : this._evals;
        const key = message._eval ?? message._fetchProp;
        const request = requests.get(key);
        if (request) {
          requests.delete(key);
          if (message._error) request.reject(makeError(message._error));
          else request.resolve(message._result);
        }
      }
    }

    /**
     * Emitted upon receiving a message from the child process/worker.
     *
     * @event Shard#message
     * @param {*} message Message that was received
     */
    this.emit(ShardEvents.Message, message);
  }

  /**
   * Handles the shard's process/worker exiting.
   *
   * @param {boolean} [respawn=this.manager.respawn] Whether to spawn the shard again
   * @param {number} [timeout] The amount in milliseconds to wait until the {@link Client}
   * has become ready (`-1` or `Infinity` for no wait)
   * @private
   */
  _handleExit(respawn = this.manager.respawn, timeout = undefined) {
    const child = this.process ?? this.worker;
    child.removeListener('message', this._messageListener);

    /**
     * Emitted upon the shard's child process/worker exiting.
     *
     * @event Shard#death
     * @param {ChildProcess|Worker} process Child process/worker that exited
     */
    this.emit(ShardEvents.Death, child);

    this.ready = false;
    this.process = null;
    this.worker = null;
    for (const requests of [this._evals, this._fetches]) {
      for (const request of requests.values()) {
        request.reject(new DiscordjsError(ErrorCodes.ShardingNoChildExists, this.id));
      }

      requests.clear();
    }

    if (respawn) this.spawn(timeout).catch(error => this.emit(ShardEvents.Error, error));
  }
}
