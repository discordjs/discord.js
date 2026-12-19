import { createComponent } from '../util/Components.js';

/**
 * Represents an item in a collapsible component
 */
export class CollapsibleItem {
  constructor({ components, ...data }) {
    /**
     * The API data associated with this collapsible item
     *
     * @type {APICollapsibleItem}
     */
    this.data = data;

    /**
     * The components in this collapsible item
     *
     * @type {Component[]}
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
   * @type {string}
   * @readonly
   */
  get label() {
    return this.data.label;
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
   * Returns the API-compatible JSON for this collapsible item
   *
   * @returns {APICollapsibleItem}
   */
  toJSON() {
    return { ...this.data, components: this.components.map(component => component.toJSON()) };
  }
}
