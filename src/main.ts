// SlopKnit: a procedural ugly sweater, knitted stitch by stitch on a hanger, then made worse.
import './style.css';

// ---------- random ----------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let rng = mulberry32(1);
const rnd = (): number => rng();
const ri = (a: number, b: number): number => a + Math.floor(rnd() * (b - a + 1));
const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!;
const chance = (p: number): boolean => rnd() < p;
function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
const hash2 = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (a: number, m: number): number => ((a % m) + m) % m;

// ---------- colour ----------

const hexToRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const shadeHex = (hex: string, amt: number): string => {
  const f = (c: number): string =>
    Math.max(0, Math.min(255, Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))))
      .toString(16)
      .padStart(2, '0');
  return `#${hexToRgb(hex).map(f).join('')}`;
};
const rgba = (hex: string, a: number): string => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

const PALETTES: { name: string; colors: string[] }[] = [
  { name: 'Classic Yule', colors: ['#b3121f', '#0f5c36', '#f3eee0', '#e8b31a', '#6b3a1e'] },
  { name: 'Evergreen Panic', colors: ['#0f5c36', '#b3121f', '#f3eee0', '#e8b31a', '#7fb3d5'] },
  { name: 'Nordic Navy', colors: ['#1b2a52', '#f3eee0', '#c4202f', '#8fc1e3', '#e8b31a'] },
  { name: "Grandma's Sofa", colors: ['#c9a227', '#6e1423', '#1f6f6b', '#f3eee0', '#3b2416'] },
  { name: 'Rave at the North Pole', colors: ['#ff3fa4', '#7cff3a', '#7b2cff', '#ff8a00', '#00e5ff'] },
  { name: 'Eggnog Fever', colors: ['#5b2a86', '#f7d23e', '#38c172', '#ff6f59', '#f3eee0'] },
  { name: 'Office Party', colors: ['#2b2b2b', '#ff2e2e', '#f3eee0', '#2ecc71', '#ffd23f'] },
  { name: 'Candy Cane Incident', colors: ['#1e7f8c', '#ff8fa3', '#fff1c9', '#e63946', '#3d2c8d'] },
  { name: 'Mustard Gift Shop', colors: ['#d4a017', '#2d5016', '#8b1e3f', '#f6f0dc', '#1d3557'] },
];

// ---------- the sweater's shape, in stitches ----------

const GW = 96;
const GH = 84;
const BX0 = 22;
const BX1 = 74;
const BY0 = 6;
const HEM = 5;
const NECK_R = 11;
const NECK_D = 7;
const SL = { dx: 0.35, dy: 0.937, w: 13, len: 60, cuff: 5 };

const K = { None: 0, Body: 1, Hem: 2, Neck: 3, Sleeve: 4, Cuff: 5, BackNeck: 6 } as const;
type Kind = (typeof K)[keyof typeof K];

interface CellShape {
  kind: Kind;
  t: number;
  n: number;
  side: number;
}

const NONE: CellShape = { kind: K.None, t: 0, n: 0, side: 0 };

function cellShape(x: number, y: number): CellShape {
  const px = x + 0.5;
  const py = y + 0.5;
  if (x >= BX0 && x < BX1 && y >= BY0 && y < GH) {
    const dx = (px - 48) / NECK_R;
    if (Math.abs(dx) < 1) {
      const d = NECK_D * Math.sqrt(1 - dx * dx);
      if (py < BY0 + d) return py > BY0 + 0.6 ? { ...NONE, kind: K.BackNeck } : NONE;
      if (py < BY0 + d + 2.6) return { ...NONE, kind: K.Neck };
    }
    if (y >= GH - HEM) return { ...NONE, kind: K.Hem };
    return { ...NONE, kind: K.Body };
  }
  for (const side of [-1, 1]) {
    const rx = px - (side < 0 ? BX0 : BX1);
    const ry = py - BY0;
    const t = rx * side * SL.dx + ry * SL.dy;
    const n = rx * -side * SL.dy + ry * SL.dx;
    if (t >= 0 && t <= SL.len && n >= 0 && n <= SL.w) {
      return { kind: t > SL.len - SL.cuff ? K.Cuff : K.Sleeve, t, n, side };
    }
  }
  return NONE;
}

const SHAPES: CellShape[][] = [];
for (let y = 0; y < GH; y++) {
  const row: CellShape[] = [];
  for (let x = 0; x < GW; x++) row.push(cellShape(x, y));
  SHAPES.push(row);
}
const shapeAt = (x: number, y: number): CellShape => SHAPES[y]?.[x] ?? NONE;
const isSweater = (x: number, y: number): boolean => {
  const k = shapeAt(x, y).kind;
  return k !== K.None && k !== K.BackNeck;
};
const isRib = (k: Kind): boolean => k === K.Hem || k === K.Cuff || k === K.Neck;

// ---------- pixel art ----------

interface Motif {
  name: string;
  rows: string[];
  mirror: boolean;
}

const MOTIFS: Motif[] = [
  {
    name: 'reindeer',
    mirror: true,
    rows: [
      'X.X.X..........',
      '.XXX...........',
      '..X............',
      '.XEX...........',
      'NXXXX..........',
      '.XXXXXXXXXXX.X.',
      '...XXXXXXXXXXX.',
      '...XXXXXXXXXX..',
      '...XXXXXXXXX...',
      '...X.X....X.X..',
      '...X.X....X.X..',
      '...A.A....A.A..',
    ],
  },
  {
    name: 'tree',
    mirror: false,
    rows: [
      '....A....',
      '...AAA...',
      '....X....',
      '...XXX...',
      '..XAXXX..',
      '...XXX...',
      '..XXXAX..',
      '.XXXXXXX.',
      '..XAXXX..',
      '.XXXXXAX.',
      'XXXXXXXXX',
      '....B....',
    ],
  },
  {
    name: 'snowman',
    mirror: false,
    rows: [
      '..BBBBB..',
      '..BBBBB..',
      '.BBBBBBB.',
      '..XXXXX..',
      '..XEXEX..',
      '..XXNXX..',
      '..XXXXX..',
      '.AAAAAAA.',
      '.XXXXXXXA',
      'XXXXBXXXA',
      'XXXXXXXXX',
      'XXXXBXXXX',
      '.XXXXXXX.',
    ],
  },
  {
    name: 'gingerbread',
    mirror: false,
    rows: [
      '...XXX...',
      '..XXXXX..',
      '..XEXEX..',
      '..XAAAX..',
      '...XXX...',
      'XXXXXXXXX',
      'XXXXBXXXX',
      '...XXX...',
      '...XBX...',
      '..XX.XX..',
      '.XX...XX.',
    ],
  },
  {
    name: 'present',
    mirror: false,
    rows: [
      '..A...A..',
      '...A.A...',
      'AAAAAAAAA',
      'XXXXAXXXX',
      'XXXXAXXXX',
      'AAAAAAAAA',
      'XXXXAXXXX',
      'XXXXAXXXX',
      'XXXXAXXXX',
    ],
  },
  {
    name: 'heart',
    mirror: false,
    rows: ['.XX.XX.', 'XXXXXXX', 'XXXAXXX', '.XXXXX.', '..XXX..', '...X...'],
  },
];

