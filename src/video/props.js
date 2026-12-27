// Objetos modelados por capas: cada pieza es una silueta en una hoja de 100 × 100 que luego se hincha.
// d: contorno relleno · s: trazo de grosor w · t: letra · z: altura de la pieza sobre el centro
const [INK, CREAM, CLAY, SAND, OLIVE, BLUE, PLUM, SUN, ROSE, SNOW] = ['#2b2320', '#f6ecd9', '#c95f3b', '#dcb57c', '#7d8a55', '#5f86a6', '#8d6f9e', '#ecb23f', '#e3a08e', '#fbf7ee'];

// El mismo color, en versión globo de feria.
export const GLOSS = { [INK]: '#160a38', [CREAM]: '#ffffff', [SNOW]: '#ffffff', [CLAY]: '#ff5a2b', [SAND]: '#ffb95e', [OLIVE]: '#1fbf83', [BLUE]: '#2a2be8', [PLUM]: '#7a35ea', [SUN]: '#ffd92e', [ROSE]: '#ff9ed8', '#cfe0e6': '#8fd6ff', '#a5482a': '#c93410', '#a5282a': '#e0123f', '#b57a16': '#c97a00', '#6b4a34': '#5a1fd1', '#8b8378': '#160a38', '#fbf7ee': '#ffffff' };

const box = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

