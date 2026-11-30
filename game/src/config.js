// HEARTHWOOD — config: every number the game balances on lives here.
// One file, one job: constants, item tables, the 24 recipes, the 5 threats,
// the 4 biomes and the quest chain. No logic, no rendering, no randomness.
export const TILE = 32;
export const WORLD_TILES = 72;
export const WORLD_PX = WORLD_TILES * TILE;
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const STEP = 1 / 60;
export const DAY_LEN = 240; // one full day = 240 seconds of play
export const START_HOUR = 6; // the first morning starts at 06:00

export const PLAYER_SPEED = 150;
export const PLAYER_SPRINT = 215;
export const PLAYER_RADIUS = 13;
export const GATHER_RANGE = 56;
export const ATTACK_RANGE = 62;

// ---- biomes (tile ids) ----
export const BIOME = { MEADOW: 0, FOREST: 1, HILLS: 2, MARSH: 3 };
export const BIOME_NAME = ['Meadow', 'Pine Forest', 'Rocky Hills', 'Marsh'];
export const BIOME_COLOR = ['#7fae5c', '#4c7d46', '#9a8f74', '#6d8a68'];
export const BIOME_DETAIL = ['#8fbc6a', '#5d9155', '#a89a80', '#7d9a76'];

// ---- gatherable items: 12 kinds, each tied to a node kind in the world ----
export const ITEMS = {
  wood:   { name: 'Wood',   color: '#a0713d', icon: 'W' },
  stone:  { name: 'Stone',  color: '#9a9a9a', icon: 'S' },
  berry:  { name: 'Berry',  color: '#c94f6d', icon: 'B', food: 18 },
  fiber:  { name: 'Fiber',  color: '#c8b96a', icon: 'F' },
  mushroom:{ name: 'Mushroom', color: '#d8c8e8', icon: 'M', food: 12 },
  herb:   { name: 'Herb',   color: '#7ac87a', icon: 'H' },
  flint:  { name: 'Flint',  color: '#6a6a72', icon: 'L' },
  clay:   { name: 'Clay',   color: '#b56a4a', icon: 'C' },
  iron:   { name: 'Iron Ore', color: '#8a94a8', icon: 'I' },
  hide:   { name: 'Hide',   color: '#c8a888', icon: 'D' },
  bone:   { name: 'Bone',   color: '#e8e8d8', icon: 'O' },
  honey:  { name: 'Honey',  color: '#e8b820', icon: 'Y', food: 25 },
  meat:   { name: 'Raw Meat', color: '#c96a6a', icon: 'R' },
  cooked_meat: { name: 'Cooked Meat', color: '#a85a30', icon: 'K', food: 40 },
  fish:   { name: 'Fish',   color: '#7aa8c8', icon: 'J', food: 30 },
  arrow:  { name: 'Arrow',  color: '#d8d0b0', icon: 'A' },
  bandage:{ name: 'Bandage', color: '#f0e8d0', icon: '+' },
  rope:   { name: 'Rope',   color: '#b8a888', icon: '~' },
};

// ---- tools: inventory items that change how fast / hard the player works ----
export const TOOLS = {
  stone_axe:    { name: 'Stone Axe',    gather: { wood: 2.2, fiber: 1.4 }, damage: 12 },
  wooden_spear: { name: 'Wooden Spear', damage: 18, reach: 78 },
  stone_knife:  { name: 'Stone Knife',  gather: { fiber: 2.0, herb: 2.0, mushroom: 1.6 }, damage: 10 },
  stone_pickaxe:{ name: 'Stone Pickaxe', gather: { stone: 2.4, iron: 2.4, flint: 2.0, clay: 1.8 }, damage: 12 },
  iron_axe:     { name: 'Iron Axe',     gather: { wood: 3.0, fiber: 1.8 }, damage: 18 },
  iron_sword:   { name: 'Iron Sword',   damage: 30, reach: 70 },
  bow:          { name: 'Bow',          damage: 22, ranged: true },
  torch:        { name: 'Torch',        light: 150, damage: 8 },
  lantern:      { name: 'Lantern',      light: 240, damage: 8 },
  leather_armor:{ name: 'Leather Armor', armor: 0.35 },
  backpack:     { name: 'Backpack',     slots: 9 },
  fishing_rod:  { name: 'Fishing Rod',  fish: true },
  stone_hammer: { name: 'Stone Hammer', build: 2.0, damage: 14 },
};

