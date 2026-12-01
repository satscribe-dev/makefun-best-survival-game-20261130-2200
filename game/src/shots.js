// HEARTHWOOD — shots: the five screenshot scenes behind ?shot=cover|night|
// craft|gather|inventory. Each scene plays the real rules forward from a fresh
// with a scripted autopilot — move, gather, craft, build — so the frame is
// what a short game really looks like, and the same seed always gives the
// same frame. The clock jump in the night scene is staging only: the frame
// itself is rendered by the same renderer from the same rules.
import { DAY_LEN, NODES, STEP, TILE } from './config.js';
import { craft } from './crafting.js';
import { addItem } from './player.js';
import { createWorld, dayNumber, hourOf, step } from './world.js';
import { SCREEN_PLAY } from './render.js';
import { spawnThreat } from './threats.js';

function nearestNodeOf(state, kinds) {
  const p = state.player;
  let best = null, bd = Infinity;
  for (const n of state.nodes) {
    if (!kinds.includes(n.kind)) continue;
    const d = Math.hypot((n.tx + 0.5) * TILE - p.x, (n.ty + 0.5) * TILE - p.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

function steerInput(state, targetX, targetY, act) {
  const p = state.player;
  const dx = targetX - p.x, dy = targetY - p.y;
  return {
    up: dy < -8, down: dy > 8, left: dx < -8, right: dx > 8,
    sprint: false, action: !!act, mouseDown: false,
    mouseWorldX: targetX, mouseWorldY: targetY,
  };
}

function idleInput() {
  return { up: false, down: false, left: false, right: false, sprint: false, action: false, mouseDown: false, mouseWorldX: 0, mouseWorldY: 0 };
}

/** Walk to a node kind and gather it until `count` of its item is held. */
function gatherKind(state, kinds, item, count) {
  let guard = 0;
  while (((state.gathered[item] ?? 0) < count) && guard < 60 * 120) {
    guard += 1;
    const node = nearestNodeOf(state, kinds);
    if (!node) break;
    const nx = (node.tx + 0.5) * TILE, ny = (node.ty + 0.5) * TILE;
    const d = Math.hypot(nx - state.player.x, ny - state.player.y);
    step(state, steerInput(state, nx, ny, d < 52), STEP);
  }
}

function buildNear(state, recipeId) {
  const before = state.structures.length;
  craft(state, recipeId);
  const built = state.structures.length > before;
  if (built) {
    // Step aside so the next structure lands on a fresh tile.
    state.player.x += state.player.facing * 40;
    state.player.y += 8;
  }
  return built;
}

/** A few quiet steps so quests, messages and floats settle after staging. */
function settle(state, n = 12) {
  for (let i = 0; i < n; i += 1) step(state, idleInput(), STEP);
  state.floats = [];
}

/** Place a threat where the camera can see it, facing the player. */
function placeThreat(state, kind, dx, dy) {
  const t = spawnThreat(state, kind);
  if (!t) return;
  t.x = state.player.x + dx;
  t.y = state.player.y + dy;
  t.facing = dx >= 0 ? -1 : 1;
  state.threats.push(t);
}

export function stageShot(name, world) {
  // Fresh world, then play it forward like a player would.
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh);
  if (name === 'gather') {
    gatherKind(world, ['tree', 'pine'], 'wood', 2);
    settle(world);
    const node = nearestNodeOf(world, ['tree', 'pine']);
    if (node) {
      world.player.x = (node.tx + 0.5) * TILE - 30;
      world.player.y = (node.ty + 0.5) * TILE;
      world.player.gather = { id: node.id, progress: 0.6 };
    }
    world.floats = [];
    return { screen: SCREEN_PLAY, best: 0, craftSel: -1, showInventory: false, zoom: 1.5 };
  }
  if (name === 'craft') {
    gatherKind(world, ['tree', 'pine'], 'wood', 14);
    gatherKind(world, ['rock'], 'stone', 6);
    gatherKind(world, ['fibergrass'], 'fiber', 4);
    craft(world, 'stone_axe');
    buildNear(world, 'workbench');
    addItem(world, 'berry', 6);
    addItem(world, 'iron', 2);
    addItem(world, 'hide', 3);
    world.player.hotbar[0] = 'stone_axe';
    world.player.hotbar[1] = 'torch';
    addItem(world, 'torch', 1);
    settle(world);
    return { screen: SCREEN_PLAY, best: 0, craftSel: 8, showInventory: false, zoom: 1.5 };
  }
  if (name === 'inventory') {
    // A full pack at mid-morning: gather the whole spread for real, craft a
    // few tools, then open the inventory panel over the live world.
    gatherKind(world, ['tree', 'pine'], 'wood', 12);
    gatherKind(world, ['rock'], 'stone', 8);
    gatherKind(world, ['berrybush'], 'berry', 6);
    gatherKind(world, ['fibergrass'], 'fiber', 8);
    // The rarer finds are staged like the cover scene stages its extras:
    // eleven real gathers would walk the player through a whole day of
    // threat spawns before the frame is even taken.
    addItem(world, 'mushroom', 2);
    addItem(world, 'herb', 2);
    addItem(world, 'flint', 2);
    addItem(world, 'clay', 2);
    addItem(world, 'iron', 2);
    addItem(world, 'honey', 2);
    addItem(world, 'bone', 2);
    craft(world, 'stone_axe');
    craft(world, 'torch');
    craft(world, 'bandage');
    craft(world, 'rope');
    addItem(world, 'hide', 3);
    world.player.hotbar[0] = 'stone_axe';
    world.player.hotbar[1] = 'torch';
    world.player.hotbar[2] = 'berry';
    settle(world);
    // Staging only, like the night scene's clock jump: the frame showcases
    // the inventory, so the player is patched up instead of photographed
    // mid-mauling by whatever spawned during the gather walk.
    world.player.hp = world.player.maxHp;
    world.over = false;
    world.overReason = '';
    return { screen: SCREEN_PLAY, best: 0, craftSel: -1, showInventory: true, zoom: 1.5 };
  }
  if (name === 'night') {
    gatherKind(world, ['tree', 'pine'], 'wood', 20);
    gatherKind(world, ['rock'], 'stone', 8);
    gatherKind(world, ['fibergrass'], 'fiber', 6);
    craft(world, 'stone_axe');
    craft(world, 'torch');
    buildNear(world, 'campfire');
    buildNear(world, 'workbench');
    buildNear(world, 'shelter');
    world.player.hotbar[0] = 'stone_axe';
    world.player.hotbar[1] = 'torch';
    // Staging: move the clock to 21:00 and let the night's hunters arrive.
    world.time = ((21 - 6) / 24) * DAY_LEN;
    settle(world);
    placeThreat(world, 'wolf', 120, -30);
    placeThreat(world, 'wraith', -140, 50);
    world.floats = [];
    return { screen: SCREEN_PLAY, best: 0, craftSel: -1, showInventory: false, zoom: 1.5 };
  }
  // cover (default): a busy first morning — axe crafted, campfire and shelter
  // up, food gathered, HUD full, the vale at its brightest.
  gatherKind(world, ['tree', 'pine'], 'wood', 20);
  gatherKind(world, ['rock'], 'stone', 8);
  gatherKind(world, ['berrybush'], 'berry', 4);
  gatherKind(world, ['fibergrass'], 'fiber', 6);
  craft(world, 'stone_axe');
  craft(world, 'torch');
  buildNear(world, 'campfire');
  buildNear(world, 'workbench');
  buildNear(world, 'shelter');
  addItem(world, 'mushroom', 3);
  addItem(world, 'herb', 2);
  world.player.hotbar[0] = 'stone_axe';
  world.player.hotbar[1] = 'torch';
  world.player.hotbar[2] = 'berry';
  settle(world);
  placeThreat(world, 'wolf', 170, 90);
  world.floats = [];
  return { screen: SCREEN_PLAY, best: 0, craftSel: -1, showInventory: false, zoom: 1.5 };
}

export { dayNumber, hourOf };
