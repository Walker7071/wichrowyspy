import type { BuildingType, Card, GoalId, Res } from './engine';

/** Wszystkie ikony rysujemy ręcznie w polu 48x48. Te same trafiają do interfejsu i na tabliczki wysp. */
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/** Płatek rozety skierowany na północ, ze środkiem w (0,0). */
export const petalPath = (len: number, width: number) =>
  `M0 0C${width} ${-len * 0.28} ${width} ${-len * 0.72} 0 ${-len}C${-width} ${-len * 0.72} ${-width} ${-len * 0.28} 0 0Z`;

const rosette = (fill: string, r = 18, at = '24 24') =>
  `<g transform="translate(${at})" fill="${fill}">${[0, 60, 120, 180, 240, 300]
    .map((a) => `<path transform="rotate(${a})" d="${petalPath(r, r * 0.34)}"/>`)
    .join('')}</g>`;

export const RES_ICON: Record<Res, string> = {
  vine: svg(
    `<path d="M10 42C9 30 13 25 22 24C32 23 37 17 34 11C31 6 23 8 24 14C25 18 30 17 29 14" stroke="#1d5f33" stroke-width="4.5"/>
     <path d="M12 31C3 30 3 21 6 17C13 18 16 24 12 31Z" fill="#3fa65c"/><path d="M22 24C22 33 30 38 38 35C38 27 30 22 22 24Z" fill="#59bd6c"/>
     <path d="M24 26L34 33M11 28L7.5 20" stroke="#1d5f33" stroke-width="1.6"/>`,
  ),
  flax: svg(
    `<path d="M24 30V44M24 40C19 40 16 38 14 34" stroke="#4d8a55" stroke-width="3"/>
     <g transform="translate(24 20)">${[0, 72, 144, 216, 288]
       .map(
         (a) =>
           `<g transform="rotate(${a})"><path d="M0 0C10 -5 9 -17 0 -18C-9 -17 -10 -5 0 0Z" fill="#4b82e6"/><path d="M0 -4V-14" stroke="#1f4596" stroke-width="1.5"/></g>`,
       )
       .join('')}<circle r="4" fill="#ffd24a"/></g>`,
  ),
  honey: svg(
    `<path d="M24 4L39 12.5V29.5L24 38L9 29.5V12.5Z" fill="#f0a21a"/><path d="M24 10L33.5 15.5V26.5L24 32L14.5 26.5V15.5Z" fill="#ffd05a"/>
     <path d="M15 32.9V40a3 3 0 0 0 6 0V36.3Z" fill="#f0a21a"/><path d="M27 36.3V43a3 3 0 0 0 6 0V32.9Z" fill="#d98a0c"/>
     <path d="M19 17.5L24 14.6" stroke="#fff3cf" stroke-width="3"/>`,
  ),
  copper: svg(
    `<path d="M15 9H33L37 22H11Z" fill="#e58a55"/><path d="M15 9H33L31 13H17Z" fill="#ffc198"/>
     <path d="M7 25H22L25 39H3Z" fill="#c25a2a"/><path d="M7 25H22L20.5 29H8.5Z" fill="#f0a077"/>
     <path d="M26 25H41L45 39H27.5Z" fill="#a74619"/><path d="M26 25H41L39.5 29H27Z" fill="#e58a55"/>`,
  ),
  crystal: svg(
    `<path d="M24 3L32 13V42H16V13Z" fill="#a878ea"/><path d="M24 3L32 13V42H24Z" fill="#7a44bf"/><path d="M24 3L20 14V42H16V13Z" fill="#d6baff"/>
     <path d="M9 20L15 27V42H4V27Z" fill="#8b54cf"/><path d="M9 20L8 28V42H4V27Z" fill="#c39cf5"/>
     <path d="M39 17L44 25V42H33V25Z" fill="#6a37ab"/><path d="M39 17L37 26V42H33V25Z" fill="#a878ea"/>`,
  ),
};