const FONT: Record<string, string[]> = {
  A: ['XXX', 'X.X', 'XXX', 'X.X', 'X.X'],
  B: ['XX.', 'X.X', 'XX.', 'X.X', 'XX.'],
  C: ['XXX', 'X..', 'X..', 'X..', 'XXX'],
  D: ['XX.', 'X.X', 'X.X', 'X.X', 'XX.'],
  E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'],
  F: ['XXX', 'X..', 'XX.', 'X..', 'X..'],
  G: ['XXX', 'X..', 'X.X', 'X.X', 'XXX'],
  H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'],
  I: ['XXX', '.X.', '.X.', '.X.', 'XXX'],
  J: ['..X', '..X', '..X', 'X.X', 'XXX'],
  K: ['X.X', 'X.X', 'XX.', 'X.X', 'X.X'],
  L: ['X..', 'X..', 'X..', 'X..', 'XXX'],
  M: ['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X'],
  N: ['X..X', 'XX.X', 'X.XX', 'X..X', 'X..X'],
  O: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
  P: ['XXX', 'X.X', 'XXX', 'X..', 'X..'],
  Q: ['XXX', 'X.X', 'X.X', 'XXX', '..X'],
  R: ['XX.', 'X.X', 'XX.', 'X.X', 'X.X'],
  S: ['XXX', 'X..', 'XXX', '..X', 'XXX'],
  T: ['XXX', '.X.', '.X.', '.X.', '.X.'],
  U: ['X.X', 'X.X', 'X.X', 'X.X', 'XXX'],
  V: ['X.X', 'X.X', 'X.X', 'X.X', '.X.'],
  W: ['X...X', 'X...X', 'X.X.X', 'XX.XX', 'X...X'],
  X: ['X.X', 'X.X', '.X.', 'X.X', 'X.X'],
  Y: ['X.X', 'X.X', 'XXX', '.X.', '.X.'],
  Z: ['XXX', '..X', '.X.', 'X..', 'XXX'],
  '0': ['.X.', 'X.X', 'X.X', 'X.X', '.X.'],
  '1': ['.X.', 'XX.', '.X.', '.X.', 'XXX'],
  '2': ['XX.', '..X', '.X.', 'X..', 'XXX'],
  '3': ['XX.', '..X', '.X.', '..X', 'XX.'],
  '4': ['X.X', 'X.X', 'XXX', '..X', '..X'],
  '5': ['XXX', 'X..', 'XX.', '..X', 'XX.'],
  '6': ['.XX', 'X..', 'XXX', 'X.X', 'XXX'],
  '7': ['XXX', '..X', '.X.', '.X.', '.X.'],
  '8': ['XXX', 'X.X', 'XXX', 'X.X', 'XXX'],
  '9': ['XXX', 'X.X', 'XXX', '..X', 'XX.'],
  '!': ['X', 'X', 'X', '.', 'X'],
  '?': ['XX.', '..X', '.X.', '...', '.X.'],
  '.': ['.', '.', '.', '.', 'X'],
  ',': ['.', '.', '.', 'X', 'X'],
  "'": ['X', 'X', '.', '.', '.'],
  '"': ['X.X', 'X.X', '...', '...', '...'],
  '-': ['...', '...', 'XXX', '...', '...'],
  ':': ['.', 'X', '.', 'X', '.'],
  ' ': ['..', '..', '..', '..', '..'],
};

function wordPixels(word: string): string[] {
  const rows = ['', '', '', '', ''];
  [...word].forEach((ch, i) => {
    const g = FONT[ch] ?? FONT[' ']!;
    for (let r = 0; r < 5; r++) rows[r] += (i > 0 ? '.' : '') + g[r]!;
  });
  return rows;
}

const textWidth = (t: string): number => wordPixels(t)[0]!.length;
const TEXT_W = BX1 - BX0 - 3;

/** Breaks a sentence into lines that fit across the chest. */
function wrap(text: string): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ').filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next) > TEXT_W) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// "@" is whoever wears it; {a|b} is the verb for "I" and for a name
const CONFESSIONS = [
  '@ {REPLY|REPLIES} ALL. ON PURPOSE.',
  '@ ONCE SAID "YOU TOO" TO A WAITER',
  '@ {MICROWAVE|MICROWAVES} FISH AT THE OFFICE',
  '@ {HAVE|HAS} 4812 UNREAD EMAILS',
  '@ {TALK|TALKS} TO THE ROOMBA',
  '@ CLAPPED WHEN THE PLANE LANDED',
  '@ ATE THE LAST COOKIE AND BLAMED THE DOG',
  '@ FAKED A BAD SIGNAL ON ZOOM',
  '@ RE-GIFTED THIS SWEATER',
  '@ LET AN AI WRITE THE XMAS CARDS',
  '@ ASKED AN AI HOW TO BOIL AN EGG',
  '@ {CRY|CRIES} AT CAR ADS',
  '@ PRETENDED TO KNOW THIS SONG',
  '@ WAVED BACK AT SOMEONE WHO WAVED AT SOMEONE ELSE',
  '@ STILL {USE|USES} INTERNET EXPLORER',
  '@ WATCHED THE NEXT EPISODE WITHOUT YOU',
  '@ ATE CEREAL FOR DINNER. 4 DAYS IN A ROW.',
  '@ SNIFFED THE MILK AND DRANK IT ANYWAY',
  '@ SAID "YOU TOO" TO HAPPY BIRTHDAY',
  '@ NEVER RETURNED YOUR TUPPERWARE',
  '@ {SKIP|SKIPS} LEG DAY. EVERY DAY.',
  '@ FELL ASLEEP ON A CALL WITH THE CAMERA ON',
  '@ {SAY|SAYS} "PER MY LAST EMAIL"',
  '@ {STEAL|STEALS} PENS FROM WORK',
  '@ {DOUBLE-DIP|DOUBLE-DIPS} THE CHIPS',
  '@ TYPED "OMW" FROM BED',
  '@ {LIKE|LIKES} THIS SWEATER. SINCERELY.',
  '@ SET 9 ALARMS AND SLEPT THROUGH ALL OF THEM',
  '@ {LICK|LICKS} THE YOGURT LID',
  '@ {OPEN|OPENS} THE FRIDGE EVERY 10 MINUTES',
  '@ LAUGHED AT A JOKE. DID NOT GET IT.',
  '@ ONCE SENT "LOVE YOU" TO THE BOSS',
  '@ HID IN THE CAR TO AVOID A NEIGHBOUR',
  '@ {GOOGLE|GOOGLES} HOW TO SPELL "NECESSARY"',
  '@ {SAY|SAYS} "LET\'S CIRCLE BACK" FOR FUN',
  '@ {SMELL|SMELLS} SOCKS TO SEE IF THEY ARE CLEAN',
];