// ---- the 24 craftable recipes ----
export const RECIPES = [
  { id: 'stone_axe',     name: 'Stone Axe',     cost: { stone: 2, wood: 1 },            needs: 'hand',      desc: 'Chop wood 2x faster' },
  { id: 'wooden_spear',  name: 'Wooden Spear',  cost: { wood: 2, flint: 1 },            needs: 'hand',      desc: 'Long reach melee weapon' },
  { id: 'stone_knife',   name: 'Stone Knife',   cost: { stone: 1, flint: 1 },           needs: 'hand',      desc: 'Gather fiber and herbs 2x faster' },
  { id: 'torch',         name: 'Torch',         cost: { wood: 1, fiber: 1 },            needs: 'hand',      desc: 'Light for the night' },
  { id: 'campfire',      name: 'Campfire',      cost: { wood: 5, stone: 3 },            needs: 'hand',      desc: 'Cook food, warm light, keeps storms off', structure: true },
  { id: 'workbench',     name: 'Workbench',     cost: { wood: 4, stone: 2 },            needs: 'hand',      desc: 'Unlocks advanced crafting', structure: true },
  { id: 'wooden_wall',   name: 'Wooden Wall',   cost: { wood: 3 },                       needs: 'hand',      desc: 'Blocks threats', structure: true },
  { id: 'wooden_floor',  name: 'Wooden Floor',  cost: { wood: 2 },                       needs: 'hand',      desc: 'A floor for your camp', structure: true },
  { id: 'shelter',       name: 'Shelter',       cost: { wood: 8, fiber: 4 },            needs: 'workbench', desc: 'Sleep to heal, safe from storms', structure: true },
  { id: 'stone_pickaxe', name: 'Stone Pickaxe', cost: { stone: 3, wood: 2 },            needs: 'workbench', desc: 'Mine stone and iron 2x faster' },
  { id: 'iron_axe',      name: 'Iron Axe',      cost: { iron: 2, wood: 2 },             needs: 'workbench', desc: 'Chop wood 3x faster' },
  { id: 'iron_sword',    name: 'Iron Sword',    cost: { iron: 3, wood: 1 },             needs: 'workbench', desc: 'Heavy melee damage' },
  { id: 'bow',           name: 'Bow',           cost: { wood: 3, fiber: 2 },            needs: 'workbench', desc: 'Shoot arrows from afar' },
  { id: 'arrows',        name: 'Arrows x5',     cost: { wood: 1, flint: 1 },            needs: 'workbench', desc: 'Ammo for the bow', gives: 5 },
  { id: 'bandage',       name: 'Bandage',       cost: { fiber: 2, herb: 1 },            needs: 'hand',      desc: 'Heal 30 HP when used' },
  { id: 'cooked_meat',  name: 'Cooked Meat',   cost: { meat: 1 },                       needs: 'campfire',  desc: 'Restores 40 hunger', gives: 1 },
  { id: 'rope',          name: 'Rope',          cost: { fiber: 3 },                      needs: 'hand',      desc: 'Crafting material' },
  { id: 'leather_armor', name: 'Leather Armor', cost: { hide: 4, fiber: 2 },            needs: 'workbench', desc: 'Take 35% less damage' },
  { id: 'backpack',      name: 'Backpack',      cost: { hide: 4, rope: 2 },             needs: 'workbench', desc: '+9 inventory slots' },
  { id: 'spike_trap',    name: 'Spike Trap',    cost: { wood: 2, iron: 1 },             needs: 'workbench', desc: 'Hurts threats that step on it', structure: true },
  { id: 'lantern',       name: 'Lantern',       cost: { iron: 1, torch: 1 },            needs: 'workbench', desc: 'Big warm light radius' },
  { id: 'bedroll',       name: 'Bedroll',       cost: { fiber: 3, hide: 2 },            needs: 'hand',      desc: 'Rest here to heal fast', structure: true },
  { id: 'storage_chest', name: 'Storage Chest', cost: { wood: 4, iron: 1 },             needs: 'workbench', desc: 'Marks your camp', structure: true },
  { id: 'fishing_rod',   name: 'Fishing Rod',   cost: { wood: 2, fiber: 1, rope: 1 },   needs: 'workbench', desc: 'Fish the marsh pools' },
];

