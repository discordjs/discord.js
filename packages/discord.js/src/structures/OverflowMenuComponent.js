'use strict';

const Component = require('./Component');
const OverflowMenuGroup = require('./OverflowMenuGroup');

/**
 * Represents an overflow menu component
 * @extends {Component}
 */
class OverflowMenuComponent extends Component {
  constructor({ groups, ...data }) {
    super(data);

    /**
     * The groups in this overflow menu
     * @type {OverflowMenuGroup[]}
     * @readonly
     */
    this.groups = groups.map(group => new OverflowMenuGroup(group));
  }

  /**
   * Returns the API-compatible JSON for this component
   * @returns {APIOverflowMenuComponent}
   */
  toJSON() {
    return { ...this.data, groups: this.groups.map(group => group.toJSON()) };
  }
}

module.exports = OverflowMenuComponent;
