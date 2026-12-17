'use strict';

const { createComponent } = require('../util/Components');

/**
 * Represents an item in a collapsible component
 */
class CollapsibleItem {
  constructor({ components, ...data }) {
    /**
     * The API data associated with this collapsible item
     * @type {APICollapsibleItem}
     */
    this.data = data;

    /**
     * The components in this collapsible item
     * @type {Component[]}
     * @readonly
     */
    this.components = components.map(component => createComponent(component));
  }

  /**
   * The label of this collapsible item
   * @type {string}
   * @readonly
   */
  get label() {
    return this.data.label;
  }

  /**
   * The description of this collapsible item
   * @type {?string}
   * @readonly
   */
  get description() {
    return this.data.description ?? null;
  }

  /**
   * Whether this collapsible item is expanded when the message is first displayed
   * @type {boolean}
   * @readonly
   */
  get expanded() {
    return this.data.expanded ?? false;
  }

  /**
   * Returns the API-compatible JSON for this collapsible item
   * @returns {APICollapsibleItem}
   */
  toJSON() {
    return { ...this.data, components: this.components.map(component => component.toJSON()) };
  }
}

module.exports = CollapsibleItem;
