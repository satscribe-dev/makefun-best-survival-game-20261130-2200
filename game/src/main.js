// HEARTHWOOD — main: boot and the one loop.
// Input is read every frame, the world advances in fixed 1/60 s steps, and the
// renderer paints what is there. Screens: title, play, paused, game over.
//
// ?seed=N fixes the world. ?shot=cover|night|craft|gather (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, dayNumber, step } from './world.js';
import { ACTION_CONFIRM, ACTION_CRAFT, ACTION_INVENTORY, ACTION_PAUSE, ACTION_USE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { craft, findRecipe } from './crafting.js';
import { useSelected } from './player.js';
import { sfx } from './audio.js';

const MAX_FRAME = 0.25;
// The craft panel lists recipes in config order; rows start at y=175, 19 px each.
const RECIPE_IDS = ['stone_axe', 'wooden_spear', 'stone_knife', 'torch', 'campfire', 'workbench', 'wooden_wall', 'wooden_floor', 'shelter', 'stone_pickaxe', 'iron_axe', 'iron_sword', 'bow', 'arrows', 'bandage', 'cooked_meat', 'rope', 'leather_armor', 'backpack', 'spike_trap', 'lantern', 'bedroll', 'storage_chest', 'fishing_rod'];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261130;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, scene.craftSel, scene.showInventory, scene.zoom ?? 1);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, () => renderer.camera(world));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let craftSel = -1;
  let showInventory = false;
  let accumulator = 0;
  let last = performance.now();
  let lastLevel = 1;
  let prevUp = false, prevDown = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createWorld(seed);
    Object.assign(world, fresh);
    accumulator = 0;
    craftSel = -1;
    showInventory = false;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood, craft an axe, build a campfire before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const days = dayNumber(world);
    if (days > best) {
      best = days;
      saveBest(best);
    }
    announce(`Game over. Survived ${days} days. Score ${world.score}. Best ${best}.`);
  }

  function craftSelected() {
    const recipe = findRecipe(RECIPE_IDS[craftSel]);
    if (recipe && craft(world, recipe.id)) sfx.craft();
  }

  function handleActions() {
    const actions = input.takeActions();
    const digit = input.takeDigit();
    if (digit >= 0 && screen === SCREEN_PLAY) {
      world.player.sel = digit;
      const item = world.player.hotbar[digit];
      if (item) announce(item);
    }
    if (actions & ACTION_USE && screen === SCREEN_PLAY) {
      const msg = useSelected(world);
      if (msg !== 'empty' && msg !== 'held') { announce(msg); sfx.eat(); }
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_PLAY && craftSel >= 0) craftSelected();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_CRAFT && screen === SCREEN_PLAY) {
      craftSel = craftSel < 0 ? 0 : -1;
      showInventory = false;
      announce(craftSel >= 0 ? 'Crafting open. Up/Down choose, Enter crafts.' : 'Crafting closed.');
    }
    if (actions & ACTION_INVENTORY && screen === SCREEN_PLAY) {
      showInventory = !showInventory;
      craftSel = -1;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      const inputState = input.read();
      // Craft panel: arrow keys move the selection on the press edge only.
      if (craftSel >= 0) {
        if (inputState.up && !prevUp) craftSel = Math.max(0, craftSel - 1);
        if (inputState.down && !prevDown) craftSel = Math.min(RECIPE_IDS.length - 1, craftSel + 1);
      }
      prevUp = inputState.up;
      prevDown = inputState.down;
      while (accumulator >= STEP) {
        step(world, inputState, STEP);
        accumulator -= STEP;
        if (world.over) { endGame(); break; }
      }
      if (world.player.level > lastLevel) {
        lastLevel = world.player.level;
        sfx.level();
      }
    } else if (screen === SCREEN_TITLE) {
      const idle = { up: false, down: false, left: false, right: false, sprint: false, action: false, mouseDown: false, mouseWorldX: 0, mouseWorldY: 0 };
      while (accumulator >= STEP) {
        step(world, idle, STEP);
        accumulator -= STEP;
        if (world.time > 30) {
          const fresh = createWorld(seed);
          Object.assign(world, fresh);
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best, craftSel, showInventory);
  }

  // Clicking a craft row selects it; clicking the selected row crafts it.
  canvas.addEventListener('click', (e) => {
    if (screen !== SCREEN_PLAY || craftSel < 0) return;
    const rect = canvas.getBoundingClientRect();
    const my = (e.clientY - rect.top) * (canvas.height / rect.height);
    const row = Math.floor((my - 175) / 19);
    if (row < 0 || row >= RECIPE_IDS.length) return;
    if (row === craftSel) craftSelected();
    else craftSel = row;
  });

  // Leaving the tab pauses a running game rather than letting the night pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Hearthwood. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