/** Turns a typed name into something the stitch font can knit. */
function cleanName(raw: string): string {
  let name = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[łŁ]/g, 'L')
    .toUpperCase()
    .replace(/[^A-Z0-9 '\-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);
  // a name has to fit on one line of the chest
  while (name && textWidth(name) > TEXT_W) name = name.slice(0, -1).trim();
  return name;
}

function confess(template: string, name: string): string {
  return template
    .replace('@', name || 'I')
    .replace(/\{([^|}]*)\|([^}]*)\}/g, (_m, mine: string, theirs: string) => (name ? theirs : mine));
}

// ---------- patterns ----------

const EYE = -2;
const NOSE = -3;
const SHADOW = -4;
type Role = number; // index into the sweater's colours; 0 is the base

interface Band {
  h: number;
  y0: number;
  name: string;
  at: (x: number, ly: number) => Role;
}

interface Roles {
  fg: Role;
  a: Role;
  b: Role;
}

function roles(nColors: number): Roles {
  const o = shuffle(Array.from({ length: nColors - 1 }, (_, i) => i + 1));
  return { fg: o[0]!, a: o[1 % o.length]!, b: o[2 % o.length]! };
}

function borderBand(n: number): Omit<Band, 'y0'> {
  const r = roles(n);
  const kind = pick(['teeth', 'checker', 'dots', 'stripes', 'candy', 'waves']);
  switch (kind) {
    case 'teeth': {
      const k = pick([3, 4]);
      return { h: k + 1, name: 'teeth', at: (x, ly) => (ly >= k - Math.abs(mod(x, 2 * k) - k) ? r.fg : r.a) };
    }
    case 'checker':
      return { h: 4, name: 'checker', at: (x, ly) => (((x >> 1) + (ly >> 1)) % 2 ? r.fg : 0) };
    case 'dots':
      return { h: 5, name: 'dots', at: (x, ly) => (ly === 0 || ly === 4 ? r.fg : ly === 2 && x % 3 === 0 ? r.a : 0) };
    case 'stripes': {
      const seq = [r.fg, r.a, r.fg, 0, r.b].slice(0, ri(3, 5));
      return { h: seq.length, name: 'stripes', at: (_x, ly) => seq[ly] ?? 0 };
    }
    case 'candy':
      return { h: 4, name: 'candy', at: (x, ly) => (mod(x + ly, 4) < 2 ? r.fg : r.a) };
    default:
      return {
        h: 4,
        name: 'waves',
        at: (x, ly) => (Math.round(1.5 + 1.5 * Math.sin(x * 0.8)) === ly ? r.fg : ly === 3 ? r.a : 0),
      };
  }
}

const LINE_H = 7;

function confessionBand(lines: string[], ink: Role): Omit<Band, 'y0'> {
  const px = lines.map(wordPixels);
  const x0 = px.map((p) => Math.round(48 - p[0]!.length / 2));
  const lit = (x: number, ly: number): boolean => {
    if (ly < 2) return false;
    const i = Math.floor((ly - 2) / LINE_H);
    return px[i]?.[(ly - 2) % LINE_H]?.[x - (x0[i] ?? 0)] === 'X';
  };
  return {
    h: lines.length * LINE_H + 2,
    name: 'confession',
    // letters with a one-stitch drop shadow down and to the right, so they read from across the room
    at: (x, ly) => (lit(x, ly) ? ink : lit(x - 1, ly - 1) || lit(x, ly - 1) ? SHADOW : 0),
  };
}

function featureBand(n: number): Omit<Band, 'y0'> {
  const r = roles(n);
  if (chance(0.2)) {
    return {
      h: 9,
      name: 'diamonds',
      at: (x, ly) => {
        const d = Math.abs(mod(x - BX0, 10) - 5) + Math.abs(ly - 4);
        return d <= 1 ? r.a : d <= 4 && d !== 3 ? r.fg : 0;
      },
    };
  }
  const m1 = pick(MOTIFS);
  const m2 = chance(0.4) ? pick(MOTIFS) : m1;
  const mw = Math.max(m1.rows[0]!.length, m2.rows[0]!.length);
  const mh = Math.max(m1.rows.length, m2.rows.length);
  const count = Math.max(1, Math.floor((BX1 - BX0 - 2) / (mw + 3)));
  const cellW = (BX1 - BX0) / count;
  return {
    h: mh + 2,
    name: `motif:${m1.name}/${m2.name}`,
    at: (x, ly) => {
      const i = Math.floor((x - BX0) / cellW);
      const m = i % 2 ? m2 : m1;
      const w = m.rows[0]!.length;
      let lx = x - Math.round(BX0 + (i + 0.5) * cellW - w / 2);
      if (m.mirror && i % 2) lx = w - 1 - lx;
      const c = m.rows[ly - 1 - (mh - m.rows.length)]?.[lx];
      if (c === 'X') return r.fg;
      if (c === 'A') return r.a;
      if (c === 'B') return r.b;
      if (c === 'E') return EYE;
      if (c === 'N') return NOSE;
      return 0;
    },
  };
}

// ---------- one sweater ----------

type Sticker =
  | { type: 'pompom'; x: number; y: number; r: number; color: string; born: number }
  | { type: 'bell'; x: number; y: number; r: number; phase: number; born: number }
  | { type: 'googly'; x: number; y: number; r: number; px: number; py: number; born: number }
  | { type: 'sequin'; x: number; y: number; r: number; hue: number; born: number }
  | { type: 'bow'; x: number; y: number; r: number; color: string; born: number };

interface Lights {
  x0: number;
  x1: number;
  y: number;
  sag: number;
  mode: 'chase' | 'twinkle' | 'flash';
  colors: string[];
}

