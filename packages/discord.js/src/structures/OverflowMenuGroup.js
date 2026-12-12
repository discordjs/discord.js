import { MenuActionItemComponent } from './MenuActionItemComponent.js';

/**
 * Represents an overflow menu group
 */
export class OverflowMenuGroup {
  constructor({ components, ...data }) {
    /**
     * The API data associated with this overflow menu group
     *
     * @type {APIOverflowMenuGroup}
     */
    this.data = data;

    /**
     * The menu action items in this overflow menu group
     *
     * @type {MenuActionItemComponent[]}
     * @readonly
     */
    this.components = components.map(item => new MenuActionItemComponent(item));
  }

  /**
   * The label of the group
   *
   * @type {?string}
   * @readonly
   */
  get label() {
    return this.data.label ?? null;
  }

  /**
   * Returns the API-compatible JSON for this overflow menu group
   *
   * @returns {APIOverflowMenuGroup}
   */
  toJSON() {
    return { ...this.data, components: this.components.map(item => item.toJSON()) };
  }
}
