import { deepStrictEqual, strictEqual } from 'node:assert/strict';
import { ActionRow, ContainerComponent, Embed, EmbedType } from '../src/index.js';

const containerA = new ContainerComponent({ type: 17, id: 1, components: [{ type: 10, id: 2, content: 'a' }] });
const containerB = new ContainerComponent({ type: 17, id: 1, components: [{ type: 10, id: 2, content: 'b' }] });

strictEqual(containerA.equals(containerB), false);
strictEqual(containerA.equals(containerA.toJSON()), true);
strictEqual(containerA.equals(new ContainerComponent(containerA.toJSON())), true);

const embed = new Embed({ type: EmbedType.Components, components: [containerA.toJSON()] });
strictEqual(embed.equals({ type: EmbedType.Components, components: [containerA.toJSON()] }), true);
strictEqual(embed.equals({ type: EmbedType.Components, components: [containerB.toJSON()] }), false);
strictEqual(embed.equals({}), false);
strictEqual(new Embed({}).equals({ components: [] }), true);

const row = {
  type: 1,
  id: 1,
  components: [{ type: 2, id: 2, style: 1, custom_id: 'a', label: 'A' }],
};
const rowA = new ActionRow(row);
const rowB = new ActionRow({ ...row, components: [{ ...row.components[0], label: 'B' }] });

strictEqual(rowA.equals(rowB), false);
strictEqual(rowA.equals(row), true);
deepStrictEqual(rowA.toJSON(), row);
