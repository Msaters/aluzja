import type { Style } from '../ui/look';

/** Dźwięki gry są liczone w przeglądarce z tych nut, więc nie ma plików do pobrania ani licencji. */
interface Note {
  /** Kiedy zaczyna się nuta, w sekundach od początku dźwięku. */
  readonly at: number;
  /** Wysokość w hercach, a przy `card` środek pasma szumu. */
  readonly hz: number;
  /** Jak długo wybrzmiewa, w sekundach. */
  readonly for: number;
  /** Głośność od 0 do 1. */
  readonly loud: number;
  /**
   * `bell` dźwięczy jak kalimba, a `soft` jest głuchy, bez wysokich tonów. `wood` to drewniana
   * sztabka, a `card` szelest karty.
   */
  readonly tone?: 'bell' | 'soft' | 'wood' | 'card';
}

const D4 = 293.66;
const F4 = 349.23;
const G4 = 392;
const A4 = 440;
const B4 = 493.88;
const D5 = 587.33;
const F5 = 698.46;
const E5 = 659.26;
const FIS5 = 739.99;
const A5 = 880;
const B5 = 987.77;
const D6 = 1174.66;
const FIS6 = 1479.98;

/** Skupienie: czyste, dźwięczne tony. */
const BELLS = {
  /** Twoja kolej. Najbardziej wyrazisty, bo ma dotrzeć z karty w tle. */
  turn: [
    { at: 0, hz: A5, for: 0.5, loud: 0.75 },
    { at: 0.13, hz: D6, for: 0.9, loud: 0.85 },
  ],
  start: [
    { at: 0, hz: D5, for: 0.5, loud: 0.5 },
    { at: 0.1, hz: FIS5, for: 0.5, loud: 0.5 },
    { at: 0.2, hz: A5, for: 0.8, loud: 0.55 },
  ],
  /** Gra poszła dalej, ale nie do Ciebie. */
  next: [
    { at: 0, hz: G4, for: 0.22, loud: 0.4, tone: 'soft' },
    { at: 0.07, hz: D5, for: 0.28, loud: 0.35, tone: 'soft' },
  ],
  /** Kliknięcie przycisku albo numer wybrany przez kogoś z drużyny. */
  tap: [{ at: 0, hz: D5, for: 0.08, loud: 0.5, tone: 'soft' }],
  /** Mysz wjechała na przycisk. Najcichszy ze wszystkich, bo pada najczęściej. */
  hover: [{ at: 0, hz: E5, for: 0.045, loud: 0.27, tone: 'soft' }],
  /** Pomocniczy przycisk: menu, powrót, rozwinięcie. */
  menu: [{ at: 0, hz: A4, for: 0.08, loud: 0.42, tone: 'soft' }],
  /** Okno na wierzchu się otwiera, a niżej zamyka. */
  open: [
    { at: 0, hz: A4, for: 0.1, loud: 0.32, tone: 'soft' },
    { at: 0.05, hz: E5, for: 0.14, loud: 0.28, tone: 'soft' },
  ],
  close: [
    { at: 0, hz: E5, for: 0.1, loud: 0.26, tone: 'soft' },
    { at: 0.05, hz: A4, for: 0.14, loud: 0.32, tone: 'soft' },
  ],
  /** Sekret odsłonięty, a niżej zasłonięty. */
  reveal: [
    { at: 0, hz: A4, for: 0.14, loud: 0.3 },
    { at: 0.05, hz: D5, for: 0.16, loud: 0.3 },
    { at: 0.1, hz: FIS5, for: 0.3, loud: 0.3 },
  ],
  cover: [
    { at: 0, hz: D5, for: 0.12, loud: 0.26 },
    { at: 0.06, hz: A4, for: 0.22, loud: 0.3 },
  ],
  /** Coś trzeba poprawić, na przykład kod pokoju. */
  oops: [
    { at: 0, hz: A4, for: 0.12, loud: 0.6, tone: 'soft' },
    { at: 0.1, hz: F4, for: 0.25, loud: 0.7, tone: 'soft' },
  ],
  /** Zerwane połączenie, a niżej odzyskane. */
  lost: [
    { at: 0, hz: A5, for: 0.25, loud: 0.4 },
    { at: 0.14, hz: A4, for: 0.6, loud: 0.5 },
  ],
  back: [
    { at: 0, hz: A4, for: 0.25, loud: 0.45 },
    { at: 0.14, hz: A5, for: 0.5, loud: 0.4 },
  ],
  sent: [
    { at: 0, hz: D5, for: 0.2, loud: 0.35 },
    { at: 0.07, hz: A5, for: 0.35, loud: 0.35 },
  ],
  /** Drużyna odgadła swój układ. */
  hit: [
    { at: 0, hz: FIS5, for: 0.35, loud: 0.55 },
    { at: 0.09, hz: A5, for: 0.4, loud: 0.55 },
    { at: 0.18, hz: D6, for: 0.8, loud: 0.65 },
  ],
  /** Drużyna pomyliła się przy swoim układzie. */
  miss: [
    { at: 0, hz: F4, for: 0.35, loud: 0.9, tone: 'soft' },
    { at: 0.18, hz: D4, for: 0.6, loud: 1, tone: 'soft' },
  ],
  /** Rywale odgadli cudzy układ. */
  leak: [
    { at: 0, hz: B4, for: 0.18, loud: 0.6 },
    { at: 0.1, hz: F5, for: 0.18, loud: 0.6 },
    { at: 0.2, hz: B5, for: 0.65, loud: 0.6 },
  ],
  win: [
    { at: 0, hz: D5, for: 0.35, loud: 0.55 },
    { at: 0.12, hz: FIS5, for: 0.35, loud: 0.55 },
    { at: 0.24, hz: A5, for: 0.4, loud: 0.6 },
    { at: 0.42, hz: D6, for: 1.2, loud: 0.6 },
    { at: 0.42, hz: FIS6, for: 1.2, loud: 0.3 },
  ],
  lose: [
    { at: 0, hz: A4, for: 0.4, loud: 0.6 },
    { at: 0.18, hz: F4, for: 0.4, loud: 0.6 },
    { at: 0.36, hz: D4, for: 1, loud: 0.7 },
  ],
  draw: [
    { at: 0, hz: A4, for: 0.5, loud: 0.5 },
    { at: 0.2, hz: A4, for: 0.5, loud: 0.5 },
    { at: 0.4, hz: D5, for: 0.9, loud: 0.5 },
  ],
  message: [{ at: 0, hz: B5, for: 0.3, loud: 0.6, tone: 'soft' }],
  join: [
    { at: 0, hz: A4, for: 0.25, loud: 0.4 },
    { at: 0.09, hz: D5, for: 0.45, loud: 0.4 },
  ],
  leave: [
    { at: 0, hz: D5, for: 0.25, loud: 0.35 },
    { at: 0.09, hz: A4, for: 0.45, loud: 0.35 },
  ],
  /** Zostało dziesięć sekund. */
  hurry: [
    { at: 0, hz: A5, for: 0.16, loud: 0.5 },
    { at: 0.16, hz: A5, for: 0.3, loud: 0.5 },
  ],
  tick: [{ at: 0, hz: A5, for: 0.15, loud: 0.6 }],
  timeUp: [
    { at: 0, hz: A4, for: 0.3, loud: 0.75 },
    { at: 0.2, hz: A4, for: 0.3, loud: 0.75 },
    { at: 0.4, hz: A4, for: 0.7, loud: 0.8 },
  ],
  /** Coś wymaga uwagi gospodarza. */
  alert: [
    { at: 0, hz: D5, for: 0.25, loud: 0.6 },
    { at: 0.15, hz: D5, for: 0.25, loud: 0.6 },
    { at: 0.3, hz: G4, for: 0.7, loud: 0.65 },
  ],
} satisfies Record<string, readonly Note[]>;
export type Sound = keyof typeof BELLS;
type SoundSet = Readonly<Record<Sound, readonly Note[]>>;

