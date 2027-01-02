import { Collection } from '@discordjs/collection';
import { Routes } from 'discord-api-types/v10';
import { ApplicationCommandManager } from '../managers/ApplicationCommandManager.js';
import { ApplicationEmojiManager } from '../managers/ApplicationEmojiManager.js';
import { EntitlementManager } from '../managers/EntitlementManager.js';
import { SubscriptionManager } from '../managers/SubscriptionManager.js';
import { ApplicationFlagsBitField } from '../util/ApplicationFlagsBitField.js';
import { resolveImage } from '../util/DataResolver.js';
import { ActivityInstance } from './ActivityInstance.js';
import { ApplicationRoleConnectionMetadata } from './ApplicationRoleConnectionMetadata.js';
import { DetailedApplication } from './interfaces/DetailedApplication.js';
import { SKU } from './SKU.js';

/**
 * @typedef {Object} ClientApplicationInstallParams
 * @property {OAuth2Scopes[]} scopes Scopes that will be set upon adding this application
 * @property {Readonly<PermissionsBitField>} permissions Permissions that will be requested for the integrated role
 */

/**
 * Represents a client application.
 *
 * @extends {DetailedApplication}
 */
export class ClientApplication extends DetailedApplication {
  constructor(client, data) {
    super(client, data);

    /**
     * The application command manager for this application
     *
     * @type {ApplicationCommandManager}
     */
    this.commands = new ApplicationCommandManager(this.client);

    /**
     * The application emoji manager for this application
     *
     * @type {ApplicationEmojiManager}
     */
    this.emojis = new ApplicationEmojiManager(this);

    /**
     * The entitlement manager for this application
     *
     * @type {EntitlementManager}
     */
    this.entitlements = new EntitlementManager(this.client);

    /**
     * The subscription manager for this application
     *
     * @type {SubscriptionManager}
     */
    this.subscriptions = new SubscriptionManager(this.client);
  }

  /**
   * Options used for editing an application.
   *
   * @typedef {Object} ClientApplicationEditOptions
   * @property {string} [customInstallURL] The application's custom installation URL
   * @property {string} [description] The application's description
   * @property {string} [roleConnectionsVerificationURL] The application's role connection verification URL
   * @property {ClientApplicationInstallParams} [installParams]
   * Settings for the application's default in-app authorization
   * @property {ApplicationFlagsResolvable} [flags] The flags for the application
   * @property {?(BufferResolvable|Base64Resolvable)} [icon] The application's icon
   * @property {?(BufferResolvable|Base64Resolvable)} [coverImage] The application's cover image
   * @property {string} [interactionsEndpointURL] The application's interaction endpoint URL
   * @property {string} [eventWebhooksURL] The application's event webhooks URL
   * @property {ApplicationWebhookEventStatus.Enabled|ApplicationWebhookEventStatus.Disabled} [eventWebhooksStatus]
   * The application's event webhooks status.
   * @property {ApplicationWebhookEventType[]} [eventWebhooksTypes] The application's event webhooks types
   * @property {string[]} [tags] The application's tags
   */

  /**
   * Edits this application.
   *
   * @param {ClientApplicationEditOptions} [options] The options for editing this application
   * @returns {Promise<ClientApplication>}
   */
  async edit({
    customInstallURL,
    description,
    roleConnectionsVerificationURL,
    installParams,
    flags,
    icon,
    coverImage,
    interactionsEndpointURL,
    eventWebhooksURL,
    eventWebhooksStatus,
    eventWebhooksTypes,
    tags,
  } = {}) {
    const data = await this.client.rest.patch(Routes.currentApplication(), {
      body: {
        custom_install_url: customInstallURL,
        description,
        role_connections_verification_url: roleConnectionsVerificationURL,
        install_params: installParams,
        // `flags` is still documented to be a `number`.
        flags: flags === undefined ? undefined : Number(ApplicationFlagsBitField.resolve(flags)),
        icon: icon && (await resolveImage(icon)),
        cover_image: coverImage && (await resolveImage(coverImage)),
        interactions_endpoint_url: interactionsEndpointURL,
        event_webhooks_url: eventWebhooksURL,
        event_webhooks_status: eventWebhooksStatus,
        event_webhooks_types: eventWebhooksTypes,
        tags,
      },
    });

    this._patch(data);
    return this;
  }

  /**
   * Obtains this application from Discord.
   *
   * @returns {Promise<ClientApplication>}
   */
  async fetch() {
    const data = await this.client.rest.get(Routes.currentApplication());
    this._patch(data);
    return this;
  }

  /**
   * Gets this application's role connection metadata records
   *
   * @returns {Promise<ApplicationRoleConnectionMetadata[]>}
   */
  async fetchRoleConnectionMetadataRecords() {
    const metadata = await this.client.rest.get(Routes.applicationRoleConnectionMetadata(this.client.user.id));
    return metadata.map(data => new ApplicationRoleConnectionMetadata(data));
  }

  /**
   * Data for creating or editing an application role connection metadata.
   *
   * @typedef {Object} ApplicationRoleConnectionMetadataEditOptions
   * @property {string} name The name of the metadata field
   * @property {?LocalizationMap} [nameLocalizations] The name localizations for the metadata field
   * @property {string} description The description of the metadata field
   * @property {?LocalizationMap} [descriptionLocalizations] The description localizations for the metadata field
   * @property {string} key The dictionary key of the metadata field
   * @property {ApplicationRoleConnectionMetadataType} type The type of the metadata field
   */

  /**
   * Updates this application's role connection metadata records
   *
   * @param {ApplicationRoleConnectionMetadataEditOptions[]} records The new role connection metadata records
   * @returns {Promise<ApplicationRoleConnectionMetadata[]>}
   */
  async editRoleConnectionMetadataRecords(records) {
    const newRecords = await this.client.rest.put(Routes.applicationRoleConnectionMetadata(this.client.user.id), {
      body: records.map(record => ({
        type: record.type,
        key: record.key,
        name: record.name,
        name_localizations: record.nameLocalizations,
        description: record.description,
        description_localizations: record.descriptionLocalizations,
      })),
    });

    return newRecords.map(data => new ApplicationRoleConnectionMetadata(data));
  }

  /**
   * Gets this application's SKUs
   *
   * @returns {Promise<Collection<Snowflake, SKU>>}
   */
  async fetchSKUs() {
    const skus = await this.client.rest.get(Routes.skus(this.id));
    return skus.reduce((coll, sku) => coll.set(sku.id, new SKU(this.client, sku)), new Collection());
  }

  /**
   * Fetches an activity instance for this application.
   *
   * @param {string} instanceId The id of the activity instance
   * @returns {Promise<ActivityInstance>}
   */
  async fetchActivityInstance(instanceId) {
    const data = await this.client.rest.get(Routes.applicationActivityInstance(this.id, instanceId));
    return new ActivityInstance(this.client, data);
  }
}