export const PROPS = {
  // Temas
  code: [{ c: BLUE, d: box(12, 16, 76, 54, 7) }, { c: INK, d: box(19, 23, 62, 40, 4), z: 0.12, puff: 0.35 }, { c: SAND, d: box(3, 70, 94, 14, 6), z: 0.12 }, { c: CREAM, s: 'M38 35L29 43L38 51M62 35L71 43L62 51M53 33L47 53', w: 5, z: 0.36 }],
  ai: [{ c: OLIVE, s: 'M22 76V58', w: 19 }, { c: CLAY, s: 'M50 76V40', w: 19 }, { c: BLUE, s: 'M78 76V20', w: 19 }, { c: INK, s: 'M8 90H92', w: 8, z: 0.05 }],
  writing: [{ c: SUN, s: 'M36 64L76 24', w: 22 }, { c: SAND, d: 'M25 57L43 75L12 88Z', z: 0.02 }, { c: INK, d: 'M19 74L26 81L12 88Z', z: 0.12 }, { c: ROSE, s: 'M80 20L86 14', w: 22, z: 0.04 }],
  study: [{ c: CLAY, d: 'M3 28H97V84C78 78 62 80 50 90C38 80 22 78 3 84Z', puff: 0.35 }, { c: SNOW, d: 'M48 32C38 21 22 20 9 24V76C23 72 38 73 48 83Z', z: 0.14 }, { c: SNOW, d: 'M52 32C62 21 78 20 91 24V76C77 72 62 73 52 83Z', z: 0.14 }, { c: SAND, s: 'M18 38Q30 36 39 42M18 52Q30 50 39 56M61 42Q70 36 82 38M61 56Q70 50 82 52', w: 4, z: 0.42 }],
  work: [{ c: INK, s: 'M35 34V24Q35 18 41 18H59Q65 18 65 24V34', w: 8 }, { c: CLAY, d: box(8, 32, 84, 54, 10) }, { c: '#a5482a', s: 'M12 58H88', w: 6, z: 0.36 }, { c: SUN, d: box(42, 50, 16, 16, 4), z: 0.42 }],
  languages: [{ c: BLUE, d: `${box(4, 10, 58, 46, 16)}M16 50L12 72L34 52Z` }, { c: CLAY, d: `${box(40, 38, 56, 44, 16)}M84 76L90 96L66 78Z`, z: 0.3 }, { c: CREAM, t: 'ñ', x: 28, y: 33, px: 38, z: 0.42 }, { c: CREAM, t: 'A', x: 68, y: 60, px: 34, z: 0.72 }],
  travel: [{ c: BLUE, d: 'M50 34L97 62V74L50 60L3 74V62Z', turn: 0.7 }, { c: BLUE, d: 'M50 72L70 86V94L50 88L30 94V86Z', turn: 0.7 }, { c: SNOW, s: 'M50 15V84', w: 17, z: 0.1, turn: 0.7 }, { c: INK, s: 'M46 18H54', w: 5, z: 0.36, turn: 0.7 }],
  food: [{ c: INK, s: 'M68 68L92 92', w: 12 }, { c: INK, d: disc(42, 42, 38), puff: 0.4 }, { c: SNOW, d: 'M22 34C24 16 44 22 50 18C66 14 70 34 62 44C70 60 50 68 42 60C28 70 12 54 22 34Z', z: 0.28, puff: 0.4 }, { c: SUN, d: disc(42, 40, 11), z: 0.42, puff: 0.9 }],
  health: [{ c: SAND, s: 'M14 50H86', w: 9 }, { c: INK, s: 'M27 28V72M73 28V72', w: 16, z: 0.02 }, { c: CLAY, s: 'M11 38V62M89 38V62', w: 13, z: 0.02 }],
  games: [{ c: PLUM, d: 'M30 28H70C92 28 99 60 95 78C92 90 80 88 71 72H29C20 88 8 90 5 78C1 60 8 28 30 28Z' }, { c: CREAM, s: 'M30 40V58M21 49H39', w: 8, z: 0.38 }, { c: SUN, d: disc(66, 54, 6), z: 0.42 }, { c: CLAY, d: disc(78, 43, 6), z: 0.42 }],
  culture: [{ c: INK, d: box(10, 40, 80, 48, 6) }, { c: CREAM, s: 'M14 32L88 14', w: 14 }, { c: INK, s: 'M28 36L36 20M50 31L58 15M72 25L80 9', w: 6, z: 0.2 }, { c: CLAY, d: 'M42 52L64 64L42 77Z', z: 0.34 }],
  design: [{ c: SAND, d: 'M50 10C78 8 96 28 94 50C92 66 76 60 68 66C58 74 72 90 52 92C24 94 5 74 6 50C7 28 26 12 50 10Z' }, { c: CLAY, d: disc(32, 32, 8), z: 0.4 }, { c: BLUE, d: disc(58, 27, 8), z: 0.42 }, { c: SUN, d: disc(77, 43, 8), z: 0.36 }, { c: OLIVE, d: disc(26, 58, 8), z: 0.4 }],
  money: [{ c: SAND, d: disc(38, 60, 32) }, { c: SUN, d: disc(58, 42, 36), z: 0.28 }, { c: '#b57a16', t: '€', x: 58, y: 42, px: 50, z: 0.62 }],
  home: [{ c: CREAM, d: box(20, 42, 60, 48, 4) }, { c: CLAY, d: 'M4 52L50 10L96 52L88 58H12Z', z: 0.14 }, { c: BLUE, d: box(42, 62, 17, 28, 3), z: 0.32 }],
  science: [{ c: '#cfe0e6', d: 'M39 12H61V38L88 80Q92 92 80 92H20Q8 92 12 80L39 38Z' }, { c: OLIVE, d: 'M31 60H69L82 81Q84 87 78 87H22Q16 87 18 81Z', z: 0.24, puff: 0.5 }, { c: INK, s: 'M36 12H64', w: 8, z: 0.06 }, { c: CREAM, d: disc(44, 74, 5), z: 0.5 }, { c: CREAM, d: disc(58, 68, 3.6), z: 0.5 }],
  other: [{ c: SUN, d: disc(50, 38, 31) }, { c: SAND, d: box(36, 64, 28, 14, 4), z: 0.02 }, { c: INK, d: box(38, 78, 24, 12, 5) }, { c: CREAM, s: 'M40 40L47 50L53 38L60 50', w: 4, z: 0.4 }],

  // Comparaciones
  ship: [{ c: SUN, s: 'M28 36V20M46 36V20M64 36V20', w: 10 }, { c: INK, s: 'M28 18V15M46 18V15M64 18V15', w: 10, z: 0.02 }, { c: CREAM, d: box(16, 36, 62, 20, 4), z: 0.04 }, { c: INK, d: 'M3 52H98L87 80H14Z', z: 0.12 }, { c: CLAY, s: 'M16 74H84', w: 6, z: 0.36 }, { c: SUN, s: 'M22 62h.1M34 62h.1M46 62h.1M58 62h.1M70 62h.1', w: 5, z: 0.46 }],
  iceberg: [{ c: SNOW, d: 'M10 92L30 44L44 52L58 14L74 50L84 56L95 92Z' }, { c: '#cfe0e6', d: 'M58 20L74 54L66 88L52 60Z', z: 0.24, puff: 0.4 }],
  wave: [{ c: BLUE, d: 'M2 50Q8 34 14 50T26 50T38 50T50 50T62 50T74 50T86 50T98 50V98H2Z', puff: 0.35 }],
  train: [{ c: SNOW, d: 'M3 34H62C82 34 97 54 97 66Q97 72 90 72H3Z' }, { c: PLUM, s: 'M7 64H88', w: 6, z: 0.4 }, { c: INK, s: 'M12 47H20M30 47H38M48 47H56', w: 9, z: 0.38 }, { c: INK, d: 'M68 42C78 45 85 52 87 57H70Z', z: 0.36, puff: 0.4 }, { c: INK, s: 'M18 78h.1M36 78h.1M64 78h.1M82 78h.1', w: 11 }],
  pot: [{ c: SUN, s: 'M34 42Q30 24 40 12M46 42Q46 24 54 8M58 42Q62 26 72 16', w: 5 }, { c: CLAY, s: 'M8 52H92', w: 9 }, { c: CLAY, d: 'M18 40H82V78Q82 90 70 90H30Q18 90 18 78Z' }, { c: INK, s: 'M16 42H84', w: 6, z: 0.3 }],
  cake: [{ c: SAND, d: 'M14 44H86L78 88H22Z' }, { c: CLAY, d: 'M8 46C6 28 26 28 30 20C40 8 60 8 70 20C76 28 94 28 92 46C80 56 72 46 62 54C52 60 44 48 34 54C24 58 16 54 8 46Z', z: 0.14 }, { c: '#a5282a', d: disc(50, 14, 8), z: 0.3 }],
  football: [{ c: SNOW, d: disc(50, 50, 42), puff: 1 }, { c: INK, d: 'M50 34L65 45L59 62H41L35 45Z', z: 0.62, puff: 0.3 }, { c: INK, s: 'M50 14V20M82 38L77 40M70 78L67 74M30 78L33 74M18 38L23 40', w: 9, z: 0.28 }],
  shoe: [{ c: CLAY, d: 'M10 26C20 34 32 34 40 22C52 44 66 50 84 54Q95 58 94 70H8Q4 44 10 26Z' }, { c: SNOW, s: 'M10 76H90', w: 13, z: 0.04 }, { c: CREAM, s: 'M44 38L36 46M54 46L46 54M64 51L57 60', w: 5, z: 0.42 }],
  ring: [{ c: SUN, s: disc(50, 50, 32), w: 15 }],

  // Escenas propias
  page: [{ c: SNOW, d: box(16, 8, 68, 84, 7), puff: 0.35 }, { c: CLAY, s: 'M29 24H56', w: 7, z: 0.24 }, { c: SAND, s: 'M29 42H71M29 56H71M29 70H60', w: 5, z: 0.26 }],
  lens: [{ c: INK, s: 'M63 63L88 88', w: 14 }, { c: '#cfe0e6', d: disc(42, 42, 27), puff: 0.3 }, { c: CLAY, s: disc(42, 42, 30), w: 11, z: 0.08 }, { c: SNOW, s: 'M28 38Q31 28 41 27', w: 5, z: 0.3 }],
  picture: [{ puff: 0.35, c: SAND, d: box(4, 14, 92, 72, 6) }, { c: '#cfe0e6', d: box(13, 23, 74, 54, 3), z: 0.46, puff: 0.3 }, { c: SUN, d: disc(69, 37, 8), z: 0.64 }, { c: OLIVE, d: 'M15 75V64L36 42L52 60L62 51L85 70V75Z', z: 0.6, puff: 0.5 }],
  portrait: [{ puff: 0.35, c: SUN, d: box(12, 4, 76, 92, 6) }, { c: CREAM, d: box(21, 13, 58, 74, 3), z: 0.46, puff: 0.3 }, { c: PLUM, d: 'M30 34L34 24L43 32H57L66 24L70 34V54C70 72 30 72 30 54Z', z: 0.62 }, { c: INK, s: 'M42 46v3M58 46v3', w: 6, z: 0.88 }, { c: ROSE, d: disc(50, 57, 3), z: 0.9 }],
  flower: [{ puff: 0.35, c: BLUE, d: box(12, 4, 76, 92, 6) }, { c: SNOW, d: box(21, 13, 58, 74, 3), z: 0.46, puff: 0.3 }, { c: OLIVE, s: 'M50 50V80M50 72L62 63', w: 5, z: 0.64 }, { c: CLAY, s: 'M50 30v.1M61 38v.1M57 51v.1M43 51v.1M39 38v.1', w: 15, z: 0.66 }, { c: SUN, d: disc(50, 42, 6), z: 0.86 }],
  grin: [{ c: SUN, d: disc(50, 50, 42), puff: 0.9 }, { c: INK, s: 'M36 36v8M64 36v8', w: 9, z: 0.52 }, { c: INK, d: 'M26 54H74C72 80 28 80 26 54Z', z: 0.46, puff: 0.4 }, { c: SNOW, d: 'M32 56H68L65 63H35Z', z: 0.62, puff: 0.3 }],
  heart: [{ c: CLAY, d: 'M50 90C20 66 6 52 6 33C6 8 40 6 50 28C60 6 94 8 94 33C94 52 80 66 50 90Z', puff: 0.8 }],
  star: [{ c: SUN, d: 'M50 6L63 35L95 38L71 59L78 91L50 74L22 91L29 59L5 38L37 35Z', puff: 0.9 }],
  fire: [{ c: CLAY, d: 'M52 5C56 24 82 36 82 62C82 82 68 95 50 95C32 95 18 82 18 63C18 48 28 42 30 28C38 32 42 38 42 44C50 34 54 22 52 5Z' }, { c: SUN, d: 'M52 46C56 58 66 62 66 74C66 85 59 91 50 91C41 91 34 84 34 74C34 66 40 64 42 56C46 58 48 60 48 62C51 57 53 52 52 46Z', z: 0.3 }],
  rocket: [{ c: SUN, d: 'M40 76H60L50 98Z', turn: 0.6 }, { c: CLAY, d: 'M32 50L14 72V84L36 74ZM68 50L86 72V84L64 74Z', turn: 0.6 }, { c: SNOW, d: 'M50 3C70 20 72 48 66 78H34C28 48 30 20 50 3Z', z: 0.1, turn: 0.6 }, { c: BLUE, d: disc(50, 42, 9), z: 0.44, turn: 0.6 }],
  gear: [{ c: SAND, s: 'M50 8V92M8 50H92M20 20L80 80M80 20L20 80', w: 17 }, { c: SAND, d: disc(50, 50, 33), z: 0.04 }, { c: '#6b4a34', d: disc(50, 50, 12), z: 0.42, puff: 0.5 }],
  check: [{ c: OLIVE, d: disc(50, 50, 42) }, { c: CREAM, s: 'M30 51L45 66L71 35', w: 12, z: 0.44 }],
};