const flick = (at: number, loud: number): Note => ({
  at,
  hz: 2400,
  for: 0.05,
  loud,
  tone: 'card',
});
/** Ta sama melodia na drewnie: niżej i krócej, żeby znaczenie dało się poznać w obu stylach. */
const onWood = (notes: readonly Note[], delay = 0): Note[] =>
  notes.map((n) => ({
    at: n.at + delay,
    hz: n.hz * 0.75,
    for: n.for * 0.7,
    loud: Math.min(1, n.loud * 1.15),
    tone: 'wood',
  }));
const wooden = (set: SoundSet): SoundSet =>
  Object.fromEntries(Object.entries(set).map(([name, notes]) => [name, onWood(notes)])) as Record<
    Sound,
    Note[]
  >;

/** Stół: drewno i karty. */
const TABLE: SoundSet = {
  ...wooden(BELLS),
  /** Tasowanie, a po nim melodia. */
  start: [...[0, 0.04, 0.08, 0.12, 0.16].map((at) => flick(at, 0.5)), ...onWood(BELLS.start, 0.26)],
  /** Karta przesunięta po stole. */
  next: [
    { at: 0, hz: 1800, for: 0.16, loud: 0.6, tone: 'card' },
    { at: 0.12, hz: 294, for: 0.14, loud: 0.4, tone: 'wood' },
  ],
  /** Karta położona na stole. */
  sent: [flick(0, 0.8), ...onWood(BELLS.sent, 0.05)],
  tap: [{ at: 0, hz: 330, for: 0.07, loud: 0.45, tone: 'wood' }],
  /** Palec muska brzeg karty. */
  hover: [{ at: 0, hz: 3000, for: 0.03, loud: 0.3, tone: 'card' }],
  menu: [flick(0, 0.2), { at: 0, hz: 247, for: 0.06, loud: 0.35, tone: 'wood' }],
  open: [
    { at: 0, hz: 2000, for: 0.12, loud: 0.4, tone: 'card' },
    { at: 0.08, hz: 262, for: 0.07, loud: 0.25, tone: 'wood' },
  ],
  close: [
    { at: 0, hz: 1400, for: 0.1, loud: 0.4, tone: 'card' },
    { at: 0.06, hz: 196, for: 0.08, loud: 0.3, tone: 'wood' },
  ],
  /** Karta odwrócona licem do góry, a niżej z powrotem. */
  reveal: [
    { at: 0, hz: 1500, for: 0.09, loud: 0.55, tone: 'card' },
    { at: 0.07, hz: 2800, for: 0.06, loud: 0.7, tone: 'card' },
    { at: 0.1, hz: 392, for: 0.1, loud: 0.3, tone: 'wood' },
  ],
  cover: [
    { at: 0, hz: 2400, for: 0.07, loud: 0.5, tone: 'card' },
    { at: 0.06, hz: 1200, for: 0.08, loud: 0.7, tone: 'card' },
    { at: 0.07, hz: 220, for: 0.1, loud: 0.35, tone: 'wood' },
  ],
};

