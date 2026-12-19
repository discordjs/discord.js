'use strict';

/* eslint-env jest */

const { ActionRow, ContainerComponent } = require('../src');

describe('Component#equals', () => {
  test('compares container children', () => {
    const containerA = new ContainerComponent({ type: 17, id: 1, components: [{ type: 10, id: 2, content: 'a' }] });
    const containerB = new ContainerComponent({ type: 17, id: 1, components: [{ type: 10, id: 2, content: 'b' }] });

    expect(containerA.equals(containerB)).toBe(false);
    expect(containerA.equals(containerA.toJSON())).toBe(true);
    expect(containerA.equals(new ContainerComponent(containerA.toJSON()))).toBe(true);
  });

  test('compares action row children', () => {
    const row = {
      type: 1,
      id: 1,
      components: [{ type: 2, id: 2, style: 1, custom_id: 'a', label: 'A' }],
    };
    const rowA = new ActionRow(row);
    const rowB = new ActionRow({ ...row, components: [{ ...row.components[0], label: 'B' }] });

    expect(rowA.equals(rowB)).toBe(false);
    expect(rowA.equals(row)).toBe(true);
    expect(rowA.toJSON()).toEqual(row);
  });
});
