'use strict';

const CollapsibleItem = require('./CollapsibleItem');
const Component = require('./Component');

/**
 * Represents a collapsible component
 * @extends {Component}
 */
class CollapsibleComponent extends Component {
  constructor({ items, ...data }) {
    super(data);

    /**
     * The items in this collapsible
     * @type {CollapsibleItem[]}
     * @readonly
     */
    this.items = items.map(item => new CollapsibleItem(item));
  }

  /**
   * Returns the API-compatible JSON for this component
   * @returns {APICollapsibleComponent}
   */
  toJSON() {
    return { ...this.data, items: this.items.map(item => item.toJSON()) };
  }
}

module.exports = CollapsibleComponent;
