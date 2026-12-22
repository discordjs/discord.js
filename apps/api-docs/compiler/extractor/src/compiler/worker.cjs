const { inputs } = require('./inputs.cjs');
const tracker = inputs();
tracker.begin();
const { extract, openCompiler } = require('./bridge.cjs');
const { writeOutput } = require('./output.cjs');
const profile = require('./profile.cjs');
const fs = require('node:fs');
const path = require('node:path');
const childProcess = require('node:child_process');
const spawn = childProcess.spawn;
// Include the native executable, which lives outside the compiler JS package.
childProcess.spawn = function(command, ...args) { tracker.record('content', command); return spawn.call(this, command, ...args); };
tracker.end();
let compiler;
let startupInputs;
let previous;
let key;
let executions = 0;
let restart = false;
let resolutionInputs;
let prosePlan;
function close() { compiler?.native?.close(); compiler = undefined; }
function line(value) { writeOutput(value, undefined, '\n'); }
const readline = require('node:readline').createInterface({ input: process.stdin, crlfDelay: Infinity });
readline.on('line', message => {
  try {
    const request = JSON.parse(message);
    if (request.close) { close(); readline.close(); process.stdin.destroy(); return; }
    const args = request.arguments;
    if (!Array.isArray(args) || args.length !== 9 || !args.every(value => typeof value === 'string')) throw new Error('Invalid compiler session request');
    const nextKey = JSON.stringify([args, request.identity]);
    profile.reset();
    const validation = profile.phase('ts.session_validate');
    if (compiler && (restart || key !== nextKey || !tracker.matches(startupInputs)
      || resolutionInputs && !tracker.matches(resolutionInputs))) {
      validation();
      line({ status: 'restart' });
      return;
    }
    const reused = !request.fresh && previous && tracker.matches(previous);
    validation();
    if (reused) { line({ status: 'reused', compiler_reused: true, executions }); profile.finish(); return; }
    // Recycle after a bounded number of executions, not unchanged-result hits.
    if (executions >= 32) { line({ status: 'restart' }); return; }
    const compilerReused = Boolean(compiler);
    if (!compiler) {
      tracker.begin();
      const startup = profile.phase('ts.compiler_startup');
      compiler = openCompiler(args[1], args[3] || undefined, tracker);
      compiler.grainInputs = { trackResolution(filename, specifier) {
        // Node does not expose cache invalidation for require.resolve. Guard its
        // candidate package trees; restart when one changes, including symlinks
        // or a newly installed package higher in the lookup chain.
        if (specifier.startsWith('#')) { restart = true; return; }
        tracker.protect(() => {
          if (specifier.startsWith('.') || path.isAbsolute(specifier)) {
            const candidate = path.resolve(path.dirname(filename), specifier);
            for (const suffix of ['', '.json', '.js']) tracker.tree(candidate + suffix);
          } else {
            const name = specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
            const from = require('node:module').createRequire(filename);
            for (const directory of from.resolve.paths(name) ?? []) {
              const candidate = path.join(directory, name);
              tracker.tree(candidate, new Set(), true);
              // Package exports cannot target node_modules. Legacy main and
              // direct subpath resolution can, so cover those explicitly.
              const subpath = specifier.slice(name.length + 1);
              if (subpath.split('/').includes('node_modules')) tracker.tree(path.join(candidate, subpath));
              try {
                const main = JSON.parse(fs.readFileSync(path.join(candidate, 'package.json'), 'utf8')).main;
                if (typeof main === 'string') {
                  for (const suffix of ['', '.json', '.js', '.node']) {
                    tracker.tree(path.resolve(candidate, main) + suffix, new Set(), !main.split('/').includes('node_modules'));
                  }
                }
              } catch (error) { if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error; }
            }
          }
        });
      } };
      tracker.tree(compiler.grainCompilerRoot);
      // Node's package resolver caches lookups internally. Track the platform
      // package candidates as well as the executable that spawn actually uses.
      let compilerManifest = {};
      try { compilerManifest = JSON.parse(fs.readFileSync(path.join(compiler.grainCompilerRoot, 'package.json'), 'utf8')); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
      for (let dir = compiler.grainCompilerRoot;; dir = path.dirname(dir)) {
        for (const name of Object.keys(compilerManifest.optionalDependencies ?? {})) {
          if (!name.endsWith(`-${process.platform}-${process.arch}`)) continue;
          const candidate = path.join(dir, 'node_modules', name);
          tracker.record('realpath', candidate);
          tracker.record('content', path.join(candidate, 'package.json'));
        }
        if (path.dirname(dir) === dir) break;
      }
      // Native initialization is lazy. Force it into the startup observations.
      compiler.native?.api.createSnapshot().dispose();
      startup();
      const boot = tracker.end();
      startupInputs = boot.stable ? boot.observations : undefined;
      key = nextKey;
    }
    const eligible = request.prose && compiler.native && args[4] === '[]' && args[6] === '[]';
    const entry = args[0];
    const prose = eligible ? {
      previous: !request.fresh && request.has_baseline && prosePlan && tracker.matches(previous, entry) ? prosePlan : undefined,
    } : undefined;
    function run(prose) {
      tracker.begin();
      // Manifests and lockfiles are inputs even when resolution is unchanged.
      for (let dir = path.dirname(args[1]);; dir = path.dirname(dir)) {
        for (const name of ['package.json', 'tsconfig.json', 'pnpm-lock.yaml', 'package-lock.json', 'yarn.lock', 'bun.lock', 'bun.lockb']) tracker.record('content', path.join(dir, name));
        if (path.dirname(dir) === dir) break;
      }
      const output = extract(args, compiler, true, prose);
      if (!output) throw new Error('No declaration entry found');
      return { output, capture: tracker.end() };
    }
    function verified(output, capture) {
      return !restart && startupInputs && capture.stable && !output.input_discovery_error
        && tracker.matches(capture.observations) && tracker.matches(startupInputs);
    }
    let { output, capture } = run(prose);
    if (output.documentation_edits) {
      // Carry observations from skipped export traversal forward. Validate
      // old observations as well as fresh ones before sending a patch.
      if (tracker.matches(previous, entry) && tracker.carryForward(previous, capture, entry)
        && verified(output, capture)) {
        previous = capture.observations;
        executions++;
        line({ status: 'patched', compiler_reused: true });
        line(output);
        profile.finish();
        return;
      }
      prose.previous = undefined;
      ({ output, capture } = run(prose));
    }
    resolutionInputs = capture.guards;
    previous = verified(output, capture) ? capture.observations : undefined;
    prosePlan = previous ? prose?.captured : undefined;
    if (!previous) {
      output.input_discovery_error ??= 'Session input verification incomplete or inputs changed during extraction';
      // An incomplete guard cannot establish that Node's opaque module resolver
      // is still valid either. The next request must get a clean worker.
      restart = true;
    }
    executions++;
    line({ status: 'extracted', compiler_reused: compilerReused, executions, prose_baseline: Boolean(prosePlan) });
    const serialize = profile.phase('ts.serialize');
    line(output);
    serialize();
    profile.finish();
  } catch (error) {
    previous = undefined;
    try { close(); } catch {}
    line({ status: 'error', error: error.stack ?? String(error) });
    readline.close(); process.stdin.destroy();
  }
});
readline.on('close', close);
process.on('SIGTERM', () => { close(); process.exit(0); });
