import { createComponent } from '../util/Components';

/**
 * Represents an item in a media gallery
 */
export class CollapsibleItem {
  constructor({ components, ...data }) {
    /**
     * The API data associated with this component
     *
     * @type {APIMediaGalleryItem}
     */
    this.data = data;

    /**
     * The media associated with this media gallery item
     *
     * @type {UnfurledMediaItem}
     * @readonly
     */
    this.components = components.map(component => createComponent(component));
  }

  /**
   * The description of this collapsible item
   *
   * @type {?string}
   * @readonly
   */
  get description() {
    return this.data.description ?? null;
  }

  /**
   * The label of this collapsible item
   *
   * @type {?string}
   * @readonly
   */
  get label() {
    return this.data.label ?? null;
  }

  /**
   * Whether this collapsible item is expanded
   *
   * @type {boolean}
   * @readonly
   */
  get expanded() {
    return this.data.expanded ?? false;
  }

  /**
   * Returns the API-compatible JSON for this component
   *
   * @returns {APICollapsibleItem}
   */
  toJSON() {
    return { ...this.data, components: this.components.map(component => component.toJSON()) };
  }
}
