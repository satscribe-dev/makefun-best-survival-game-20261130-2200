// HEARTHWOOD — threats: the five dangers, their spawning and their hunts.
// A threat wanders its biome until the player comes close, then chases and
// bites; a hurt wolf runs. Everything runs off the world's seeded rng.
import { THREATS, TILE, WORLD_PX } from './config.js';
import { addFloat } from './fx.js';

let threatId = 0;

/** Drop a threat of `kind` at a random spot 380–600 px from the player. */
export function spawnThreat(state, kind) {
  const p = state.player;
  for (let tries = 0; tries < 12; tries += 1) {
    const ang = state.rng() * Math.PI * 2;
    const dist = 380 + state.rng() * 220;
    const x = p.x + Math.cos(ang) * dist;
    const y = p.y + Math.sin(ang) * dist;
    if (x < TILE * 2 || y < TILE * 2 || x > WORLD_PX - TILE * 2 || y > WORLD_PX - TILE * 2) continue;
    return {
      id: threatId++, kind, x, y,
      hp: THREATS[kind].hp, maxHp: THREATS[kind].hp,
      vx: 0, vy: 0, attackCd: 0, wander: 0, wx: x, wy: y, hitFlash: 0,
    };
  }
  return null;
}

function nearestPlayerDist(t, p) {
  return Math.hypot(t.x - p.x, t.y - p.y);
}

function stepOne(state, t, dt) {
  const p = state.player;
  const def = THREATS[t.kind];
  const d = nearestPlayerDist(t, p);
  t.attackCd = Math.max(0, t.attackCd - dt);
  t.hitFlash = Math.max(0, t.hitFlash - dt);
  // Wraiths burn at dawn and vanish.
  if (t.kind === 'wraith' && d > 0) {
    const h = (6 + 24 * ((state.time % 240) / 240)) % 24;
    if (h >= 5 && h < 7) { t.hp = 0; return; }
  }
  let tx = t.x, ty = t.y;
  if (d < def.range && p.hp > 0) {
    // Chase, but a hurt wolf breaks off and runs.
    if (t.kind === 'wolf' && t.hp < t.maxHp * 0.25) {
      tx = t.x + (t.x - p.x) / d * def.speed * dt;
      ty = t.y + (t.y - p.y) / d * def.speed * dt;
    } else {
      tx = t.x + (p.x - t.x) / d * def.speed * dt;
      ty = t.y + (p.y - t.y) / d * def.speed * dt;
    }
    if (d < 30 && t.attackCd <= 0) {
      t.attackCd = 1.0;
      let dmg = def.damage;
      const armor = p.hotbar.includes('leather_armor') ? 0.65 : 1;
      dmg = Math.round(dmg * armor);
      if (p.hurtCd <= 0) {
        p.hp -= dmg;
        p.hurtCd = 0.5;
        addFloat(state, p.x, p.y - 24, `-${dmg} ${def.name}`, '#ff6a5a');
        state.particles.push({ x: p.x, y: p.y, vx: 0, vy: -20, life: 0.4, max: 0.4, color: '#ff6a5a', size: 6 });
      }
    }
  } else {
    // Wander: pick a nearby point, stroll to it, pick another.
    t.wander -= dt;
    if (t.wander <= 0 || Math.hypot(t.wx - t.x, t.wy - t.y) < 12) {
      const ang = state.rng() * Math.PI * 2;
      const dist = 40 + state.rng() * 90;
      t.wx = t.x + Math.cos(ang) * dist;
      t.wy = t.y + Math.sin(ang) * dist;
      t.wander = 2 + state.rng() * 3;
    }
    const wd = Math.hypot(t.wx - t.x, t.wy - t.y);
    if (wd > 1) {
      tx = t.x + (t.wx - t.x) / wd * def.speed * 0.35 * dt;
      ty = t.y + (t.wy - t.y) / wd * def.speed * 0.35 * dt;
    }
  }
  // Spike traps bite back.
  for (const s of state.structures) {
    if (s.kind === 'spike_trap' && Math.abs((s.tx + 0.5) * TILE - t.x) < TILE * 0.6 && Math.abs((s.ty + 0.5) * TILE - t.y) < TILE * 0.6) {
      t.hp -= 12 * dt;
      if (t.hp <= 0) break;
    }
  }
  t.x = Math.max(TILE, Math.min(WORLD_PX - TILE, tx));
  t.y = Math.max(TILE, Math.min(WORLD_PX - TILE, ty));
}

export function stepThreats(state, dt) {
  for (const t of state.threats) stepOne(state, t, dt);
  // Despawn far wanderers (never the bear — it holds its forest).
  const p = state.player;
  state.threats = state.threats.filter((t) => t.hp > 0
    && (t.kind === 'bear' || Math.hypot(t.x - p.x, t.y - p.y) < 950));
}