/** Ikony budowli i działań korzystają z currentColor, żeby pasowały do nacięć w drewnie. */
export const BUILD_ICON: Record<BuildingType | 'bridge' | 'discover' | 'trade' | 'ruins' | 'storm', string> = {
  bridge: svg(
    `<path d="M4 14C14 25 34 25 44 14" stroke="currentColor" stroke-width="3"/><path d="M4 28C14 37 34 37 44 28" stroke="currentColor" stroke-width="5.5"/>
     <path d="M5 11V32M43 11V32M14 21V33M24 23V35M34 21V33" stroke="currentColor" stroke-width="3"/>`,
  ),
  haven: svg(
    `<path d="M6 25L19 9L32 25Z" fill="currentColor"/><path d="M10 27H28V42H10Z" fill="currentColor"/><path d="M16 42V33H22V42Z" fill="var(--cut,#f2c889)"/>
     <path d="M39 42V8" stroke="currentColor" stroke-width="3.5"/><path d="M39 7L46 11L39 15Z" fill="currentColor"/>`,
  ),
  mill: svg(
    `<path d="M18 22H30L34 44H14Z" fill="currentColor"/><path d="M21 44V36H27V44Z" fill="var(--cut,#f2c889)"/>
     <g transform="translate(24 18) rotate(20)" fill="currentColor">${[0, 90, 180, 270]
       .map((a) => `<path transform="rotate(${a})" d="M-1.5 0V-17H6V-4H1.5V0Z"/>`)
       .join('')}</g><circle cx="24" cy="18" r="2.6" fill="var(--cut,#f2c889)"/>`,
  ),
  market: svg(
    `<path d="M7 8H41L45 20H3Z" fill="currentColor"/><path d="M3 20a5.25 5.25 0 0 0 10.5 0a5.25 5.25 0 0 0 10.5 0a5.25 5.25 0 0 0 10.5 0a5.25 5.25 0 0 0 10.5 0Z" fill="currentColor"/>
     <path d="M15 9L13.5 20M24 9V20M33 9L34.5 20" stroke="var(--cut,#f2c889)" stroke-width="2"/><path d="M8 27V42M40 27V42" stroke="currentColor" stroke-width="3.5"/><path d="M6 32H42V38H6Z" fill="currentColor"/>`,
  ),
  lighthouse: svg(
    `<path d="M18 18H30L33 44H15Z" fill="currentColor"/><path d="M17 8H31V16H17Z" fill="currentColor"/><path d="M15 8L24 2L33 8Z" fill="currentColor"/>
     <path d="M17 26H31M16 34H32" stroke="var(--cut,#f2c889)" stroke-width="3"/><path d="M12 12L3 8M12 14L3 18M36 12L45 8M36 14L45 18" stroke="currentColor" stroke-width="2.6"/>`,
  ),
  discover: svg(
    `<path d="M11 6H35V34a7 7 0 0 1-7 7H11Z" fill="currentColor"/><path d="M35 36H42a7 7 0 0 1-7 6H20" stroke="currentColor" stroke-width="3"/>${rosette('var(--cut,#f2c889)', 10, '23 21')}`,
  ),
  trade: svg(
    `<path d="M6 17H36M28 8L38 17L28 26" stroke="currentColor" stroke-width="4.5"/><path d="M42 33H12M20 24L10 33L20 42" stroke="currentColor" stroke-width="4.5"/>`,
  ),
  ruins: svg(
    `<path d="M6 42H42M10 42V16H16V42M20 42V22H26V42M32 42V12H38V42M8 14H18M30 10H40" stroke="currentColor" stroke-width="3.5"/><path d="M12 9C18 3 28 2 34 6" stroke="currentColor" stroke-width="3.5"/>`,
  ),
  storm: svg(
    `<path d="M13 29a8 8 0 0 1 0-16a12 12 0 0 1 22-2a9 9 0 0 1 1 18Z" fill="currentColor"/><path d="M25 25L18 35H25L21 45L33 31H26L30 25Z" fill="#ffc21f"/>`,
  ),
};

