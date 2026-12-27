import {
  FAIR_TRADES,
  GOAL_NEED,
  HAND_LIMIT,
  LIGHTHOUSE_DRAW,
  WRECK_DRAW,
  type BotLevel,
  type BuildingType,
  type Card,
  type Dir,
  type GoalId,
  type Kind,
  type Res,
} from './engine';

export const RES_NAME: Record<Res, string> = {
  vine: 'pnącza',
  flax: 'len',
  honey: 'miód',
  copper: 'miedź',
  crystal: 'kryształ',
};

export const KIND_NAME: Record<Kind, string> = {
  vine: 'Gaj pnączy',
  flax: 'Pole lnu',
  honey: 'Miodowa łąka',
  copper: 'Miedziane skały',
  crystal: 'Kryształowe iglice',
  ruins: 'Ruiny lotników',
};

export const DIR_NAME: Record<Dir, string> = {
  0: 'na północ',
  1: 'na północny wschód',
  2: 'na południowy wschód',
  3: 'na południe',
  4: 'na południowy zachód',
  5: 'na północny zachód',
};

export const BUILD_NAME: Record<BuildingType | 'bridge' | 'discover', string> = {
  bridge: 'Most',
  haven: 'Przystań',
  mill: 'Młyn',
  market: 'Targ',
  lighthouse: 'Latarnia',
  discover: 'Odkrycie',
};

export const BUILD_HINT: Record<BuildingType | 'bridge' | 'discover', string> = {
  bridge: 'Łączy dwie sąsiednie wyspy. Zbierasz z każdej wyspy, do której sięga twój most.',
  haven: 'Stawiasz ją na wolnej wyspie, do której prowadzi twój most. Daje 1 punkt.',
  mill: 'Rozbudowa przystani. Podwaja zbiory z tej wyspy. Razem 2 punkty.',
  market: 'Rozbudowa przystani. Bank wymienia ci 2 za 1 zamiast 3 za 1. Razem 2 punkty.',
  lighthouse: `Rozbudowa przystani. Burza niczego ci nie zabiera, a każda wichura przynosi ${LIGHTHOUSE_DRAW} surowce. Razem 2 punkty.`,
  discover: 'Bierzesz kartę z talii Odkryć. W turze możesz zagrać jedną.',
};

export const CARD_NAME: Record<Card, string> = {
  windcaller: 'Zaklinacz wiatru',
  stormherd: 'Zaganiacz burz',
  balloon: 'Lot balonem',
  wreck: 'Wrak sterowca',
  fair: 'Jarmark',
  vanesmith: 'Kowal wiatrowskazów',
  chronicle: 'Kronika',
};

export const CARD_TEXT: Record<Card, string> = {
  windcaller: 'Wybierz kierunek. Ten wiatr powieje tylko dla ciebie.',
  stormherd: 'Przenieś burzę na dowolną wyspę i weź po 1 surowcu od każdego, kto z niej zbiera.',
  balloon: 'Zbuduj przystań na dowolnej wolnej wyspie, nawet bez mostu. Koszt płacisz jak zwykle.',
  wreck: `Weź ${WRECK_DRAW} losowe surowce.`,
  fair: `W tej turze możesz ${FAIR_TRADES} razy wymienić surowce z bankiem 1 za 1.`,
  vanesmith: 'Przestaw wiatrowskaz na wyspie, na której masz budynek.',
  chronicle: 'Daje 1 punkt. Nie trzeba jej zagrywać, a rywale o niej nie wiedzą.',
};

export const GOAL_NAME: Record<GoalId, string> = {
  weaver: 'Tkacz mostów',
  tastes: 'Pięć smaków',
  sails: 'Pełne żagle',
  crafts: 'Trzy rzemiosła',
  spanner: 'Od krańca do krańca',
  mapper: 'Kartograf',
};

