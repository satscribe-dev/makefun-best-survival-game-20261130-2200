// HEARTHWOOD — world: generation, the clock, weather, and the simulation step.
// The world is one state object. Everything that changes it goes through step()
// with a fixed dt, driven only by the seeded rng — the same seed replays the
// same world, the same spawns, the same weather.
import {
  BIOME, DAY_LEN, GATHER_RANGE, HUNGER_DRAIN, NODES, PLAYER_RADIUS,
  PLAYER_SPEED, PLAYER_SPRINT, QUESTS, STAMINA_DRAIN_SPRINT, STAMINA_REGEN,
  START_HOUR, STEP, THREATS, TILE, TOOLS, WORLD_PX, WORLD_TILES, XP_PER_LEVEL,
} from './config.js';
import { createRandom, hashTile, pickWeighted } from './random.js';
import { addFloat, addMessage } from './fx.js';
import { stepThreats, spawnThreat } from './threats.js';
import { addItem, equippedTool, hasItem, removeItem } from './player.js';

let nodeId = 0;

function biomeAt(rng, x, y) {
  // Smooth value noise from a coarse grid, so biomes form patches, not speckle.
  const gx = Math.floor(x / 14), gy = Math.floor(y / 14);
  const fx = x / 14 - gx, fy = y / 14 - gy;
  const s = (ix, iy) => hashTile(ix, iy, 7);
  const v = s(gx, gy) * (1 - fx) * (1 - fy) + s(gx + 1, gy) * fx * (1 - fy)
    + s(gx, gy + 1) * (1 - fx) * fy + s(gx + 1, gy + 1) * fx * fy;
  const w = s(gx + 3, gy + 5);
  if (v < 0.30) return BIOME.MARSH;
  if (v > 0.72) return BIOME.HILLS;
  if (w > 0.62) return BIOME.FOREST;
  return BIOME.MEADOW;
}

function scatterNodes(rng, tiles) {
  const nodes = [];
  const counts = { tree: 150, pine: 60, rock: 70, ironrock: 22, berrybush: 55, fibergrass: 80, mushroom: 40, herbplant: 45, flintstone: 30, claypit: 26, beehive: 12, bones: 24 };
  for (const [kind, count] of Object.entries(counts)) {
    const def = NODES[kind];
    let placed = 0, guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const tx = 2 + Math.floor(rng() * (WORLD_TILES - 4));
      const ty = 2 + Math.floor(rng() * (WORLD_TILES - 4));
      if (!def.biomes.includes(tiles[ty * WORLD_TILES + tx])) continue;
      if (nodes.some((n) => Math.abs(n.tx - tx) < 2 && Math.abs(n.ty - ty) < 2)) continue;
      nodes.push({ id: nodeId++, kind, tx, ty, amount: def.amount, max: def.amount });
      placed += 1;
    }
  }
  return nodes;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const tiles = new Uint8Array(WORLD_TILES * WORLD_TILES);
  for (let y = 0; y < WORLD_TILES; y += 1) {
    for (let x = 0; x < WORLD_TILES; x += 1) tiles[y * WORLD_TILES + x] = biomeAt(rng, x, y);
  }
  const nodes = scatterNodes(rng, tiles);
  // Start in a meadow clearing near the centre, beside a tree and a berry bush.
  let sx = WORLD_TILES / 2, sy = WORLD_TILES / 2;
  outer: for (let r = 0; r < 12; r += 1) {
    for (let y = sy - r; y <= sy + r; y += 1) {
      for (let x = sx - r; x <= sx + r; x += 1) {
        if (tiles[y * WORLD_TILES + x] === BIOME.MEADOW) { sx = x; sy = y; break outer; }
      }
    }
  }
  return {
    seed, rng,
    time: 0, tick: 0,
    tiles, nodes,
    threats: [],
    projectiles: [],
    structures: [],
    particles: [],
    floats: [],
    messages: [],
    weather: { kind: 'clear', until: 60 + rng() * 60, flash: 0 },
    player: {
      x: (sx + 0.5) * TILE, y: (sy + 0.5) * TILE, facing: 1,
      hp: 100, maxHp: 100, hunger: 100, stamina: 100, maxStamina: 100,
      xp: 0, level: 1, inv: {}, hotbar: [null, null, null, null, null, null, null, null, null],
      sel: 0, attackCd: 0, gather: null, fishing: null, hurtCd: 0,
    },
    gathered: {}, crafted: {}, built: {},
    kills: 0, gatheredTotal: 0, craftedTotal: 0,
    quest: 0, questDone: false,
    score: 0, over: false, overReason: '',
    best: 0,
  };
}

