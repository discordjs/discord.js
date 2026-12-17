'use strict';

const MenuActionItemComponent = require('./MenuActionItemComponent');

/**
 * Represents a group of menu action items in an overflow menu
 */
class OverflowMenuGroup {
  constructor({ components, ...data }) {
    /**
     * The API data associated with this overflow menu group
     * @type {APIOverflowMenuGroup}
     */
    this.data = data;

    /**
     * The menu action items in this overflow menu group
     * @type {MenuActionItemComponent[]}
     * @readonly
     */
    this.components = components.map(component => new MenuActionItemComponent(component));
  }

  /**
   * The label of this overflow menu group
   * @type {?string}
   * @readonly
   */
  get label() {
    return this.data.label ?? null;
  }

  /**
   * Returns the API-compatible JSON for this overflow menu group
   * @returns {APIOverflowMenuGroup}
   */
  toJSON() {
    return { ...this.data, components: this.components.map(component => component.toJSON()) };
  }
}

module.exports = OverflowMenuGroup;