export const GOAL_TEXT: Record<GoalId, string> = {
  weaver: `Zbuduj ${GOAL_NEED.weaver} mostów.`,
  tastes: 'Miej budynki na wyspach wszystkich 5 surowców.',
  sails: `Miej sieć, której jeden wiatr przynosi naraz ${GOAL_NEED.sails} surowce.`,
  crafts: 'Miej młyn, targ i latarnię.',
  spanner: `Połącz mostami wyspy odległe o ${GOAL_NEED.spanner} pól.`,
  mapper: `Zdobądź ${GOAL_NEED.mapper} Odkrycia.`,
};

export const BOT_NAME: Record<BotLevel, string> = { easy: 'Bot łatwy', normal: 'Bot średni', hard: 'Bot trudny' };

export const BOT_NAMES = ['Halka', 'Bacuś', 'Wichna', 'Ondraszek', 'Zefiryna', 'Turoń'];

/** Odmiana rzeczownika po liczebniku: 1 punkt, 2 punkty, 5 punktów. */
export function plural(n: number, one: string, few: string, many: string): string {
  const d = Math.abs(n) % 10;
  const h = Math.abs(n) % 100;
  const word = n === 1 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
  return `${n} ${word}`;
}

export const points = (n: number) => plural(n, 'punkt', 'punkty', 'punktów');
export const cardsCount = (n: number) => plural(n, 'surowiec', 'surowce', 'surowców');

export const RULES: { title: string; icon: string; lines: string[] }[] = [
  {
    title: 'O co chodzi',
    icon: 'haven',
    lines: [
      'Łączysz latające wyspy mostami, zbierasz to, co przyniesie wiatr, i stawiasz przystanie.',
      'Wygrywa, kto w swojej turze pierwszy zbierze ustaloną liczbę punktów.',
      'Na start każdy stawia dwie przystanie, każdą z jednym mostem.',
    ],
  },
  {
    title: 'Wiatr',
    icon: 'rosette',
    lines: [
      'Na początku tury losujesz dwa kierunki i wybierasz, który z nich powieje.',
      'Czerwony płatek na tabliczce wyspy to jej wiatrowskaz. Wyspy zgodne z wiatrem dają surowce wszystkim graczom, którzy z nich zbierają.',
      'Zbierasz po 1 surowcu z każdej wyspy, na której masz budynek lub do której sięga twój most. Młyn podwaja zbiór.',
      'Gdy wiatr nic ci nie przyniósł w twojej turze, wyławiasz z chmur 1 losowy surowiec.',
    ],
  },
  {
    title: 'Wichura i burza',
    icon: 'storm',
    lines: [
      'Dwa takie same kierunki to wichura. Wiatr wieje jak zwykle, ale porywa też burzę.',
      `Kto ma więcej niż ${HAND_LIMIT} surowców, traci losową nadwyżkę.`,
      'Przesuwasz burzę na dowolną wyspę leżącą na linii wiatru. Rywale, którzy z niej zbierają, tracą po 1 surowcu.',
      'Wyspa pod burzą nic nie daje, dopóki burza nie odleci.',
    ],
  },
  {
    title: 'Budowa i handel',
    icon: 'trade',
    lines: [
      'Po wyborze wiatru budujesz, handlujesz i zagrywasz Odkrycia w dowolnej kolejności.',
      'Przystań rozbudujesz w młyn, targ albo latarnię. Każda rozbudowa działa inaczej.',
      'Bank wymienia 3 takie same surowce na 1 dowolny. Z targiem wystarczą 2.',
      'Z innymi graczami wymieniasz się na dowolnych warunkach.',
    ],
  },
  {
    title: 'Punkty',
    icon: 'discover',
    lines: [
      'Przystań to 1 punkt, a po rozbudowie 2 punkty.',
      'Budynek na ruinach daje 1 punkt więcej i darmowe Odkrycie, ale ruiny nie dają surowców.',
      'W każdej partii są 3 losowe zaszczyty po 2 punkty. Dostaje je ten, kto pierwszy spełni warunek.',
      'Karta Kronika to 1 ukryty punkt.',
    ],
  },
];
