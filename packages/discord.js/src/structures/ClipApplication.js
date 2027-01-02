import { DetailedApplication } from './interfaces/DetailedApplication.js';

/**
 * @typedef {ClientApplicationInstallParams} ClipApplicationInstallParams
 */

/**
 * Represents a clip application.
 *
 * @extends {DetailedApplication}
 */
export class ClipApplication extends DetailedApplication {
  _patch(data) {
    super._patch(data);

    /**
     * The redirect URIs for this application
     *
     * @type {string[]}
     */
    this.redirectURIs = data.redirect_uris ?? [];

    if ('slug' in data) {
      /**
       * If this application is a game sold on Discord, the URL slug that links to the store page
       *
       * @type {?string}
       */
      this.slug = data.slug;
    } else {
      this.slug ??= null;
    }

    if ('primary_sku_id' in data) {
      /**
       * If this application is a game sold on Discord, the id of the “Game SKU” that is created, if exists
       *
       * @type {?Snowflake}
       */
      this.primarySKUId = data.primary_sku_id;
    } else {
      this.primarySKUId ??= null;
    }
  }
}
