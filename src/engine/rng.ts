/** Mały generator mulberry32. Stan trzymamy w stanie gry, żeby zapis odtwarzał partię co do rzutu. */
export function nextRandom(state: { rng: number }): number {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const randomInt = (state: { rng: number }, n: number) => Math.floor(nextRandom(state) * n);

export function shuffle<T>(state: { rng: number }, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(state, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
