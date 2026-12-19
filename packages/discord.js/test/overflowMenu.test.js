import { deepStrictEqual, strictEqual } from 'node:assert/strict';
import { ComponentType, MenuActionItemStyle } from 'discord-api-types/v10';
import {
  ActionRow,
  MenuActionItemComponent,
  OverflowMenuComponent,
  OverflowMenuGroup,
  SectionComponent,
} from '../src/index.js';
import { createComponent, findComponentByCustomId } from '../src/util/Components.js';

const overflowMenu = {
  type: ComponentType.OverflowMenu,
  id: 3,
  groups: [
    {
      label: 'Additional Actions',
      components: [
        {
          type: ComponentType.MenuActionItem,
          id: 4,
          custom_id: 'kick',
          label: 'Kick',
          style: MenuActionItemStyle.Default,
        },
        {
          type: ComponentType.MenuActionItem,
          id: 5,
          custom_id: 'ban',
          label: 'Ban',
          style: MenuActionItemStyle.Danger,
        },
      ],
    },
    {
      components: [
        {
          type: ComponentType.MenuActionItem,
          id: 6,
          label: 'View History',
          style: MenuActionItemStyle.Link,
          url: 'https://discord.com/developers/docs',
        },
      ],
    },
  ],
};

const row = {
  type: ComponentType.ActionRow,
  id: 1,
  components: [{ type: ComponentType.Button, id: 2, custom_id: 'mute', label: 'Mute', style: 1 }, overflowMenu],
};

const section = {
  type: ComponentType.Section,
  id: 7,
  components: [{ type: ComponentType.TextDisplay, id: 8, content: 'Choose an action.' }],
  accessory: overflowMenu,
};

// Structures
const menu = createComponent(overflowMenu);
strictEqual(menu instanceof OverflowMenuComponent, true);
strictEqual(menu.groups.length, 2);
strictEqual(menu.groups[0] instanceof OverflowMenuGroup, true);
strictEqual(menu.groups[0].label, 'Additional Actions');
strictEqual(menu.groups[1].label, null);
strictEqual(menu.groups[0].components[1] instanceof MenuActionItemComponent, true);
strictEqual(menu.groups[0].components[1].style, MenuActionItemStyle.Danger);
strictEqual(menu.groups[1].components[0].customId, null);
strictEqual(menu.groups[1].components[0].url, 'https://discord.com/developers/docs');
deepStrictEqual(menu.toJSON(), overflowMenu);
strictEqual(menu.equals(overflowMenu), true);

// The style is optional and defaults to Default
const noStyle = new MenuActionItemComponent({ type: ComponentType.MenuActionItem, custom_id: 'x', label: 'X' });
strictEqual(noStyle.style, MenuActionItemStyle.Default);
strictEqual(noStyle.disabled, false);
strictEqual(noStyle.description, null);
strictEqual(noStyle.emoji, null);

// Overflow menus are kept as such inside action rows and section accessories
const actionRow = new ActionRow(row);
strictEqual(actionRow.components[1] instanceof OverflowMenuComponent, true);
deepStrictEqual(actionRow.toJSON(), row);
const sectionComponent = new SectionComponent(section);
strictEqual(sectionComponent.accessory instanceof OverflowMenuComponent, true);
deepStrictEqual(sectionComponent.toJSON(), section);

// Menu action items are found by custom id, in raw data and in structures
for (const components of [[row], [section], [actionRow], [sectionComponent]]) {
  strictEqual(findComponentByCustomId(components, 'ban').label, 'Ban');
  strictEqual(findComponentByCustomId(components, 'missing'), null);
}

const container = {
  type: ComponentType.Container,
  id: 9,
  components: [row, section],
};
strictEqual(findComponentByCustomId([container], 'kick').label, 'Kick');
strictEqual(findComponentByCustomId([createComponent(container)], 'kick').customId, 'kick');