export const CARD_ICON: Record<Card, string> = {
  windcaller: svg(
    `<path d="M5 18H28a6 6 0 1 0-6-6M5 26H38a6 6 0 1 1-6 6M5 34H20a5 5 0 1 1-5 5" stroke="currentColor" stroke-width="4"/>`,
  ),
  stormherd: BUILD_ICON.storm,
  balloon: svg(
    `<path d="M24 3C36 3 41 12 39 20C37 27 31 30 29 34H19C17 30 11 27 9 20C7 12 12 3 24 3Z" fill="currentColor"/><path d="M24 4C18 12 18 25 22 33M24 4C30 12 30 25 26 33" stroke="var(--cut,#fff)" stroke-width="2"/><path d="M19 38H29V45H19Z" fill="currentColor"/>`,
  ),
  wreck: svg(
    `<path d="M4 26H44L36 40H12Z" fill="currentColor"/><path d="M20 26L27 5M27 5L38 20L23 17" stroke="currentColor" stroke-width="3.5"/><path d="M14 31L20 36M30 30L26 37" stroke="var(--cut,#fff)" stroke-width="2.5"/><path d="M4 45H14M22 45H44" stroke="currentColor" stroke-width="3"/>`,
  ),
  fair: BUILD_ICON.market,
  vanesmith: svg(
    `<path d="M24 14V44M16 44H32" stroke="currentColor" stroke-width="4"/><path d="M6 14H34M34 5L44 14L34 23Z" stroke="currentColor" stroke-width="3.5" fill="currentColor"/><path d="M6 8V20M11 8V20" stroke="currentColor" stroke-width="3"/>`,
  ),
  chronicle: svg(
    `<path d="M24 12C19 7 11 7 4 9V39C11 37 19 37 24 42C29 37 37 37 44 39V9C37 7 29 7 24 12Z" fill="currentColor"/><path d="M24 13V40" stroke="var(--cut,#fff)" stroke-width="2.5"/><path d="M10 17L18 18M10 24L18 25M30 18L38 17M30 25L38 24" stroke="var(--cut,#fff)" stroke-width="2.5"/>`,
  ),
};

export const GOAL_ICON: Record<GoalId, string> = {
  weaver: BUILD_ICON.bridge,
  tastes: svg(
    `<g fill="currentColor">${[0, 72, 144, 216, 288]
      .map((a) => `<path transform="translate(24 25) rotate(${a}) translate(0 -14)" d="M0 -7L6 -3.5V3.5L0 7L-6 3.5V-3.5Z"/>`)
      .join('')}</g>`,
  ),
  sails: svg(
    `<path d="M22 4V36" stroke="currentColor" stroke-width="3.5"/><path d="M25 6C38 12 40 24 36 32H25Z" fill="currentColor"/><path d="M19 12C10 18 8 26 9 32H19Z" fill="currentColor"/><path d="M6 37H42L36 45H12Z" fill="currentColor"/>`,
  ),
  crafts: svg(
    `<path d="M10 42L28 20M20 10L36 24L41 18L26 5Z" stroke="currentColor" stroke-width="4" fill="currentColor"/><path d="M38 42L24 28" stroke="currentColor" stroke-width="5"/><path d="M14 18L6 10" stroke="currentColor" stroke-width="5"/>`,
  ),
  spanner: svg(
    `<circle cx="9" cy="34" r="6" fill="currentColor"/><circle cx="39" cy="14" r="6" fill="currentColor"/><path d="M14 30L19 27M23 24L27 22M31 19L34 17" stroke="currentColor" stroke-width="4"/>`,
  ),
  mapper: BUILD_ICON.discover,
};

export const UI_ICON = {
  cards: svg(`<path d="M8 12L26 6L36 36L18 42Z" fill="currentColor"/><path d="M31 9L42 14L36 33" stroke="currentColor" stroke-width="3.5"/>`),
  hand: svg(`<path d="M7 14H25V42H7Z" fill="currentColor"/><path d="M14 8H33V36M22 3H41V30" stroke="currentColor" stroke-width="3.5"/>`),
  sound: svg(`<path d="M6 18H14L25 8V40L14 30H6Z" fill="currentColor"/><path d="M32 17a10 10 0 0 1 0 14M37 11a18 18 0 0 1 0 26" stroke="currentColor" stroke-width="4"/>`),
  mute: svg(`<path d="M6 18H14L25 8V40L14 30H6Z" fill="currentColor"/><path d="M32 18L43 30M43 18L32 30" stroke="currentColor" stroke-width="4"/>`),
  help: svg(`<path d="M15 16a9 9 0 1 1 13 8c-3 1.5-4 3-4 7" stroke="currentColor" stroke-width="5"/><circle cx="24" cy="40" r="3.5" fill="currentColor"/>`),
  menu: svg(`<path d="M8 13H40M8 24H40M8 35H40" stroke="currentColor" stroke-width="5"/>`),
  close: svg(`<path d="M12 12L36 36M36 12L12 36" stroke="currentColor" stroke-width="5"/>`),
  check: svg(`<path d="M9 25L20 36L40 13" stroke="currentColor" stroke-width="6"/>`),
} as const;

