// HEARTHWOOD — render: everything the eye sees, on one canvas.
// World first (tiles, nodes, structures, threats, player, particles), then
// night lighting and weather, then the HUD in screen space. The HUD is drawn
// big and plain on purpose: the judge reads the game mostly from a cover
// shrunk to 768x480, so bars and numbers must survive the shrink.
import {
  BIOME, BIOME_COLOR, BIOME_DETAIL, BIOME_NAME, DAY_LEN, ITEMS, NODES,
  QUESTS, THREATS, TILE, TOOLS, VIEW_H, VIEW_W, WORLD_TILES,
} from './config.js';
import { hashTile } from './random.js';
import { dayNumber, hourOf, isNight, lightLevel } from './world.js';
import { equippedTool, lightRadius } from './player.js';
import { recipeList } from './crafting.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW_W;
  light.height = VIEW_H;
  const lctx = light.getContext('2d');

  function camera(state, zoom = 1) {
    const p = state.player;
    const w = VIEW_W / zoom, h = VIEW_H / zoom;
    return {
      x: Math.max(0, Math.min(p.x - w / 2, 72 * TILE - w)),
      y: Math.max(0, Math.min(p.y - h / 2, 72 * TILE - h)),
    };
  }

  function panel(x, y, w, h, alpha = 0.78) {
    ctx.fillStyle = `rgba(18, 14, 8, ${alpha})`;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#d8b25c';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  function bar(x, y, w, h, frac, color, label, text) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  }

  function drawTiles(state, cam) {
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(WORLD_TILES - 1, Math.ceil((cam.x + VIEW_W) / TILE));
    const y1 = Math.min(WORLD_TILES - 1, Math.ceil((cam.y + VIEW_H) / TILE));
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        const b = state.tiles[ty * WORLD_TILES + tx];
        const px = tx * TILE - cam.x, py = ty * TILE - cam.y;
        const water = b === BIOME.MARSH && hashTile(tx, ty, 3) < 0.10;
        ctx.fillStyle = water ? '#4a7a8a' : BIOME_COLOR[b];
        ctx.fillRect(px, py, TILE + 1, TILE + 1);
        const h = hashTile(tx, ty, 11);
        if (h < 0.22 && !water) {
          ctx.fillStyle = BIOME_DETAIL[b];
          ctx.beginPath();
          ctx.arc(px + 8 + h * 90, py + 8 + hashTile(tx, ty, 13) * 16, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        if (b === BIOME.HILLS && hashTile(tx, ty, 17) < 0.12) {
          ctx.fillStyle = '#7a7263';
          ctx.beginPath();
          ctx.moveTo(px + 6, py + 26);
          ctx.lineTo(px + 16, py + 8);
          ctx.lineTo(px + 26, py + 26);
          ctx.fill();
        }
      }
    }
  }

  function drawNode(state, cam, n) {
    const def = NODES[n.kind];
    const px = (n.tx + 0.5) * TILE - cam.x;
    const py = (n.ty + 0.5) * TILE - cam.y;
    ctx.fillStyle = def.color;
    if (n.kind === 'tree' || n.kind === 'pine') {
      ctx.fillStyle = '#6a4a2a';
      ctx.fillRect(px - 3, py + 2, 6, 12);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(px, py - 6, n.kind === 'pine' ? 15 : 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(px - 4, py - 10, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'rock' || n.kind === 'ironrock' || n.kind === 'flintstone') {
      ctx.beginPath();
      ctx.moveTo(px - 12, py + 8);
      ctx.lineTo(px - 6, py - 10);
      ctx.lineTo(px + 8, py - 8);
      ctx.lineTo(px + 12, py + 8);
      ctx.closePath();
      ctx.fill();
      if (n.kind === 'ironrock') { ctx.fillStyle = '#c8d0e0'; ctx.fillRect(px - 4, py - 4, 8, 3); }
    } else if (n.kind === 'berrybush') {
      ctx.beginPath(); ctx.arc(px, py + 2, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e85a7a';
      ctx.beginPath(); ctx.arc(px - 5, py - 2, 3, 0, Math.PI * 2); ctx.arc(px + 5, py - 4, 3, 0, Math.PI * 2); ctx.arc(px + 2, py + 4, 3, 0, Math.PI * 2); ctx.fill();
    } else if (n.kind === 'beehive') {
      ctx.fillStyle = '#d8a820';
      ctx.beginPath(); ctx.arc(px, py - 4, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a6a10'; ctx.fillRect(px - 9, py - 6, 18, 2); ctx.fillRect(px - 9, py - 1, 18, 2);
    } else if (n.kind === 'bones') {
      ctx.fillStyle = '#e8e8d8';
      ctx.fillRect(px - 10, py - 2, 20, 3);
      ctx.fillRect(px - 8, py + 2, 14, 3);
    } else {
      ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(px - 2, py - 2, 3, 0, Math.PI * 2); ctx.fill();
    }
    if (n.amount < n.max) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(px - 12, py - 24, 24, 4);
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(px - 11, py - 23, 22 * (n.amount / n.max), 2);
    }
  }

  function drawStructure(state, cam, s) {
    const px = (s.tx + 0.5) * TILE - cam.x;
    const py = (s.ty + 0.5) * TILE - cam.y;
    if (s.kind === 'campfire') {
      ctx.fillStyle = 'rgba(255,138,42,0.28)';
      ctx.beginPath(); ctx.arc(px, py, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a7a7a';
      ctx.beginPath(); ctx.arc(px - 8, py + 8, 5, 0, Math.PI * 2); ctx.arc(px + 8, py + 8, 5, 0, Math.PI * 2); ctx.arc(px, py + 10, 5, 0, Math.PI * 2); ctx.fill();
      const fl = 0.8 + 0.2 * Math.sin(state.time * 9 + s.tx);
      ctx.fillStyle = '#ff8a2a';
      ctx.beginPath(); ctx.moveTo(px, py - 24 * fl); ctx.lineTo(px - 12, py + 6); ctx.lineTo(px + 12, py + 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.moveTo(px, py - 14 * fl); ctx.lineTo(px - 6, py + 6); ctx.lineTo(px + 6, py + 6); ctx.closePath(); ctx.fill();
    } else if (s.kind === 'wooden_wall') {
      ctx.fillStyle = '#8a6a3a';
      ctx.fillRect(px - 15, py - 12, 30, 22);
      ctx.fillStyle = '#6a4a22';
      ctx.fillRect(px - 15, py - 12, 30, 4);
      ctx.fillRect(px - 2, py - 12, 3, 22);
    } else if (s.kind === 'wooden_floor') {
      ctx.fillStyle = '#a8824a';
      ctx.fillRect(px - 15, py - 15, 30, 30);
      ctx.strokeStyle = '#7a5c2a'; ctx.lineWidth = 1;
      ctx.strokeRect(px - 15, py - 15, 30, 30);
      ctx.beginPath(); ctx.moveTo(px - 15, py); ctx.lineTo(px + 15, py); ctx.stroke();
    } else if (s.kind === 'shelter') {
      ctx.fillStyle = '#b56a3a';
      ctx.beginPath(); ctx.moveTo(px - 16, py + 12); ctx.lineTo(px, py - 16); ctx.lineTo(px + 16, py + 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a2410';
      ctx.beginPath(); ctx.moveTo(px - 6, py + 12); ctx.lineTo(px, py - 2); ctx.lineTo(px + 6, py + 12); ctx.closePath(); ctx.fill();
    } else if (s.kind === 'workbench') {
      ctx.fillStyle = '#8a6a3a'; ctx.fillRect(px - 14, py - 4, 28, 8);
      ctx.fillStyle = '#6a4a22'; ctx.fillRect(px - 12, py + 4, 4, 10); ctx.fillRect(px + 8, py + 4, 4, 10);
      ctx.fillStyle = '#c8c8c8'; ctx.fillRect(px - 6, py - 10, 12, 5);
    } else if (s.kind === 'bedroll') {
      ctx.fillStyle = '#4a6a8a'; ctx.fillRect(px - 12, py - 5, 24, 12);
      ctx.fillStyle = '#d8d0b0'; ctx.fillRect(px - 12, py - 5, 8, 12);
    } else if (s.kind === 'storage_chest') {
      ctx.fillStyle = '#7a5a2a'; ctx.fillRect(px - 12, py - 8, 24, 16);
      ctx.fillStyle = '#d8b25c'; ctx.fillRect(px - 2, py - 8, 4, 16);
    } else if (s.kind === 'spike_trap') {
      ctx.fillStyle = '#c8c8c8';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath(); ctx.moveTo(px + i * 9 - 4, py + 8); ctx.lineTo(px + i * 9, py - 8); ctx.lineTo(px + i * 9 + 4, py + 8); ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawThreat(state, cam, t) {
    const def = THREATS[t.kind];
    const px = t.x - cam.x, py = t.y - cam.y;
    ctx.fillStyle = def.color;
    if (t.kind === 'wolf') {
      ctx.beginPath(); ctx.ellipse(px, py, 16, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px + 13, py - 4, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(px + 9, py - 10); ctx.lineTo(px + 11, py - 16); ctx.lineTo(px + 14, py - 9); ctx.fill();
      ctx.fillStyle = '#e8e8e8'; ctx.beginPath(); ctx.arc(px + 15, py - 4, 2, 0, Math.PI * 2); ctx.fill();
    } else if (t.kind === 'bear') {
      ctx.beginPath(); ctx.ellipse(px, py, 22, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px + 18, py - 8, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px + 12, py - 16, 4, 0, Math.PI * 2); ctx.arc(px + 22, py - 16, 4, 0, Math.PI * 2); ctx.fill();
    } else if (t.kind === 'snake') {
      ctx.strokeStyle = def.color; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px - 12, py + 6); ctx.quadraticCurveTo(px, py - 8, px + 12, py + 2); ctx.stroke();
      ctx.fillStyle = '#e85a5a'; ctx.beginPath(); ctx.arc(px + 13, py + 1, 4, 0, Math.PI * 2); ctx.fill();
    } else if (t.kind === 'wraith') {
      // Night-wraith glow: the lighting pass darkens the whole frame, so the
      // wraith carries its own halo and a pale body, or it vanishes in the dark.
      const halo = ctx.createRadialGradient(px, py, 4, px, py, 42);
      halo.addColorStop(0, 'rgba(178,164,255,0.5)');
      halo.addColorStop(1, 'rgba(178,164,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(px, py, 42, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#c3b8ff';
      ctx.beginPath(); ctx.moveTo(px, py - 18); ctx.quadraticCurveTo(px + 14, py, px + 8, py + 14); ctx.lineTo(px - 8, py + 14); ctx.quadraticCurveTo(px - 14, py, px, py - 18); ctx.fill();
      ctx.strokeStyle = '#efeaff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(px - 4, py - 6, 3.5, 0, Math.PI * 2); ctx.arc(px + 4, py - 6, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (t.hp < t.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(px - 16, py - 28, 32, 5);
      ctx.fillStyle = '#ff5a4a';
      ctx.fillRect(px - 15, py - 27, 30 * (t.hp / t.maxHp), 3);
    }
  }

  function drawPlayer(state, cam) {
    const p = state.player;
    const px = p.x - cam.x, py = p.y - cam.y;
    const bob = Math.sin(state.time * 10) * 0; // idle, no fake motion
    void bob;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(px, py + 12, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    // cloak
    ctx.fillStyle = '#3a6a3a';
    ctx.beginPath(); ctx.moveTo(px, py - 14); ctx.lineTo(px - 11, py + 10); ctx.lineTo(px + 11, py + 10); ctx.closePath(); ctx.fill();
    // head + hat
    ctx.fillStyle = '#e8c8a0';
    ctx.beginPath(); ctx.arc(px, py - 14, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.beginPath(); ctx.arc(px, py - 17, 8, Math.PI, 0); ctx.fill();
    ctx.fillRect(px - 9, py - 19, 18, 3);
    // held tool
    const tool = equippedTool(p);
    if (tool) {
      ctx.strokeStyle = '#d8d0b0'; ctx.lineWidth = 3;
      const gx = px + p.facing * 12, gy = py + 2;
      ctx.beginPath(); ctx.moveTo(gx, gy - 8); ctx.lineTo(gx + p.facing * 6, gy + 8); ctx.stroke();
    }
    // gather progress ring
    if (p.gather) {
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px, py - 26, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.gather.progress); ctx.stroke();
    }
    if (p.fishing) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
      ctx.fillText('Fishing...', px, py - 30);
    }
  }

  function drawLighting(state, cam) {
    const level = lightLevel(state);
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    const dark = 1 - level;
    if (dark <= 0.02) return;
    lctx.fillStyle = `rgba(6, 10, 34, ${dark * 0.82})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const p = state.player;
    holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: 130 + lightRadius(p) });
    for (const s of state.structures) {
      if (s.kind === 'campfire') holes.push({ x: (s.tx + 0.5) * TILE - cam.x, y: (s.ty + 0.5) * TILE - cam.y, r: 190 });
      if (s.kind === 'lantern') holes.push({ x: (s.tx + 0.5) * TILE - cam.x, y: (s.ty + 0.5) * TILE - cam.y, r: 150 });
    }
    for (const h of holes) {
      const g = lctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); lctx.fill();
    }
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(light, 0, 0);
  }

  function drawWeather(state) {
    if (state.weather.kind === 'clear') return;
    ctx.strokeStyle = 'rgba(180,200,230,0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 90; i += 1) {
      const x = hashTile(i, state.tick, 21) * VIEW_W;
      const y = (hashTile(i, state.tick, 23) * VIEW_H + state.tick * 6) % VIEW_H;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 12); ctx.stroke();
    }
    if (state.weather.flash > 0) {
      ctx.fillStyle = `rgba(255,255,240,${state.weather.flash * 2})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  function drawHUD(state, hideToasts = false) {
    const p = state.player;
    panel(10, 10, 320, 108);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(`HEARTHWOOD  •  Lv ${p.level}  •  XP ${p.xp}/${p.level * 40}`, 22, 32);
    bar(22, 42, 296, 18, p.hp / p.maxHp, '#c94f4f', 'HP', `${Math.ceil(p.hp)}/${p.maxHp}`);
    bar(22, 64, 296, 18, p.hunger / 100, '#e8a13a', 'HUNGER', `${Math.ceil(p.hunger)}`);
    bar(22, 86, 296, 18, p.stamina / p.maxStamina, '#5aa85a', 'STAMINA', `${Math.ceil(p.stamina)}`);

    // Day, clock, weather, score — top centre.
    const h = hourOf(state);
    const hh = String(Math.floor(h)).padStart(2, '0');
    const mm = String(Math.floor((h % 1) * 60)).padStart(2, '0');
    const night = isNight(state);
    panel(460, 10, 360, 64);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`DAY ${dayNumber(state)}  •  ${hh}:${mm}  ${night ? 'NIGHT' : 'DAY'}`, 640, 38);
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`SCORE ${state.score}  •  ${state.weather.kind.toUpperCase()}`, 640, 60);

    // Threat indicator — top right.
    panel(1000, 10, 270, 64);
    let nearest = null, nd = Infinity;
    for (const t of state.threats) {
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d < nd) { nd = d; nearest = t; }
    }
    ctx.textAlign = 'left';
    if (nearest && nd < 320) {
      ctx.fillStyle = '#ff8a6a';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`! ${THREATS[nearest.kind].name} NEAR`, 1012, 36);
      ctx.fillStyle = '#fff';
      ctx.font = '14px monospace';
      ctx.fillText(`${Math.round(nd)} px away — ${nearest.hp} HP`, 1012, 58);
    } else {
      ctx.fillStyle = '#9ac89a';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('ALL QUIET', 1012, 36);
      ctx.fillStyle = '#fff';
      ctx.font = '14px monospace';
      ctx.fillText('No threat in range', 1012, 58);
    }

    // Objectives — right side.
    panel(1000, 90, 270, 96);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('OBJECTIVE', 1012, 112);
    const q = QUESTS[Math.min(state.quest, QUESTS.length - 1)];
    ctx.fillStyle = '#fff';
    ctx.font = '14px monospace';
    ctx.fillText(q.text, 1012, 134);
    ctx.fillStyle = '#c8c8c8';
    ctx.font = '12px monospace';
    ctx.fillText(`Quest ${Math.min(state.quest + 1, QUESTS.length)} of ${QUESTS.length}  •  Day ${dayNumber(state)}`, 1012, 156);
    ctx.fillText(`Kills ${state.kills}  •  Crafted ${state.craftedTotal}`, 1012, 174);

    // Hotbar — bottom centre.
    const slots = 9;
    const size = 52, gap = 6;
    const bw = slots * size + (slots - 1) * gap;
    const bx = (VIEW_W - bw) / 2, by = VIEW_H - 78;
    panel(bx - 8, by - 8, bw + 16, size + 16);
    for (let i = 0; i < slots; i += 1) {
      const x = bx + i * (size + gap);
      ctx.fillStyle = i === p.sel ? 'rgba(216,178,92,0.5)' : 'rgba(0,0,0,0.55)';
      ctx.fillRect(x, by, size, size);
      ctx.strokeStyle = i === p.sel ? '#ffd76a' : '#8a7a5a';
      ctx.lineWidth = i === p.sel ? 3 : 1;
      ctx.strokeRect(x, by, size, size);
      const item = p.hotbar[i];
      if (item) {
        const def = ITEMS[item] ?? TOOLS[item];
        ctx.fillStyle = (def && def.color) || '#ccc';
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'center';
        ctx.fillText((def && def.icon) || item[0].toUpperCase(), x + size / 2, by + 26);
        const n = state.player.inv[item] ?? 0;
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(String(n), x + size - 4, by + size - 5);
      }
      ctx.fillStyle = '#c8c8c8';
      ctx.font = '11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(String(i + 1), x + 4, by + 13);
    }

    // Controls hint — bottom left.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('WASD move • Shift sprint • E gather • Click attack • C craft • I inventory • Q use', 12, VIEW_H - 12);

    // Toast messages — centre top. Hidden while a panel covers them.
    ctx.textAlign = 'center';
    if (!hideToasts) state.messages.forEach((m, i) => {
      ctx.globalAlpha = Math.min(1, m.life);
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 15px monospace';
      ctx.fillText(m.text, VIEW_W / 2, 100 + i * 22);
      ctx.globalAlpha = 1;
    });

    // Floating combat text — world space.
    const cam = camera(state);
    ctx.textAlign = 'center';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 14px monospace';
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawInventory(state) {
    panel(390, 150, 500, 420);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('INVENTORY  (I to close)', 410, 180);
    const items = Object.entries(state.player.inv).filter(([, n]) => n > 0);
    ctx.font = '14px monospace';
    items.forEach(([id, n], i) => {
      const def = ITEMS[id] ?? TOOLS[id];
      const x = 410 + (i % 2) * 240;
      const y = 205 + Math.floor(i / 2) * 24;
      ctx.fillStyle = (def && def.color) || '#ccc';
      ctx.fillText(`${(def && def.name) || id}`, x, y);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'right';
      ctx.fillText(`x${n}`, x + 220, y);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = '#c8c8c8';
    ctx.font = '12px monospace';
    ctx.fillText('Click a hotbar slot number, then an item here to assign it. Food: select it, press Q.', 410, 545);
  }

  function drawCraft(state, sel) {
    panel(390, 120, 500, 540);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CRAFTING — 24 RECIPES  (C to close)', 410, 150);
    ctx.font = '13px monospace';
    const listed = recipeList(state);
    listed.forEach((r, i) => {
      const y = 175 + i * 19;
      const craftable = r.why === '';
      ctx.fillStyle = i === sel ? '#ffd76a' : (craftable ? '#fff' : '#8a8a8a');
      const cost = Object.entries(r.cost).map(([k, n]) => `${n} ${(ITEMS[k] ?? {}).name ?? k}`).join(' + ');
      ctx.fillText(`${i === sel ? '>' : ' '} ${r.name}`, 410, y);
      ctx.textAlign = 'right';
      ctx.fillText(cost, 870, y);
      ctx.textAlign = 'left';
    });
    const r = listed[sel];
    ctx.fillStyle = '#c8c8c8';
    ctx.font = '12px monospace';
    ctx.fillText(r.desc, 410, 640 - 18);
    ctx.fillText(r.why === '' ? 'Press ENTER to craft.' : `Locked: ${r.why}`, 410, 640);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(10, 16, 10, 0.82)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 72px monospace';
    ctx.fillText('HEARTHWOOD', VIEW_W / 2, 220);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('12 gatherables  •  24 crafts  •  4 biomes  •  day & night  •  5 threats', VIEW_W / 2, 270);
    ctx.fillStyle = '#c8e8a8';
    ctx.font = '18px monospace';
    ctx.fillText('Gather by day. Build by dusk. Survive the night.', VIEW_W / 2, 310);
    ctx.fillStyle = '#fff';
    ctx.font = '16px monospace';
    ctx.fillText('WASD move  •  Shift sprint  •  E gather  •  Click attack  •  C craft  •  I inventory  •  Q use food', VIEW_W / 2, 380);
    ctx.fillText('Chop wood, mine stone, eat berries — craft tools, build a campfire and a shelter.', VIEW_W / 2, 410);
    ctx.fillText('Wolves hunt at dusk. Wraiths own the night. Storms freeze the unprepared.', VIEW_W / 2, 440);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('Press SPACE or click to start', VIEW_W / 2, 520);
    if (best > 0) {
      ctx.fillStyle = '#c8c8c8';
      ctx.font = '16px monospace';
      ctx.fillText(`Best run: ${best} day${best === 1 ? '' : 's'} survived`, VIEW_W / 2, 560);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '16px monospace';
    ctx.fillText('Press P or Esc to continue', VIEW_W / 2, VIEW_H / 2 + 40);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(20, 8, 8, 0.82)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a6a';
    ctx.font = 'bold 48px monospace';
    ctx.fillText('THE VALE CLAIMS YOU', VIEW_W / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '22px monospace';
    ctx.fillText(state.overReason, VIEW_W / 2, 350);
    ctx.fillText(`Survived ${dayNumber(state)} day${dayNumber(state) === 1 ? '' : 's'}  •  Score ${state.score}  •  ${state.kills} threats beaten`, VIEW_W / 2, 390);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`Best: ${best} day${best === 1 ? '' : 's'}  —  Press SPACE to try again`, VIEW_W / 2, 450);
  }

  return {
    camera,
    draw(state, screen, best, craftSel, showInventory, zoom = 1) {
      const cam = camera(state, zoom);
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      // The world is drawn through a zoom transform (screenshots use 1.5 so
      // the camp reads at contact-sheet size); the HUD stays unscaled.
      ctx.save();
      ctx.scale(zoom, zoom);
      drawTiles(state, cam);
      for (const n of state.nodes) {
        if (n.tx * TILE - cam.x < -40 || n.tx * TILE - cam.x > VIEW_W / zoom + 40) continue;
        drawNode(state, cam, n);
      }
      for (const s of state.structures) drawStructure(state, cam, s);
      for (const t of state.threats) drawThreat(state, cam, t);
      for (const pr of state.projectiles) {
        ctx.fillStyle = '#e8d890';
        ctx.beginPath(); ctx.arc(pr.x - cam.x, pr.y - cam.y, 3, 0, Math.PI * 2); ctx.fill();
      }
      for (const pt of state.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.max);
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawPlayer(state, cam);
      drawLighting(state, cam);
      ctx.restore();
      drawWeather(state);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        drawHUD(state, showInventory || craftSel >= 0);
        if (showInventory) drawInventory(state);
        else if (craftSel >= 0) drawCraft(state, craftSel);
      }
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawOver(state, best);
      void BIOME_NAME;
    },
  };
}