interface Sweater {
  seed: number;
  name: string;
  confession: string;
  textTop: number;
  textBottom: number;
  palette: { name: string; colors: string[] };
  colors: string[];
  cells: (string | null)[][];
  bands: Band[];
  lights: Lights[];
  tinsel: string | null;
  stickers: Sticker[];
  features: string[];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function knit(seed: number, name: string): Sweater {
  rng = mulberry32(seed);
  const palette = pick(PALETTES);
  const colors = [...palette.colors];
  const base = chance(0.75) ? colors[0]! : pick(colors);
  colors.splice(colors.indexOf(base), 1);
  colors.unshift(base);
  const n = colors.length;
  const col = (role: Role): string => colors[role] ?? base;

  // the confession goes across the chest in whichever colour stands out most from the base
  const confession = confess(pick(CONFESSIONS), name);
  let ink: Role = 1;
  for (let i = 2; i < n; i++)
    if (Math.abs(luminance(col(i)) - luminance(base)) > Math.abs(luminance(col(ink)) - luminance(base))) ink = i;
  const conf = confessionBand(wrap(confession), ink);
  const inkIsLight = luminance(col(ink)) > luminance(base);
  const shadow = inkIsLight ? shadeHex(base, -0.6) : shadeHex(base, 0.5);

  // from the hem upwards: border, (motifs, border,) confession, border; what is left at the top is the yoke
  const TOP = BY0 + 10;
  const bands: Band[] = [];
  let cursor = GH - HEM;
  const put = (b: Omit<Band, 'y0'>): void => {
    cursor -= b.h;
    bands.push({ ...b, y0: cursor });
  };
  const above = borderBand(n);
  put(borderBand(n));
  const motif = featureBand(n);
  const spacer = borderBand(n);
  if (cursor - motif.h - spacer.h - conf.h - above.h - 4 >= TOP) {
    put(motif);
    put(spacer);
  }
  put(conf);
  const textTop = cursor;
  const textBottom = cursor + conf.h;
  if (cursor - above.h >= TOP) put(above);
  const yokeBottom = cursor;
  const yokeRole = ri(1, n - 1);
  const yokeStyle = pick(['flakes', 'flakes', 'solid', 'speckle']);
  const centre = (x: number, y: number): boolean => y % 6 === 3 && mod(x, 8) === (y % 12 < 6 ? 0 : 4);

  const sleeveStyle = pick(['stripes', 'stripes', 'zigzag', 'checker', 'mismatch']);
  const sr = roles(n);
  const sleeveAt = (t: number, nn: number, side: number): Role => {
    const style = sleeveStyle === 'mismatch' ? (side < 0 ? 'stripes' : 'checker') : sleeveStyle;
    if (style === 'stripes') return [sr.fg, 0, sr.a, 0][Math.floor(t / 3) % 4]!;
    if (style === 'zigzag') return Math.abs((Math.floor(t) % 6) - 3) === Math.floor(nn) % 4 ? sr.fg : 0;
    return (Math.floor(t / 2) + Math.floor(nn / 2)) % 2 ? sr.fg : sr.a;
  };
  const rib = chance(0.6) ? ri(1, n - 1) : 0;

  const eyes: { x: number; y: number }[] = [];
  const noses: { x: number; y: number }[] = [];
  const cells: (string | null)[][] = [];
  for (let y = 0; y < GH; y++) {
    const row: (string | null)[] = [];
    for (let x = 0; x < GW; x++) {
      const s = shapeAt(x, y);
      let role: Role = 0;
      if (s.kind === K.None) {
        row.push(null);
        continue;
      }
      if (s.kind === K.BackNeck) {
        row.push(shadeHex(base, -0.5));
        continue;
      }
      if (isRib(s.kind)) role = rib;
      else if (s.kind === K.Sleeve) role = sleeveAt(s.t, s.n, s.side);
      else {
        const band = bands.find((b) => y >= b.y0 && y < b.y0 + b.h);
        if (band) role = band.at(x, y - band.y0);
        else if (yokeStyle === 'flakes')
          role = centre(x, y) || centre(x - 1, y) || centre(x + 1, y) || centre(x, y - 1) || centre(x, y + 1) ? yokeRole : 0;
        else if (yokeStyle === 'speckle') role = hash2(x, y + seed) < 0.12 ? yokeRole : 0;
        else role = y > yokeBottom - 3 ? yokeRole : 0;
      }
      if (role === EYE) {
        eyes.push({ x: x + 0.5, y: y + 0.5 });
        role = 0;
      } else if (role === SHADOW) {
        row.push(shadow);
        continue;
      } else if (role === NOSE) {
        noses.push({ x: x + 0.5, y: y + 0.5 });
        role = 1;
      }
      row.push(col(role));
    }
    cells.push(row);
  }

  // embellishments
  const features: string[] = [];
  const lights: Lights[] = [];
  const stickers: Sticker[] = [];
  const bulbColors = shuffle(['#ff3b3b', '#ffd23f', '#3bff7a', '#3bc8ff', '#ff5ce1', '#ff9a3b']).slice(0, ri(3, 5));
  // lights hang in the yoke, or along the hem when the yoke is too small, never across the words
  if (chance(0.7)) {
    const room = yokeBottom - (BY0 + NECK_D + 3);
    const inYoke = room >= 4;
    lights.push({
      x0: BX0 + 1,
      x1: BX1 - 1,
      y: inYoke ? BY0 + NECK_D + 2 : textBottom,
      sag: inYoke ? Math.min(8, room - 1) : Math.max(2, Math.min(6, GH - HEM - textBottom - 2)),
      mode: pick(['chase', 'twinkle', 'flash'] as const),
      colors: bulbColors,
    });
    features.push('lights');
  }
  if (eyes.length && chance(0.8)) {
    for (const e of eyes) stickers.push({ type: 'googly', x: e.x, y: e.y, r: 1.05, px: 0, py: 0, born: -9 });
    features.push('googly');
  } else {
    for (const e of eyes) {
      const row = cells[Math.floor(e.y)];
      if (row) row[Math.floor(e.x)] = '#151515';
    }
  }
  if (noses.length && chance(0.8)) {
    for (const p of noses) stickers.push({ type: 'pompom', x: p.x, y: p.y, r: 1.3, color: '#e0242f', born: -9 });
    features.push('noses');
  }
  if (chance(0.45)) {
    for (let x = 39; x <= 57.1; x += 4.5) {
      const dx = (x - 48) / NECK_R;
      stickers.push({ type: 'bell', x, y: BY0 + NECK_D * Math.sqrt(1 - dx * dx) + 3.2, r: 1.2, phase: rnd() * 6, born: -9 });
    }
    features.push('bells');
  }
  if (chance(0.4)) {
    for (let i = 0; i < 26; i++) {
      const x = BX0 + 1 + rnd() * (BX1 - BX0 - 2);
      const y = BY0 + 12 + rnd() * (GH - BY0 - 20);
      if (y > textTop && y < textBottom) continue;
      stickers.push({ type: 'sequin', x, y, r: 0.5, hue: rnd() * 360, born: -9 });
    }
    features.push('sequins');
  }
  if (!noses.length && yokeBottom - BY0 - NECK_D >= 9 && chance(0.35)) {
    stickers.push({ type: 'pompom', x: 48, y: (BY0 + NECK_D + yokeBottom) / 2 + 2, r: 3.2, color: pick(colors.slice(1)), born: -9 });
    features.push('big pompom');
  }
  const tinsel = chance(0.5) ? pick(['#e8c547', '#d9dde3', '#ff5ce1', '#57e0ff']) : null;
  if (tinsel) features.push('tinsel');

  return { seed, name, confession, textTop, textBottom, palette, colors, cells, bands, lights, tinsel, stickers, features };
}

// ---------- slop copy ----------

const ADJ = ['Jolly', 'Festive', 'Unhinged', 'Cozy', 'Itchy', 'Aggressively Merry', 'Mandatory', 'Radiant', 'Questionable', 'Thermal', 'Emotional', 'Seasonal', 'Load-Bearing', 'Legally Distinct'];
const NOUN = ['Confession', 'Confession', 'Admission', 'Pullover', 'Situation', 'Knitwear Event', 'Jumper', 'Holiday Incident', 'Yule Garment', 'Family Photo Hazard', 'Cardigan Adjacent', 'Textile Experience', 'Wearable Apology'];
const LINES = [
  'Hand-knitted by an algorithm that has never once felt cold.',
  'Each stitch lovingly hallucinated.',
  'Delve into a rich tapestry of festive coziness.',
  'Pairs well with eggnog and passive-aggressive relatives.',
  'Certified to generate static at three metres.',
  'It is not just a sweater. It is a journey.',
  'Crafted with passion, synergy and roughly 40,000 GPU-hours.',
  'Visible from low Earth orbit.',
  'Your aunt will ask where you got it. Lie.',
  'Elevate your holiday narrative with bold, empowering acrylic.',
  'In today’s fast-paced world, warmth matters.',
  'The reindeer are fine. Do not ask about the reindeer.',
  'Our model read the group chat so you do not have to.',
  'Say the quiet part in bold, festive acrylic.',
  'Some secrets are best kept. This is not one of them.',
  'Trained on 40 years of office parties.',
  'Guaranteed to start a conversation you cannot end.',
  'Knitted from 100% verified gossip.',
];
const FABRIC = [
  '62% acrylic, 30% polyester, 8% unexplained glitter',
  '100% acrylic, 0% regret',
  '80% synthetic, 20% vibes',
  'wool-ish (the sheep has not been informed)',
  '97% polyester, 3% something that hums',
];
const CARE = [
  'Do not wash. Do not iron. Do not make eye contact.',
  'Tumble dry at your own risk.',
  'Hand wash in the tears of your enemies.',
  'Keep away from open flames and good taste.',
];
const VERDICTS: [number, string][] = [
  [92, 'Certified hideous'],
  [86, 'Do not wear to the work party'],
  [80, 'Grounds for disinheritance'],
  [65, 'Office party champion'],
  [45, 'Mildly upsetting'],
  [0, 'Suspiciously tasteful'],
];

const $ = (sel: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) throw new Error(`Missing ${sel}`);
  return el;
};

