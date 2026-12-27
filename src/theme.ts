import type { Kind, Res } from './engine';

/** Kolory nici z podhalańskiego haftu, po jednym dla każdego gracza. */
export const PLAYER_COLORS = [
  { name: 'Karminowy', main: '#d3213c', dark: '#8f1027', light: '#ff8b96', ink: '#ffffff' },
  { name: 'Chabrowy', main: '#2559cf', dark: '#15388c', light: '#8fb4ff', ink: '#ffffff' },
  { name: 'Słoneczny', main: '#ffc21f', dark: '#a97300', light: '#ffe58f', ink: '#2b1b0e' },
  { name: 'Smolny', main: '#2c2a35', dark: '#121118', light: '#a09fb3', ink: '#ffffff' },
] as const;

export const RES_COLOR: Record<Res, string> = {
  vine: '#2f8a4a',
  flax: '#3f74d6',
  honey: '#eda11a',
  copper: '#c25a2a',
  crystal: '#8b54cf',
};

export const KIND_COLOR: Record<Kind, string> = { ...RES_COLOR, ruins: '#7d8792' };