export function dayNumber(state) { return Math.floor(state.time / DAY_LEN) + 1; }
export function hourOf(state) { return (START_HOUR + 24 * ((state.time % DAY_LEN) / DAY_LEN)) % 24; }
export function isNight(state) { const h = hourOf(state); return h >= 20 || h < 5; }
export function lightLevel(state) {
  const h = hourOf(state);
  if (h >= 7 && h < 17) return 1;
  if (h >= 17 && h < 20) return 1 - (h - 17) / 3 * 0.75;
  if (h >= 20 || h < 5) return 0.22;
  return 0.22 + ((h - 5) / 2) * 0.78;
}
export function scoreOf(state) {
  return (dayNumber(state) - 1) * 100 + state.kills * 15 + state.craftedTotal * 10
    + state.gatheredTotal * 2 + state.player.level * 50;
}

function tileAt(state, px, py) {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) return -1;
  return state.tiles[ty * WORLD_TILES + tx];
}

function blockedAt(state, px, py) {
  if (px < TILE || py < TILE || px > WORLD_PX - TILE || py > WORLD_PX - TILE) return true;
  for (const s of state.structures) {
    if (s.kind === 'wooden_wall' || s.kind === 'shelter' || s.kind === 'workbench' || s.kind === 'storage_chest') {
      const cx = (s.tx + 0.5) * TILE, cy = (s.ty + 0.5) * TILE;
      if (Math.abs(px - cx) < TILE * 0.7 && Math.abs(py - cy) < TILE * 0.7) return true;
    }
  }
  return false;
}

function movePlayer(state, input, dt) {
  const p = state.player;
  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (dx === 0 && dy === 0) return;
  const len = Math.hypot(dx, dy);
  dx /= len; dy /= len;
  const sprinting = input.sprint && p.stamina > 1 && (dx !== 0 || dy !== 0);
  const speed = sprinting ? PLAYER_SPRINT : PLAYER_SPEED;
  if (sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN_SPRINT * dt);
  else p.stamina = Math.min(p.maxStamina, p.stamina + STAMINA_REGEN * dt);
  if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
  const nx = p.x + dx * speed * dt;
  const ny = p.y + dy * speed * dt;
  if (!blockedAt(state, nx, p.y)) p.x = nx;
  if (!blockedAt(state, p.x, ny)) p.y = ny;
  p.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_PX - PLAYER_RADIUS, p.x));
  p.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_PX - PLAYER_RADIUS, p.y));
}

