import { useSyncExternalStore } from 'react';
import { gapAfter, type Sound, schedule } from './synth';

/** Głośność wybiera każdy dla swojego urządzenia, więc serwer nic o niej nie wie. */
export const VOLUMES = ['off', 'low', 'medium', 'high'] as const;
export type Volume = (typeof VOLUMES)[number];
const GAIN: Record<Volume, number> = { off: 0, low: 0.12, medium: 0.3, high: 0.7 };

const KEY = 'przeciek:dzwiek';
const DEFAULT: Volume = 'medium';
/** Dźwięk spóźniony o więcej myliłby, bo gra jest już gdzie indziej. */
const MAX_DELAY_MS = 500;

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

/** Wczytuje głośność i czeka na pierwsze dotknięcie. Raz, przed narysowaniem gry. */
export function startSound(): void {
  volume = loadVolume();
  for (const gesture of ['pointerdown', 'pointerup', 'keydown'])
    window.addEventListener(gesture, unlock, { capture: true, passive: true });
}

/** Gra dźwięki jeden po drugim. Przed pierwszym dotknięciem strony po prostu milczy. */
export function play(...sounds: Sound[]): void {
  if (!audio || volume === 'off' || sounds.length === 0) return;
  const { ctx, out } = audio;
  const asked = performance.now();
  const now = () => {
    if (performance.now() - asked > MAX_DELAY_MS) return;
    let start = ctx.currentTime + 0.02;
    for (const sound of sounds) {
      schedule(ctx, out, sound, start);
      start += gapAfter(sound);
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
