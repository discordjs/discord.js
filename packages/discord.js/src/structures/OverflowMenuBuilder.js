'use strict';

const { OverflowMenuBuilder: BuildersOverflowMenu } = require('@discordjs/builders');
const { isJSONEncodable } = require('@discordjs/util');
const { toSnakeCase } = require('../util/Transformers');

/**
 * Represents an overflow menu builder.
 * @extends {BuildersOverflowMenu}
 */
class OverflowMenuBuilder extends BuildersOverflowMenu {
  constructor(data = {}) {
    super(toSnakeCase(data));
  }

  /**
   * Creates a new overflow menu builder from JSON data
   * @param {OverflowMenuBuilder|OverflowMenuComponent|APIOverflowMenuComponent} other The other data
   * @returns {OverflowMenuBuilder}
   */
  static from(other) {
    return new this(isJSONEncodable(other) ? other.toJSON() : other);
  }
}

module.exports = OverflowMenuBuilder;

/**
 * @external BuildersOverflowMenu
 * @see {@link https://discord.js.org/docs/packages/builders/stable/OverflowMenuBuilder:Class}
 */