// En qué se convierte ese tiempo. Duraciones redondeadas, en minutos; gana la mayor que quepa.
const TIMES = [
  [10, 'cocer unos espaguetis', 'pot'],
  [45, 'hornear un bizcocho', 'cake'],
  [90, 'ver un partido de fútbol', 'football'],
  [150, 'ir de Madrid a Barcelona en AVE', 'train'],
  [195, 'ver Titanic entera', 'ship'],
  [260, 'correr un maratón', 'shoe'],
  [390, 'ver Titanic dos veces', 'ship', 2],
  [510, 'volar de Madrid a Nueva York', 'travel'],
  [560, 'ver la trilogía de El señor de los anillos', 'ring'],
  [900, 'volar de Madrid a Tokio', 'travel'],
];

export function compareTime(minutes) {
  const found = TIMES.findLast(([least]) => minutes >= least);
  return found ? { text: found[1], prop: found[2], laps: found[3] ?? 1 } : null;
}

const BOOKS = [[380000, 'el Quijote'], [15000, 'El principito']];

// 1.100.000 palabras → «casi 3 veces el Quijote». Palabras de cada libro, aproximadas.
export function compareWords(words) {
  const [size, title] = BOOKS.find(([n]) => words >= n * 0.9) ?? [];
  if (!size) return null;
  const times = words / size;
  const whole = Math.floor(times);
  if (times < 1) return { text: `casi ${title} entero`, times };
  if (times - whole > 0.75) return { text: `casi ${whole + 1} veces ${title}`, times };
  return { text: whole === 1 ? `más que ${title} entero` : `más de ${whole} veces ${title}`, times };
}
