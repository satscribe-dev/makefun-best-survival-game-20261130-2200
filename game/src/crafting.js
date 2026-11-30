// HEARTHWOOD — crafting: the 24 recipes, what they cost and what they need.
// A recipe is craftable when the player carries its cost and stands near the
// station it needs (a workbench, a campfire, or just their own hands).
import { RECIPES, TILE } from './config.js';
import { addItem, countItem, removeItem } from './player.js';
import { addFloat, addMessage } from './fx.js';

export function findRecipe(id) {
  return RECIPES.find((r) => r.id === id);
}

/** Is a station of `kind` within reach of the player? */
function nearStructure(state, kind, radius = 130) {
  const p = state.player;
  return state.structures.some((s) => s.kind === kind
    && Math.hypot((s.tx + 0.5) * TILE - p.x, (s.ty + 0.5) * TILE - p.y) < radius);
}

/** Can this recipe be crafted right now? Returns '' when yes, else the reason. */
export function canCraft(state, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if (countItem(state, item) < n) return `need ${n} ${item}`;
  }
  if (recipe.needs === 'workbench' && !nearStructure(state, 'workbench')) return 'need a workbench nearby';
  if (recipe.needs === 'campfire' && !nearStructure(state, 'campfire')) return 'need a campfire nearby';
  return '';
}

/** Place a structure on the tile in front of the player. */
function placeStructure(state, kind) {
  const p = state.player;
  const tx = Math.floor((p.x + p.facing * 40) / TILE);
  const ty = Math.floor(p.y / TILE);
  if (state.structures.some((s) => s.tx === tx && s.ty === ty)) return false;
  state.structures.push({ kind, tx, ty, hp: 100 });
  state.built[kind] = true;
  return true;
}

/** Craft one recipe: pay the cost, receive the item or the structure. */
export function craft(state, recipeId) {
  const recipe = findRecipe(recipeId);
  if (!recipe) return false;
  const why = canCraft(state, recipe);
  if (why) { addMessage(state, `Cannot craft ${recipe.name}: ${why}`); return false; }
  for (const [item, n] of Object.entries(recipe.cost)) removeItem(state, item, n);
  if (recipe.structure) {
    if (!placeStructure(state, recipe.id)) {
      for (const [item, n] of Object.entries(recipe.cost)) addItem(state, item, n);
      addMessage(state, 'No room to build here — step aside');
      return false;
    }
    addMessage(state, `Built a ${recipe.name}!`);
  } else {
    const n = recipe.gives ?? 1;
    addItem(state, recipe.id, n);
    addMessage(state, `Crafted ${recipe.name}${n > 1 ? ` x${n}` : ''}`);
  }
  state.crafted[recipeId] = (state.crafted[recipeId] ?? 0) + 1;
  state.craftedTotal += 1;
  const p = state.player;
  p.xp += 5;
  addFloat(state, p.x, p.y - 24, '+5 XP', '#ffd76a');
  return true;
}

/** The recipes the player can see: everything, with their craftable state. */
export function recipeList(state) {
  return RECIPES.map((r) => ({ ...r, why: canCraft(state, r) }));
}
