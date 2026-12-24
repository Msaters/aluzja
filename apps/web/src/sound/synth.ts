/** Dźwięki gry są liczone w przeglądarce z tych nut, więc nie ma plików do pobrania ani licencji. */
interface Note {
  /** Kiedy zaczyna się nuta, w sekundach od początku dźwięku. */
  readonly at: number;
  /** Wysokość w hercach. */
  readonly hz: number;
  /** Jak długo wybrzmiewa, w sekundach. */
  readonly for: number;
  /** Głośność od 0 do 1. */
  readonly loud: number;
  /** `bell` dźwięczy jak kalimba, a `soft` jest głuchy, bez wysokich tonów. */
  readonly tone?: 'bell' | 'soft';
}

const D4 = 293.66;
const F4 = 349.23;
const G4 = 392;
const A4 = 440;
const B4 = 493.88;
const D5 = 587.33;
const F5 = 698.46;
const FIS5 = 739.99;
const A5 = 880;
const B5 = 987.77;
const D6 = 1174.66;
const FIS6 = 1479.98;

export const SOUNDS = {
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
export type Sound = keyof typeof SOUNDS;

const notesOf = (sound: Sound): readonly Note[] => SOUNDS[sound];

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
} as const;
const ATTACK_SEC = 0.005;
const SILENCE = 0.0001;

/** Ile trwa dźwięk do chwili, w której może wejść następny. */
export const gapAfter = (sound: Sound): number =>
  Math.max(...notesOf(sound).map((n) => n.at + n.for / 2)) + 0.1;

/** Ustawia nuty na osi czasu `ctx`, zaczynając w chwili `start`. */
export function schedule(ctx: BaseAudioContext, out: AudioNode, sound: Sound, start: number): void {
  for (const { at, hz, for: length, loud, tone = 'bell' } of notesOf(sound))
    for (const [times, share] of PARTIALS[tone]) {
      const from = start + at;
      // Wyższe składowe gasną szybciej, jak w prawdziwym instrumencie.
      const until = from + length / Math.sqrt(times);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = hz * times;
      gain.gain.setValueAtTime(SILENCE, from);
      gain.gain.exponentialRampToValueAtTime(loud * share, from + ATTACK_SEC);
      gain.gain.exponentialRampToValueAtTime(SILENCE, until);
      osc.connect(gain).connect(out);
      osc.start(from);
      osc.stop(until);
    }
}