function nearestNode(state, maxDist) {
  const p = state.player;
  let best = null, bestD = maxDist;
  for (const n of state.nodes) {
    const cx = (n.tx + 0.5) * TILE, cy = (n.ty + 0.5) * TILE;
    const d = Math.hypot(cx - p.x, cy - p.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

function gatherSpeed(state, node) {
  const tool = equippedTool(state.player);
  let mult = 1;
  if (tool && TOOLS[tool] && TOOLS[tool].gather) {
    const item = NODES[node.kind].item;
    mult = TOOLS[tool].gather[item] ?? 1;
  }
  return mult;
}

function doGather(state, input, dt) {
  const p = state.player;
  const want = input.action || (input.mouseDown && !input.mouseThreat);
  const node = nearestNode(state, GATHER_RANGE);
  if (!want || !node) { p.gather = null; return; }
  if (!p.gather || p.gather.id !== node.id) p.gather = { id: node.id, progress: 0 };
  p.gather.progress += (dt / NODES[node.kind].gatherTime) * gatherSpeed(state, node);
  if (p.gather.progress >= 1) {
    const item = NODES[node.kind].item;
    node.amount -= 1;
    if (node.amount <= 0) state.nodes = state.nodes.filter((n) => n.id !== node.id);
    addItem(state, item, 1);
    state.gathered[item] = (state.gathered[item] ?? 0) + 1;
    state.gatheredTotal += 1;
    gainXp(state, 2);
    addFloat(state, p.x, p.y - 24, `+1 ${item}`, '#e8d890');
    p.gather = null;
    state.particles.push({ x: (node.tx + 0.5) * TILE, y: (node.ty + 0.5) * TILE, vx: 0, vy: -30, life: 0.5, max: 0.5, color: '#c8b96a', size: 4 });
  }
}

function doAttack(state, input, dt) {
  const p = state.player;
  p.attackCd = Math.max(0, p.attackCd - dt);
  if (!input.mouseDown || p.attackCd > 0) return;
  const tool = equippedTool(state.player);
  const isBow = tool === 'bow';
  // A bow shot spends one arrow: refuse the shot (and the cooldown) when
  // the quiver is empty instead of firing a free projectile.
  if (isBow && !hasItem(state, 'arrows', 1)) { addMessage(state, 'No arrows — craft some at the workbench'); return; }
  p.attackCd = 0.45;
  const range = (tool && TOOLS[tool] && TOOLS[tool].reach) || 62;
  const aimX = input.mouseWorldX ?? p.x + p.facing * 40;
  const aimY = input.mouseWorldY ?? p.y;
  if (isBow) {
    removeItem(state, 'arrows', 1);
    const ang = Math.atan2(aimY - p.y, aimX - p.x);
    state.projectiles.push({ x: p.x, y: p.y, vx: Math.cos(ang) * 420, vy: Math.sin(ang) * 420, life: 1.2, dmg: TOOLS.bow.damage });
    return;
  }
  const dmg = (tool && TOOLS[tool] && TOOLS[tool].damage) || 8;
  let hit = false;
  for (const t of state.threats) {
    if (Math.hypot(t.x - p.x, t.y - p.y) < range + 14) {
      t.hp -= dmg;
      hit = true;
      addFloat(state, t.x, t.y - 20, `-${dmg}`, '#ff8a6a');
      if (t.hp <= 0) killThreat(state, t);
    }
  }
  if (hit) state.particles.push({ x: p.x + p.facing * 30, y: p.y, vx: 0, vy: 0, life: 0.2, max: 0.2, color: '#ffffff', size: 18 });
}

function killThreat(state, t) {
  state.threats = state.threats.filter((o) => o !== t);
  state.kills += 1;
  gainXp(state, THREATS[t.kind].xp);
  for (const [item, n] of Object.entries(THREATS[t.kind].drop)) addItem(state, item, n);
  addFloat(state, t.x, t.y - 24, `${THREATS[t.kind].name} down! +${THREATS[t.kind].xp} XP`, '#ffd76a');
}

function doFish(state, input, dt) {
  const p = state.player;
  const tool = equippedTool(state.player);
  if (tool !== 'fishing_rod') { p.fishing = null; return; }
  const tile = tileAt(state, input.mouseWorldX ?? p.x, input.mouseWorldY ?? p.y);
  const nearWater = tile === BIOME.MARSH;
  const dist = Math.hypot((input.mouseWorldX ?? p.x) - p.x, (input.mouseWorldY ?? p.y) - p.y);
  if (!input.mouseDown || !nearWater || dist > GATHER_RANGE + 40) { p.fishing = null; return; }
  p.fishing = (p.fishing ?? 0) + dt;
  if (p.fishing >= 2) {
    addItem(state, 'fish', 1);
    state.gatheredTotal += 1;
    gainXp(state, 3);
    addFloat(state, p.x, p.y - 24, '+1 Fish', '#7aa8c8');
    p.fishing = null;
  }
}

function gainXp(state, n) {
  const p = state.player;
  p.xp += n;
  while (p.xp >= p.level * XP_PER_LEVEL) {
    p.xp -= p.level * XP_PER_LEVEL;
    p.level += 1;
    p.maxHp += 10;
    p.maxStamina += 10;
    p.hp = Math.min(p.maxHp, p.hp + 20);
    addMessage(state, `Level ${p.level}! Max health and stamina up.`);
  }
}

function checkQuest(state) {
  const q = QUESTS[state.quest];
  if (!q || state.questDone) return;
  const p = state.player;
  let done = false;
  if (q.need.wood) done = (state.gathered.wood ?? 0) >= q.need.wood;
  else if (q.need.stone) done = (state.gathered.stone ?? 0) >= q.need.stone;
  else if (q.need.craft) done = !!state.crafted[q.need.craft];
  else if (q.need.build) done = !!state.built[q.need.build];
  else if (q.need.day) done = dayNumber(state) >= q.need.day;
  if (done) {
    gainXp(state, 15);
    addMessage(state, `Quest done: ${q.text} (+15 XP)`);
    state.quest += 1;
    if (state.quest >= QUESTS.length - 1) state.questDone = false;
  }
}

function stepWeather(state, dt) {
  const w = state.weather;
  if (state.time >= w.until) {
    const roll = state.rng();
    const kind = roll < 0.6 ? 'clear' : roll < 0.85 ? 'rain' : 'storm';
    w.kind = kind;
    w.until = state.time + 45 + state.rng() * 75;
    if (kind === 'storm') addMessage(state, 'A storm rolls in — stay near fire or shelter!');
  }
  w.flash = Math.max(0, w.flash - dt);
  if (w.kind === 'storm' && state.rng() < dt * 0.25) w.flash = 0.18;
}

function stepStorm(state, dt) {
  if (state.weather.kind !== 'storm') return;
  const p = state.player;
  const nearWarmth = state.structures.some((s) => (s.kind === 'campfire' || s.kind === 'shelter')
    && Math.hypot((s.tx + 0.5) * TILE - p.x, (s.ty + 0.5) * TILE - p.y) < 150);
  if (!nearWarmth) {
    p.hp -= 1.2 * dt;
    if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) addFloat(state, p.x, p.y - 24, '-1 cold', '#8ab8ff');
  }
}

function stepVitals(state, dt) {
  const p = state.player;
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) p.hp -= 2 * dt;
  // Resting on a bedroll or inside a shelter heals.
  const onRest = state.structures.some((s) => (s.kind === 'bedroll' || s.kind === 'shelter')
    && Math.abs((s.tx + 0.5) * TILE - p.x) < TILE && Math.abs((s.ty + 0.5) * TILE - p.y) < TILE);
  if (onRest) p.hp = Math.min(p.maxHp, p.hp + 5 * dt);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  if (p.hp <= 0) {
    state.over = true;
    state.overReason = p.hunger <= 0 ? 'Starved in the vale' : 'Fell to the wilds';
  }
}

function stepProjectiles(state, dt) {
  for (const pr of state.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    for (const t of state.threats) {
      if (Math.hypot(t.x - pr.x, t.y - pr.y) < 20) {
        t.hp -= pr.dmg;
        pr.life = 0;
        addFloat(state, t.x, t.y - 20, `-${pr.dmg}`, '#ff8a6a');
        if (t.hp <= 0) killThreat(state, t);
        break;
      }
    }
  }
  state.projectiles = state.projectiles.filter((pr) => pr.life > 0);
}

function stepParticles(state, dt) {
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floats) { f.y -= 24 * dt; f.life -= dt; }
  state.floats = state.floats.filter((f) => f.life > 0);
  for (const m of state.messages) m.life -= dt;
  state.messages = state.messages.filter((m) => m.life > 0);
}

function spawnSchedule(state) {
  const night = isNight(state);
  const counts = { wolf: 0, bear: 0, snake: 0, wraith: 0 };
  for (const t of state.threats) counts[t.kind] = (counts[t.kind] ?? 0) + 1;
  const want = { wolf: night ? 3 : 2, bear: 1, snake: 2, wraith: night ? 2 : 0 };
  for (const [kind, n] of Object.entries(want)) {
    if ((counts[kind] ?? 0) < n && state.rng() < 0.02) {
      const t = spawnThreat(state, kind);
      if (t) state.threats.push(t);
    }
  }
}

export function step(state, input, dt = STEP) {
  if (state.over) return;
  state.time += dt;
  state.tick += 1;
  movePlayer(state, input, dt);
  doGather(state, input, dt);
  doAttack(state, input, dt);
  doFish(state, input, dt);
  stepThreats(state, dt);
  stepProjectiles(state, dt);
  stepWeather(state, dt);
  stepStorm(state, dt);
  stepVitals(state, dt);
  stepParticles(state, dt);
  if (state.tick % 60 === 0) spawnSchedule(state);
  checkQuest(state);
  state.score = scoreOf(state);
}