function slop(s: Sweater): void {
  rng = mulberry32(s.seed ^ 0x9e3779b9);
  const name = `The ${pick(ADJ)} ${pick(NOUN)}`;
  const blurb = shuffle([...LINES]).slice(0, 3).join(' ');
  const motifs = s.bands.filter((b) => b.name.startsWith('motif') || b.name === 'confession').length;
  const chaos = s.palette.name.startsWith('Rave') ? 18 : 0;
  const score = Math.min(100, Math.round(26 + motifs * 7 + chaos + s.features.length * 9 + rnd() * 10));
  const clamp = (v: number): number => Math.max(3, Math.min(100, v));
  const meters: [string, number][] = [
    ['Tackiness', clamp(score + ri(-8, 6))],
    ['Itchiness', ri(40, 99)],
    ['Shame', ri(70, 100)],
    ['HR involvement risk', ri(35, 99)],
    ['Grandma approval', ri(5, 60)],
    ['Photo-ruining power', clamp(score + ri(-4, 10))],
  ];
  const price = pick([
    `$${ri(49, 399)}.99`,
    `${ri(2, 9)} candy canes + your dignity`,
    `€${ri(12, 90)},${ri(10, 99)} (vibes not included)`,
    `${ri(120, 990)} zł or best offer`,
    'Free with any regret',
  ]);
  const verdict = (VERDICTS.find(([min]) => score >= min) ?? VERDICTS[4]!)[1];

  $('#name').textContent = name;
  $('#blurb').textContent = blurb;
  $('#fabric').textContent = `Fabric: ${pick(FABRIC)}. Colourway: ${s.palette.name}.`;
  $('#care').textContent = `Care: ${pick(CARE)}`;
  $('#price').textContent = price;
  $('#verdict').textContent = `${verdict} · ${score}/100`;
  const ul = $('#meters');
  ul.innerHTML = '';
  for (const [label, v] of meters) {
    const li = document.createElement('li');
    li.innerHTML = `<span>${label}</span><b>${v}</b><div class="bar"><span></span></div>`;
    ul.appendChild(li);
    const bar = li.querySelector<HTMLElement>('.bar span')!;
    bar.style.width = instant ? `${v}%` : '0%';
    if (!instant) setTimeout(() => (bar.style.width = `${v}%`), 60);
  }
  $('#said').textContent = `“${s.confession}”`;
  document.title = `${name} · SlopKnit`;
}

// ---------- page ----------

const app = $('#app');
app.innerHTML = `
  <div class="stage"><canvas aria-label="An ugly sweater on a hanger with an embarrassing confession knitted on it. Click it to add decorations."></canvas></div>
  <div class="tag-wrap">
    <aside class="tag">
      <p class="brand">SlopKnit™ · Confession Collection</p>
      <h1 id="name"></h1>
      <p class="said" id="said"></p>
      <p class="blurb" id="blurb"></p>
      <ul class="meters" id="meters"></ul>
      <p class="verdict" id="verdict"></p>
      <p class="fine" id="fabric"></p>
      <p class="fine" id="care"></p>
      <p class="price" id="price"></p>
      <label class="who">Knit it for
        <input id="who" type="text" maxlength="24" placeholder="me" autocomplete="off" spellcheck="false" />
      </label>
      <div class="actions">
        <button id="again" type="button">Knit another</button>
        <button id="save" class="alt" type="button">Save picture</button>
      </div>
      <p class="hint">Type a coworker's name to knit their secret. Click the sweater to add more festive damage. Space knits a new confession.</p>
    </aside>
  </div>`;

