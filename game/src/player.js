// HEARTHWOOD — player: inventory, hotbar and the tools the player holds.
// Pure helpers over state: nothing here touches the canvas or the clock.
import { ITEMS, TOOLS } from './config.js';

export const BASE_SLOTS = 27;

/** How many inventory slots the player has (a backpack adds 9). */
export function slotCount(state) {
  return BASE_SLOTS + (hasItem(state, 'backpack', 1) ? 9 : 0);
}

/** Count of one item across inventory + hotbar. */
export function countItem(state, item) {
  const p = state.player;
  let n = p.inv[item] ?? 0;
  for (const h of p.hotbar) if (h === item) n += 1;
  return n;
}

export function hasItem(state, item, n = 1) {
  return countItem(state, item) >= n;
}

/** Add items to the inventory, stacking into the hotbar only when it holds them. */
export function addItem(state, item, n = 1) {
  const p = state.player;
  p.inv[item] = (p.inv[item] ?? 0) + n;
}

/** Remove items, hotbar first, then the inventory pile. */
export function removeItem(state, item, n = 1) {
  const p = state.player;
  let left = n;
  for (let i = 0; i < p.hotbar.length && left > 0; i += 1) {
    if (p.hotbar[i] === item) { p.hotbar[i] = null; left -= 1; }
  }
  if (left > 0) p.inv[item] = Math.max(0, (p.inv[item] ?? 0) - left);
}

/** The tool in the selected hotbar slot, or null when the slot is empty. */
export function equippedTool(player) {
  const item = player.hotbar[player.sel];
  return item && TOOLS[item] ? item : null;
}

/** The light radius the player carries (torch / lantern / none). */
export function lightRadius(player) {
  const tool = equippedTool(player);
  if (tool && TOOLS[tool].light) return TOOLS[tool].light;
  return 0;
}

/** Use the selected hotbar item: eat food, apply a bandage, place a tool. */
export function useSelected(state) {
  const p = state.player;
  const item = p.hotbar[p.sel];
  if (!item) return 'empty';
  const def = ITEMS[item];
  if (def && def.food) {
    removeItem(state, item, 1);
    p.hunger = Math.min(100, p.hunger + def.food);
    return `ate ${def.name} (+${def.food} hunger)`;
  }
  if (item === 'bandage') {
    if (p.hp >= p.maxHp) return 'already full health';
    removeItem(state, 'bandage', 1);
    p.hp = Math.min(p.maxHp, p.hp + 30);
    return 'bandaged (+30 HP)';
  }
  return 'held';
}

/** Move an inventory item into a hotbar slot (or swap back). */
export function assignHotbar(state, slot, item) {
  const p = state.player;
  if (slot < 0 || slot >= p.hotbar.length) return;
  const current = p.hotbar[slot];
  if (current) p.inv[current] = (p.inv[current] ?? 0) + 1;
  if (item && (p.inv[item] ?? 0) > 0) {
    p.inv[item] -= 1;
    p.hotbar[slot] = item;
  } else {
    p.hotbar[slot] = null;
  }
}
