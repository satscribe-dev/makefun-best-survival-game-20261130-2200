// HEARTHWOOD — fx: floating combat text and toast messages.
// Kept apart from world.js so threats.js can use it without a module cycle.
export function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 1.2, max: 1.2 });
}

export function addMessage(state, text) {
  state.messages.push({ text, life: 4, max: 4 });
  if (state.messages.length > 3) state.messages.shift();
}