const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
let dpr = 1;
let W = 0;
let H = 0;
let S = 10; // one stitch, in device pixels
let hookX = 0;
let hookY = 0;
const HOOK_GX = 48;
const HOOK_GY = -6;

let sw: Sweater | null = null;
let knitted = document.createElement('canvas');
let knitRow = 0; // rows knitted so far, counted from the hem
let knitStart = 0;
const KNIT_MS = 1700;
const spriteCache = new Map<string, HTMLCanvasElement>();
const pompomCache = new Map<string, HTMLCanvasElement>();
let mouse = { x: 48, y: 30 };
// no knitting animation for reduced motion, or with &instant in the address (used for preview.png)
const instant =
  matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.hash.slice(1)).has('instant');
let swayKick = 0;

function stitchSprite(hex: string): HTMLCanvasElement {
  const key = `${hex}|${S}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = Math.ceil(S);
  c.height = Math.ceil(S * 1.3);
  const g = c.getContext('2d')!;
  for (const side of [-1, 1]) {
    g.save();
    g.translate(S * (0.5 + side * 0.21), S * 0.62);
    g.rotate(side * 0.5);
    const grad = g.createLinearGradient(-S * 0.22, 0, S * 0.22, 0);
    grad.addColorStop(0, shadeHex(hex, -0.38));
    grad.addColorStop(0.45, shadeHex(hex, 0.16));
    grad.addColorStop(1, shadeHex(hex, -0.28));
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(0, 0, S * 0.23, S * 0.53, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.28)';
    g.lineWidth = Math.max(0.6, S * 0.045);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.14)';
    g.lineWidth = Math.max(0.5, S * 0.03);
    for (let k = -1; k <= 1; k++) {
      g.beginPath();
      g.moveTo(k * S * 0.07, -S * 0.4);
      g.lineTo(k * S * 0.07 + S * 0.03, S * 0.4);
      g.stroke();
    }
    g.restore();
  }
  spriteCache.set(key, c);
  return c;
}

function stitchColor(s: Sweater, x: number, y: number): string | null {
  const c = s.cells[y]?.[x];
  const k = shapeAt(x, y).kind;
  if (!c || k === K.BackNeck) return null;
  const v = hash2(x * 3 + 1, y * 7 + 2);
  let col = v < 0.33 ? shadeHex(c, -0.06) : v > 0.67 ? shadeHex(c, 0.05) : c;
  if (isRib(k) && x % 2) col = shadeHex(col, -0.2);
  return col;
}

function drawRow(s: Sweater, y: number): void {
  const g = knitted.getContext('2d')!;
  for (let x = 0; x < GW; x++) {
    const col = stitchColor(s, x, y);
    if (!col) continue;
    g.fillStyle = shadeHex(col, -0.55);
    g.fillRect(x * S, y * S, S + 0.5, S + 0.5);
  }
  for (let x = 0; x < GW; x++) {
    const col = stitchColor(s, x, y);
    if (col) g.drawImage(stitchSprite(col), x * S, y * S - S * 0.15);
  }
}

function resetKnitCanvas(): void {
  knitted = document.createElement('canvas');
  knitted.width = Math.ceil(GW * S);
  knitted.height = Math.ceil(GH * S + S);
}

function layout(): void {
  const rect = canvas.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = Math.max(1, Math.round(rect.width * dpr));
  H = Math.max(1, Math.round(rect.height * dpr));
  canvas.width = W;
  canvas.height = H;
  const rowsNeeded = GH - HOOK_GY + 6;
  S = Math.max(2, Math.min((W * 0.96) / GW, (H * 0.95) / rowsNeeded));
  hookX = W / 2;
  hookY = (H - rowsNeeded * S) / 2;
  spriteCache.clear();
  pompomCache.clear();
  if (sw) {
    resetKnitCanvas();
    for (let i = 0; i < knitRow; i++) drawRow(sw, GH - 1 - i);
  }
}

let wearer = '';

function newSweater(seed: number): void {
  sw = knit(seed, wearer);
  slop(sw);
  resetKnitCanvas();
  knitRow = 0;
  knitStart = performance.now() - (instant ? KNIT_MS * 2 : 0);
  history.replaceState(null, '', `#sweater=${seed}${wearer ? `&for=${encodeURIComponent(wearer)}` : ''}`);
  swayKick = 1;
}

// ---------- the extras ----------

function pompomSprite(color: string, r: number): HTMLCanvasElement {
  const px = Math.max(4, Math.ceil(r * 2.4 * S));
  const key = `${color}|${px}`;
  const hit = pompomCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d')!;
  const R = px / 2.4;
  const cx = px / 2;
  const grad = g.createRadialGradient(cx - R * 0.3, cx - R * 0.3, R * 0.1, cx, cx, R);
  grad.addColorStop(0, shadeHex(color, 0.35));
  grad.addColorStop(1, shadeHex(color, -0.35));
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cx, R * 0.9, 0, Math.PI * 2);
  g.fill();
  const local = mulberry32(px * 31 + parseInt(color.slice(1), 16));
  g.globalAlpha = 0.55;
  g.lineWidth = Math.max(0.6, R * 0.05);
  for (let i = 0; i < 260; i++) {
    const a = local() * Math.PI * 2;
    const r0 = local() * R * 0.6;
    const r1 = R * (0.85 + local() * 0.3);
    g.strokeStyle = local() > 0.6 ? shadeHex(color, a > 3 && a < 6 ? 0.45 : 0.2) : shadeHex(color, -0.3);
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a + 0.15) * r1, cx + Math.sin(a + 0.15) * r1);
    g.stroke();
  }
  pompomCache.set(key, c);
  return c;
}

function popScale(born: number, now: number): number {
  if (born < 0) return 1;
  const t = Math.max(0, Math.min(1, (now - born) / 380));
  const u = t - 1;
  return Math.max(0.001, 1 + 2.7 * u * u * u + 1.7 * u * u);
}