// ---- the 5 threats ----
export const THREATS = {
  wolf:   { name: 'Wolf',        hp: 30,  speed: 92,  damage: 8,  range: 220, color: '#6a6a72', xp: 12, drop: { hide: 1, meat: 1, bone: 1 } },
  bear:   { name: 'Bear',        hp: 120, speed: 56,  damage: 20, range: 200, color: '#5a4030', xp: 30, drop: { hide: 3, meat: 2, bone: 2 } },
  snake:  { name: 'Snake',       hp: 15,  speed: 132, damage: 5,  range: 180, color: '#4a8a3a', xp: 8,  drop: { meat: 1, bone: 1 } },
  wraith: { name: 'Night Wraith', hp: 40, speed: 112, damage: 12, range: 340, color: '#8a7ad8', xp: 20, drop: { bone: 2, herb: 1 } },
  storm:  { name: 'Storm',       hp: 0,   speed: 0,   damage: 1,  range: 0,   color: '#5a6a8a', xp: 0,  drop: {} },
};

// ---- world nodes: what grows / lies where ----
export const NODES = {
  tree:      { item: 'wood',   amount: 3, gatherTime: 1.0, biomes: [BIOME.FOREST, BIOME.MEADOW], color: '#2e6b2e' },
  pine:      { item: 'wood',   amount: 4, gatherTime: 1.2, biomes: [BIOME.FOREST], color: '#1e4d2e' },
  rock:      { item: 'stone',  amount: 3, gatherTime: 1.4, biomes: [BIOME.HILLS, BIOME.MEADOW], color: '#8a8a8a' },
  ironrock:  { item: 'iron',   amount: 2, gatherTime: 2.0, biomes: [BIOME.HILLS], color: '#7a8498' },
  berrybush: { item: 'berry',  amount: 3, gatherTime: 0.7, biomes: [BIOME.MEADOW, BIOME.FOREST], color: '#a83a5a' },
  fibergrass:{ item: 'fiber',  amount: 2, gatherTime: 0.6, biomes: [BIOME.MEADOW, BIOME.MARSH], color: '#c8b96a' },
  mushroom:  { item: 'mushroom', amount: 2, gatherTime: 0.6, biomes: [BIOME.MARSH, BIOME.FOREST], color: '#c8b8d8' },
  herbplant: { item: 'herb',   amount: 2, gatherTime: 0.7, biomes: [BIOME.MEADOW, BIOME.MARSH], color: '#5aa85a' },
  flintstone:{ item: 'flint',  amount: 2, gatherTime: 1.0, biomes: [BIOME.HILLS, BIOME.MARSH], color: '#5a5a62' },
  claypit:   { item: 'clay',   amount: 3, gatherTime: 1.0, biomes: [BIOME.MARSH], color: '#a85a3a' },
  beehive:   { item: 'honey',  amount: 2, gatherTime: 1.6, biomes: [BIOME.FOREST], color: '#d8a820' },
  bones:     { item: 'bone',   amount: 2, gatherTime: 0.8, biomes: [BIOME.HILLS, BIOME.MARSH], color: '#e8e8d8' },
};

// ---- the quest chain: one objective at a time, each with a counter ----
export const QUESTS = [
  { text: 'Gather 5 Wood',        need: { wood: 5 } },
  { text: 'Craft a Stone Axe',    need: { craft: 'stone_axe' } },
  { text: 'Build a Campfire',     need: { build: 'campfire' } },
  { text: 'Build a Shelter',      need: { build: 'shelter' } },
  { text: 'Survive Night 1',      need: { day: 2 } },
  { text: 'Gather 10 Stone',      need: { stone: 10 } },
  { text: 'Craft an Iron Sword',  need: { craft: 'iron_sword' } },
  { text: 'Survive Day 3',        need: { day: 4 } },
  { text: 'Survive one more day', need: { day: 999 } },
];

export const HUNGER_DRAIN = 100 / 300; // hunger 100 -> 0 in 300 s without food
export const STAMINA_DRAIN_SPRINT = 22; // per second
export const STAMINA_REGEN = 14; // per second
export const XP_PER_LEVEL = 40;
export const BEST_KEY = 'hearthwood-best-days';
