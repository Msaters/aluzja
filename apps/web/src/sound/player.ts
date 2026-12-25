import { useSyncExternalStore } from 'react';
import { currentLook } from '../ui/look';
import { gapAfter, type Sound, schedule } from './synth';

/** Głośność wybiera każdy dla swojego urządzenia, więc serwer nic o niej nie wie. */
export const VOLUMES = ['off', 'low', 'medium', 'high'] as const;
export type Volume = (typeof VOLUMES)[number];
const GAIN: Record<Volume, number> = { off: 0, low: 0.12, medium: 0.3, high: 0.7 };

const KEY = 'przeciek:dzwiek';
const DEFAULT: Volume = 'medium';
/** Dźwięk spóźniony o więcej myliłby, bo gra jest już gdzie indziej. */
const MAX_DELAY_MS = 500;
/** Tyle po kliknięciu może wrócić z serwera jego skutek, który stuknąłby drugi raz. */
const ECHO_MS = 600;
/** Tyle stuknięcie czeka na ważniejszy dźwięk z tego samego kliknięcia. */
const CLICK_DELAY_MS = 25;
/** Szybki przejazd przez rząd przycisków nie może terkotać. */
const HOVER_GAP_MS = 60;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Zapis jest wygodą: gdy przeglądarka go blokuje, zostaje głośność domyślna. */
export function loadVolume(store: () => Store = () => localStorage): Volume {
  try {
    const saved = store().getItem(KEY) as Volume;
    return VOLUMES.includes(saved) ? saved : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

let volume: Volume = DEFAULT;
let audio: { ctx: AudioContext; out: GainNode } | null = null;
const listeners = new Set<() => void>();

/** Przeglądarka pozwala grać dopiero po pierwszym kliknięciu albo naciśnięciu klawisza. */
function unlock(): void {
  try {
    if (!audio) {
      // Na iPhonie: nie przerywaj muzyki ani rozmowy z innej aplikacji i szanuj wyciszenie.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'ambient';
      const ctx = new AudioContext();
      const out = ctx.createGain();
      out.gain.value = GAIN[volume];
      // Kilka nut naraz nie może trzeszczeć przy pełnej głośności.
      out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
      audio = { ctx, out };
    }
    // Telefon usypia dźwięk na przykład po rozmowie, więc budzimy go przy każdym dotknięciu.
    if (audio.ctx.state !== 'running') audio.ctx.resume().catch(() => {});
  } catch {}
}

let clickedAt = Number.NEGATIVE_INFINITY;
let clicked: ReturnType<typeof setTimeout> | undefined;
const CONTROLS = 'button, summary, a[href]';
const controlAt = ({ target }: Event): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>(CONTROLS) : null;
/**
 * Ciche stuknięcie przy każdym przycisku. Pomocnicze mają `data-sound="menu"`, a te, które grają
 * same, `data-sound="own"`. Ważniejszy dźwięk z tego samego kliknięcia, na przykład wysłanie typu
 * albo otwarcie okna, przychodzi w tej samej chwili i zastępuje stuknięcie.
 */
function click(event: MouseEvent): void {
  const control = controlAt(event);
  const kind = control?.dataset.sound;
  if (!control || kind === 'own') return;
  const chosen = control.tagName === 'BUTTON' && kind !== 'menu';
  clearTimeout(clicked);
  clicked = setTimeout(() => {
    if (!chosen) return play('menu');
    clickedAt = Number.NEGATIVE_INFINITY;
    play('tap');
    clickedAt = performance.now();
  }, CLICK_DELAY_MS);
}

let hovered: HTMLElement | null = null;
let hoveredAt = Number.NEGATIVE_INFINITY;
let mouse = '';
const placeOf = (e: PointerEvent) => `${e.screenX},${e.screenY}`;
const track = (event: PointerEvent): void => {
  mouse = placeOf(event);
};
/** Muśnięcie, gdy mysz wjeżdża na przycisk. Dotyk nie najeżdża, więc na telefonie go nie ma. */
function hover(event: PointerEvent): void {
  const control = controlAt(event);
  if (control === hovered) return;
  hovered = control;
  // Nowy ekran albo przewinięcie podsuwa przycisk pod nieruchomą mysz, a to nie najechanie.
  if (event.pointerType !== 'mouse' || event.buttons !== 0 || placeOf(event) === mouse) return;
  if (!control || control.matches(':disabled') || audio?.ctx.state !== 'running') return;
  const now = performance.now();
  if (now - hoveredAt < HOVER_GAP_MS) return;
  hoveredAt = now;
  play('hover');
}

/** Wczytuje głośność i czeka na pierwsze dotknięcie. Raz, przed narysowaniem gry. */
export function startSound(): void {
  volume = loadVolume();
  for (const gesture of ['pointerdown', 'pointerup', 'keydown'])
    window.addEventListener(gesture, unlock, { capture: true, passive: true });
  window.addEventListener('click', click, { capture: true });
  window.addEventListener('pointerover', hover, { capture: true, passive: true });
  for (const moved of ['pointermove', 'pointerdown'] as const)
    window.addEventListener(moved, track, { capture: true, passive: true });
}

/** Gra dźwięki jeden po drugim. Przed pierwszym dotknięciem strony po prostu milczy. */
export function play(...sounds: Sound[]): void {
  if (!audio || volume === 'off' || sounds.length === 0) return;
  const { ctx, out } = audio;
  const asked = performance.now();
  if (sounds[0] === 'tap' && asked - clickedAt < ECHO_MS) return;
  if (sounds[0] !== 'hover') clearTimeout(clicked);
  const now = () => {
    if (performance.now() - asked > MAX_DELAY_MS) return;
    const { style } = currentLook();
    let start = ctx.currentTime + 0.02;
    for (const sound of sounds) {
      schedule(ctx, out, style, sound, start);
      start += gapAfter(style, sound);
    }
  };
  if (ctx.state === 'running') now();
  else ctx.resume().then(now, () => {});
}

export function changeVolume(next: Volume, store: () => Store = () => localStorage): void {
  volume = next;
  audio?.out.gain.setValueAtTime(GAIN[next], audio.ctx.currentTime);
  try {
    store().setItem(KEY, next);
  } catch {}
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useVolume = (): Volume => useSyncExternalStore(subscribe, () => volume);