/** Tabliczka wyspy: rozeta z jednym zacinanym płatkiem i znak surowca. */
export function badgeSvg(dir: number | null, icon: string | null, lit: boolean): string {
  const disc = lit ? '#fff3b8' : '#fbfcfb';
  const petals =
    dir === null
      ? ''
      : [0, 1, 2, 3, 4, 5]
          .map(
            (d) =>
              `<path transform="rotate(${d * 60})" d="${petalPath(d === dir ? 54 : 26, d === dir ? 25 : 7)}" fill="${d === dir ? '#c4162e' : '#ccd5dd'}"/>`,
          )
          .join('');
  const inner = icon?.replace(/<svg[^>]*>/, '').replace('</svg>', '') ?? '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 208 136" width="416" height="272" stroke-linecap="round" stroke-linejoin="round">
    ${dir === null ? '' : `<circle cx="68" cy="68" r="62" fill="#1b2d57"/><circle cx="68" cy="68" r="56" fill="${disc}"/><g transform="translate(68 68)">${petals}<circle r="7" fill="#1b2d57"/></g>`}
    ${inner ? `<circle cx="156" cy="86" r="44" fill="#1b2d57"/><circle cx="156" cy="86" r="38.5" fill="${disc}"/><g transform="translate(130 60) scale(1.08)" fill="none" color="#4a5663">${inner}</g>` : ''}
  </svg>`;
}

/* ---------- Logo: litery z prostych cięć dłutem, O jako rozeta ---------- */

const GLYPHS: Record<string, { w: number; d: string }> = {
  W: { w: 74, d: 'M0 0L18 80L37 22L56 80L74 0' },
  I: { w: 0, d: 'M0 0V80' },
  C: { w: 44, d: 'M44 10L32 0H12L0 12V68L12 80H32L44 70' },
  H: { w: 46, d: 'M0 0V80M46 0V80M0 40H46' },
  R: { w: 46, d: 'M0 80V0H32L46 12V30L32 42H0M24 42L46 80' },
  Y: { w: 52, d: 'M0 0L26 40L52 0M26 40V80' },
  S: { w: 44, d: 'M44 10L34 0H10L0 10V28L10 38H34L44 48V70L34 80H10L0 70' },
  P: { w: 44, d: 'M0 80V0H32L44 12V32L32 44H0' },
};

export function logoSvg(): string {
  let x = 16;
  let letters = '';
  let flower = '';
  for (const ch of 'WICHROWYSPY') {
    if (ch === 'O') {
      flower = `<g transform="translate(${x + 40} 56)"><circle r="46" fill="#1b2d57"/><circle r="39" fill="#f3f5f4"/><g>${[0, 60, 120, 180, 240, 300]
        .map((a) => `<path transform="rotate(${a})" d="${petalPath(36, 13)}" fill="#c4162e"/>`)
        .join('')}</g><circle r="5" fill="#ffc21f"/></g>`;
      x += 80 + 28;
      continue;
    }
    const g = GLYPHS[ch];
    letters += `<path transform="translate(${x} 16)" d="${g.d}"/>`;
    x += g.w + 28;
  }
  const w = x - 12;
  const layer = (color: string, width: number, dy = 0) =>
    `<g transform="translate(0 ${dy})" stroke="${color}" stroke-width="${width}">${letters}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 118" fill="none" stroke-linejoin="miter" stroke-linecap="square" stroke-miterlimit="6" role="img" aria-label="Wichrowyspy">
    ${layer('#1b2d57', 24, 5)}${layer('#1b2d57', 24)}${layer('#f0c078', 14)}${layer('#8a5526', 3)}${flower}</svg>`;
}
