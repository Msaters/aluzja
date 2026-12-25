import { useEffect, useRef } from 'react';
import type { Session } from '../game/session';
import type { Timing } from '../room/Clock';
import { CHAT_NOT_LOADED, type Room } from '../room/useRoom';
import { text } from '../text';
import { deviceCues, hasNewMessage, moveOf, roomCues } from './cues';
import { play } from './player';
import type { Sound } from './synth';

/** Po tylu sekundach przypominamy o ruchu komuś, kto patrzy w inne okno. */
const REMIND_MS = 45_000;
/** Ile sekund przed końcem czasu słychać który sygnał. */
const COUNTDOWN: readonly (readonly [number, Sound])[] = [
  [10, 'hurry'],
  [3, 'tick'],
  [2, 'tick'],
  [1, 'tick'],
];
/** Krótkie zerwanie, na przykład po uśpieniu telefonu, naprawia się samo i nie wymaga sygnału. */
const LOST_AFTER_MS = 2000;
const NO_CLOCK: Timing = { deadline: null, offset: 0 };

function useClockSounds({ deadline, offset }: Timing, signals = COUNTDOWN): void {
  useEffect(() => {
    if (deadline === null) return;
    const timers = signals.flatMap(([seconds, sound]) => {
      const delay = deadline - seconds * 1000 - Date.now() - offset;
      return delay > 0 ? [setTimeout(() => play(sound), delay)] : [];
    });
    return () => timers.forEach(clearTimeout);
  }, [deadline, offset, signals]);
}

/** Nazwa karty i przypomnienie, bo ruch łatwo przegapić, mając na wierzchu inne okno. */
function useTurnSignal(move: string | null): void {
  useEffect(() => {
    if (!move) return;
    document.title = text.sound.yourTurn;
    const reminder = setTimeout(() => document.hasFocus() || play('turn'), REMIND_MS);
    return () => {
      document.title = text.title;
      clearTimeout(reminder);
    };
  }, [move]);
}

/** `offline` to `null` przed wejściem do pokoju i po wyjściu z niego. */
function useConnectionSounds(offline: boolean | null): void {
  const announced = useRef(false);
  useEffect(() => {
    if (offline) {
      const timer = setTimeout(() => {
        announced.current = true;
        play('lost');
      }, LOST_AFTER_MS);
      return () => clearTimeout(timer);
    }
    if (offline === false && announced.current) play('back');
    announced.current = false;
  }, [offline]);
}

export function useRoomSounds(room: Room | null): void {
  const before = useRef<Room | null>(null);
  useEffect(() => {
    const was = before.current;
    before.current = room;
    // Pierwszy widok po wejściu albo odświeżeniu to nie zmiana, więc nic nie gra.
    if (!room?.view || !was?.view) return;
    const cues = was.view === room.view ? [] : roomCues(was.view, room.view);
    const chatted =
      was.chat !== CHAT_NOT_LOADED && hasNewMessage(was.chat, room.chat, room.view.you);
    play(...cues, ...(chatted ? (['message'] as const) : []));
  }, [room]);

  const view = room?.view ?? null;
  useConnectionSounds(room && view ? room.status !== 'open' : null);
  const move = view && moveOf(view);
  useTurnSignal(move);
  // Przez internet zegar goni tylko tego, kto ma ruch, a na żywo odlicza telefon gospodarza.
  const live = view?.phase === 'live' && !view.turns?.[view.active].revealed;
  const counts = live ? view.you === view.hostId : move !== null;
  useClockSounds(
    view && room && counts ? { deadline: view.deadline, offset: room.clockOffset } : NO_CLOCK,
  );
}

const WITH_END = [...COUNTDOWN, [0, 'timeUp']] as const;

/** `session` jest podana tylko wtedy, gdy partia jest na ekranie. */
export function useDeviceSounds(session: Session | null): void {
  const before = useRef<Session | null>(null);
  useEffect(() => {
    if (session && session !== before.current) play(...deviceCues(before.current, session));
    before.current = session;
  }, [session]);

  const talking = session && ['code', 'table', 'guess'].includes(session.step.kind);
  useClockSounds(talking ? { deadline: session.state.deadline, offset: 0 } : NO_CLOCK, WITH_END);
}