const SETS: Readonly<Record<Style, SoundSet>> = { skupienie: BELLS, stol: TABLE };

/** Tony składowe: ile razy wyższy od nuty i jak głośny. */
const PARTIALS = {
  bell: [
    [1, 1],
    [2, 0.25],
    [4, 0.08],
  ],
  soft: [
    [1, 1],
    [2, 0.06],
  ],
  wood: [
    [1, 1],
    [4, 0.3],
    [10, 0.05],
  ],
} as const;
const ATTACK_SEC = 0.005;
const SILENCE = 0.0001;

/** Ile trwa dźwięk do chwili, w której może wejść następny. */
export const gapAfter = (style: Style, sound: Sound): number =>
  Math.max(...SETS[style][sound].map((n) => n.at + n.for / 2)) + 0.1;

function rustle(
  ctx: BaseAudioContext,
  hz: number,
  seconds: number,
): [AudioBufferSourceNode, AudioNode] {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = hz;
  band.Q.value = 0.8;
  source.connect(band);
  return [source, band];
}

/** Ustawia nuty na osi czasu `ctx`, zaczynając w chwili `start`. */
export function schedule(
  ctx: BaseAudioContext,
  out: AudioNode,
  style: Style,
  sound: Sound,
  start: number,
): void {
  /** Szybko narasta i powoli gaśnie, jak uderzona struna. */
  const strike = (
    source: AudioScheduledSourceNode,
    tone: AudioNode,
    loud: number,
    from: number,
    until: number,
  ) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(SILENCE, from);
    gain.gain.exponentialRampToValueAtTime(loud, from + ATTACK_SEC);
    gain.gain.exponentialRampToValueAtTime(SILENCE, until);
    tone.connect(gain).connect(out);
    source.start(from);
    source.stop(until);
  };
  for (const { at, hz, for: length, loud, tone = 'bell' } of SETS[style][sound]) {
    const from = start + at;
    if (tone === 'card') {
      const [source, band] = rustle(ctx, hz, length);
      strike(source, band, loud, from, from + length);
      continue;
    }
    for (const [times, share] of PARTIALS[tone]) {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz * times;
      // Wyższe składowe gasną szybciej, jak w prawdziwym instrumencie.
      strike(osc, osc, loud * share, from, from + length / Math.sqrt(times));
    }
  }
}