function drawLights(L: Lights, now: number): void {
  const yAt = (x: number): number => {
    const u = ((x - L.x0) / (L.x1 - L.x0)) * 2 - 1;
    return L.y + L.sag * (1 - u * u);
  };
  ctx.strokeStyle = '#123b22';
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const x = L.x0 + ((L.x1 - L.x0) * i) / 40;
    if (i) ctx.lineTo(x, yAt(x));
    else ctx.moveTo(x, yAt(x));
  }
  ctx.stroke();
  const count = Math.floor((L.x1 - L.x0) / 3.4);
  const t = now / 1000;
  for (let i = 0; i <= count; i++) {
    const x = L.x0 + ((L.x1 - L.x0) * i) / count;
    const u = ((x - L.x0) / (L.x1 - L.x0)) * 2 - 1;
    const slope = (-2 * u * L.sag) / ((L.x1 - L.x0) / 2);
    const c = L.colors[i % L.colors.length]!;
    let on: boolean;
    if (L.mode === 'chase') on = mod(Math.floor(t * 6 - i), 3) !== 0;
    else if (L.mode === 'twinkle') on = hash2(i, Math.floor(t * 4 + i * 0.37)) > 0.35;
    else on = Math.floor(t * 2) % 2 === 0 || i % 2 === 0;
    ctx.save();
    ctx.translate(x, yAt(x));
    ctx.rotate(Math.atan(slope) * 0.6 + (i % 2 ? 0.25 : -0.25));
    if (on) {
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 1.3, 0, 0, 1.3, 3.2);
      glow.addColorStop(0, rgba(c, 0.7));
      glow.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(-3.2, -1.9, 6.4, 6.4);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = '#1a4a2c';
    ctx.fillRect(-0.42, -0.2, 0.84, 0.75);
    ctx.fillStyle = on ? shadeHex(c, 0.35) : shadeHex(c, -0.45);
    ctx.beginPath();
    ctx.ellipse(0, 1.35, 0.62, 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-0.2, 1.0, 0.14, 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawTinsel(color: string, now: number): void {
  const t = now / 1000;
  ctx.lineWidth = 0.2;
  for (let x = BX0 + 0.2; x < BX1; x += 0.32) {
    const id = Math.round(x * 10);
    const len = 2.4 + hash2(id, 7) * 2.2;
    const a = Math.sin(t * 2.2 + x * 0.7) * 0.18 + Math.sin(t * 5 + x * 3) * 0.05;
    const glint = (Math.sin(t * 3 + x * 2.1) + 1) / 2;
    ctx.strokeStyle = glint > 0.9 ? '#ffffff' : hash2(id, 3) > 0.5 ? shadeHex(color, 0.25) : shadeHex(color, -0.3);
    ctx.beginPath();
    ctx.moveTo(x, GH - 0.3);
    ctx.quadraticCurveTo(x + Math.sin(a) * len * 0.5, GH + len * 0.5, x + Math.sin(a) * len, GH - 0.3 + Math.cos(a) * len);
    ctx.stroke();
  }
}

function drawSticker(s: Sticker, now: number): void {
  if (s.born > now) return;
  const t = now / 1000;
  ctx.save();
  ctx.translate(s.x, s.y);
  const k = popScale(s.born, now);
  ctx.scale(k, k);
  switch (s.type) {
    case 'pompom':
      ctx.drawImage(pompomSprite(s.color, s.r), -s.r * 1.2, -s.r * 1.2, s.r * 2.4, s.r * 2.4);
      break;
    case 'bell': {
      ctx.rotate(Math.sin(t * 3 + s.phase) * 0.35);
      ctx.strokeStyle = '#7a5a12';
      ctx.lineWidth = 0.18;
      ctx.beginPath();
      ctx.arc(0, -s.r * 0.1, s.r * 0.3, Math.PI, 0);
      ctx.stroke();
      const g = ctx.createRadialGradient(-s.r * 0.35, s.r * 0.3, s.r * 0.1, 0, s.r * 0.7, s.r * 1.1);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(0.5, '#e8b31a');
      g.addColorStop(1, '#7a5a12');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, s.r * 0.75, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a3508';
      ctx.lineWidth = 0.2;
      ctx.beginPath();
      ctx.moveTo(-s.r * 0.5, s.r * 1.05);
      ctx.lineTo(s.r * 0.5, s.r * 1.05);
      ctx.stroke();
      ctx.fillStyle = '#2b1d08';
      ctx.beginPath();
      ctx.arc(0, s.r * 1.25, s.r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'googly': {
      ctx.fillStyle = '#fbfbf5';
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 0.14;
      ctx.beginPath();
      ctx.arc(0, 0, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const dx = mouse.x - s.x;
      const dy = mouse.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = s.r * 0.45;
      s.px += ((dx / d) * reach - s.px) * 0.18 + (Math.random() - 0.5) * 0.3 * swayKick;
      s.py += ((dy / d) * reach - s.py) * 0.18 + (Math.random() - 0.5) * 0.3 * swayKick;
      const len = Math.hypot(s.px, s.py);
      if (len > reach) {
        s.px *= reach / len;
        s.py *= reach / len;
      }
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(s.px, s.py, s.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(-s.r * 0.35, -s.r * 0.4, s.r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sequin': {
      ctx.fillStyle = `hsl(${(s.hue + t * 60) % 360} 90% 65%)`;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * s.r, Math.sin(a) * s.r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, s.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      const sp = Math.sin(t * 2.5 + s.hue);
      if (sp > 0.9) {
        const L = (sp - 0.9) * 25;
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 0.12;
        ctx.beginPath();
        ctx.moveTo(-L, 0);
        ctx.lineTo(L, 0);
        ctx.moveTo(0, -L);
        ctx.lineTo(0, L);
        ctx.stroke();
      }
      break;
    }
    case 'bow': {
      ctx.fillStyle = s.color;
      ctx.strokeStyle = shadeHex(s.color, -0.45);
      ctx.lineWidth = 0.15;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * s.r * 1.6, -s.r * 0.9);
        ctx.lineTo(side * s.r * 1.6, s.r * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(side * s.r * 0.2, s.r * 0.2);
        ctx.lineTo(side * s.r * 0.9, s.r * 1.8);
        ctx.lineTo(side * s.r * 0.4, s.r * 1.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, s.r * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = shadeHex(s.color, 0.2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawHanger(): void {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#b9b9c0';
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(48, 3);
  ctx.lineTo(48, -1.5);
  ctx.bezierCurveTo(48, -5, 52, -5, 52, -2.2);
  ctx.stroke();
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(17, 9.5);
  ctx.quadraticCurveTo(30, 4.5, 48, 3.2);
  ctx.quadraticCurveTo(66, 4.5, 79, 9.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.35)';
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.moveTo(19, 8.6);
  ctx.quadraticCurveTo(30, 4, 48, 2.7);
  ctx.quadraticCurveTo(66, 4, 77, 8.6);
  ctx.stroke();
}

// ---------- background ----------

const flakes = Array.from({ length: 90 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: 0.5 + Math.random() * 1.8,
  v: 0.02 + Math.random() * 0.05,
  w: Math.random() * 6,
}));

function drawBackground(now: number, dt: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b3326');
  g.addColorStop(1, '#0c1611');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  const stripe = 26 * dpr;
  for (let x = 0; x < W; x += stripe * 2) ctx.fillRect(x, 0, stripe, H);
  const spot = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, Math.max(W, H) * 0.6);
  spot.addColorStop(0, 'rgba(255,214,140,0.22)');
  spot.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (const f of flakes) {
    f.y += f.v * dt;
    if (f.y > 1.02) {
      f.y = -0.02;
      f.x = Math.random();
    }
    ctx.beginPath();
    ctx.arc((f.x + Math.sin(now / 1500 + f.w) * 0.01) * W, f.y * H, f.r * dpr, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------- loop ----------

let last = performance.now();
let angle = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  const s = sw;
  if (!s) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (knitRow < GH) {
    const target = Math.min(GH, Math.floor(((now - knitStart) / KNIT_MS) * GH));
    while (knitRow < target) {
      drawRow(s, GH - 1 - knitRow);
      knitRow++;
    }
  }
  swayKick *= 0.985;
  angle = Math.sin(now / 1400) * 0.012 + Math.sin(now / 260) * 0.05 * swayKick;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawBackground(now, dt);

  ctx.translate(hookX, hookY);
  ctx.rotate(angle);
  ctx.translate(-HOOK_GX * S, -HOOK_GY * S);

  // the inside back of the neck shows through the neck hole, behind the hanger
  for (let y = Math.max(0, GH - knitRow); y < GH; y++) {
    for (let x = 36; x < 60; x++) {
      if (shapeAt(x, y).kind !== K.BackNeck) continue;
      ctx.fillStyle = s.cells[y]?.[x] ?? '#000';
      ctx.fillRect(x * S, y * S, S + 0.5, S + 0.5);
    }
  }

  ctx.save();
  ctx.scale(S, S);
  drawHanger();
  ctx.restore();

  ctx.drawImage(knitted, 0, 0);

  ctx.save();
  ctx.scale(S, S);
  if (knitRow >= GH) {
    if (s.tinsel) drawTinsel(s.tinsel, now);
    for (const L of s.lights) drawLights(L, now);
    for (const st of s.stickers) drawSticker(st, now);
  } else {
    // two needles, knitting the current row
    const y = GH - knitRow + 0.4;
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = '#d9d9df';
    ctx.beginPath();
    ctx.moveTo(-2, y - 1.5);
    ctx.lineTo(60, y + 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#c9a227';
    ctx.beginPath();
    ctx.moveTo(36, y + 1.5);
    ctx.lineTo(98, y - 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- input ----------

function toGrid(clientX: number, clientY: number): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const px = (clientX - rect.left) * dpr - hookX;
  const py = (clientY - rect.top) * dpr - hookY;
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);
  return { x: (px * c - py * s) / S + HOOK_GX, y: (px * s + py * c) / S + HOOK_GY };
}

let audio: AudioContext | null = null;
function jingle(): void {
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime;
    for (let i = 0; i < 3; i++) {
      const f = 1400 + Math.random() * 900;
      const start = t0 + i * 0.05;
      for (const [mul, vol] of [
        [1, 0.12],
        [2.76, 0.05],
        [5.4, 0.025],
      ] as const) {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.frequency.value = f * mul;
        g.gain.setValueAtTime(0, start);
        g.gain.linearRampToValueAtTime(vol, start + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
        o.connect(g).connect(audio.destination);
        o.start(start);
        o.stop(start + 0.65);
      }
    }
  } catch {
    // no sound, no problem
  }
}

canvas.addEventListener('pointermove', (e) => {
  mouse = toGrid(e.clientX, e.clientY);
});

canvas.addEventListener('pointerdown', (e) => {
  const s = sw;
  if (!s || knitRow < GH) return;
  const p = toGrid(e.clientX, e.clientY);
  if (!isSweater(Math.floor(p.x), Math.floor(p.y))) return;
  mouse = p;
  const now = performance.now();
  const R = Math.random;
  const kinds = ['pompom', 'bell', 'googly', 'googly', 'sequins', 'bow'] as const;
  const kind = kinds[Math.floor(R() * kinds.length)]!;
  const pool = [...s.colors.slice(1), '#e0242f', '#f3eee0', '#e8b31a'];
  const color = pool[Math.floor(R() * pool.length)]!;
  if (kind === 'pompom') s.stickers.push({ type: 'pompom', x: p.x, y: p.y, r: 1.8 + R() * 1.8, color, born: now });
  else if (kind === 'bell') s.stickers.push({ type: 'bell', x: p.x, y: p.y - 1, r: 1.4 + R() * 0.8, phase: R() * 6, born: now });
  else if (kind === 'googly') s.stickers.push({ type: 'googly', x: p.x, y: p.y, r: 1.3 + R() * 1.6, px: 0, py: 0, born: now });
  else if (kind === 'bow') s.stickers.push({ type: 'bow', x: p.x, y: p.y, r: 1.3 + R() * 0.9, color, born: now });
  else
    for (let i = 0; i < 7; i++)
      s.stickers.push({ type: 'sequin', x: p.x + (R() - 0.5) * 5, y: p.y + (R() - 0.5) * 5, r: 0.7, hue: R() * 360, born: now + i * 40 });
  swayKick = Math.min(1, swayKick + 0.5);
  jingle();
});

const randomSeed = (): number => 1 + Math.floor(Math.random() * 999_999_999);
$('#again').addEventListener('click', () => newSweater(randomSeed()));
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) {
    e.preventDefault();
    newSweater(randomSeed());
  }
});
$('#save').addEventListener('click', () => {
  if (!sw) return;
  const a = document.createElement('a');
  a.download = `ugly-sweater-${sw.seed}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
});

new ResizeObserver(() => layout()).observe(canvas);

const who = document.querySelector<HTMLInputElement>('#who')!;
let typing = 0;
who.addEventListener('input', () => {
  clearTimeout(typing);
  typing = window.setTimeout(() => {
    const next = cleanName(who.value);
    if (next === wearer || !sw) return;
    wearer = next;
    newSweater(sw.seed);
  }, 450);
});

const params = new URLSearchParams(location.hash.slice(1));
const fromHash = Number(params.get('sweater'));
wearer = cleanName(params.get('for') ?? '');
who.value = wearer;
layout();
newSweater(Number.isInteger(fromHash) && fromHash > 0 ? fromHash : randomSeed());
requestAnimationFrame(frame);
