import type { View } from '@przeciek/engine';
import type { ChatMessage, ClientMessage, CreatedRoom } from '@przeciek/protocol';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type EndReason, type Hello, RoomConnection, type Status } from './connection';
import { forgetSeat, invitedTo, loadTabSeat, saveSeat, showInAddress } from './seat';

export interface Room {
  readonly code: string;
  readonly status: Status;
  readonly view: View | null;
  readonly chat: readonly ChatMessage[];
  /** O ile zegar serwera wyprzedza zegar tego urządzenia, w milisekundach. */
  readonly clockOffset: number;
}
/** Zanim serwer przyśle rozmowę. Po tym widać, że pierwsza lista to nie nowe wiadomości. */
export const CHAT_NOT_LOADED: readonly ChatMessage[] = [];
export type Problem = EndReason | 'offline';

/** Po tych powodach nie ma już miejsca, na które dałoby się wrócić. */
const SEAT_GONE: readonly Problem[] = ['left', 'roomExpired', 'roomNotFound', 'unknown_token'];

export function useRoom() {
  const [room, setRoom] = useState<Room | null>(null);
  const [problem, setProblem] = useState<{ reason: Problem; code: string } | null>(null);
  const connection = useRef<RoomConnection | null>(null);

  const enter = useCallback((code: string, hello: Hello) => {
    connection.current?.close();
    setProblem(null);
    setRoom({ code, status: 'connecting', view: null, chat: CHAT_NOT_LOADED, clockOffset: 0 });
    const url = new URL(`/api/rooms/${code}/connect`, location.href.replace(/^http/, 'ws'));
    const update = (patch: Partial<Room>) => setRoom((r) => r && { ...r, ...patch });
    connection.current = new RoomConnection(url.href, hello, {
      onStatus: (status) => update({ status }),
      onView: (view, now) => update({ view, clockOffset: now - Date.now() }),
      onChat: (chat) => update({ chat }),
      onToken: (token) => {
        saveSeat({ code, token });
        showInAddress(code);
      },
      onEnd: (reason) => {
        if (SEAT_GONE.includes(reason)) forgetSeat(code);
        if (reason === 'left') showInAddress(null);
        setRoom(null);
        setProblem(reason === 'left' ? null : { reason, code });
      },
    });
  }, []);

  const create = useCallback(
    async (name: string) => {
      setProblem(null);
      try {
        const response = await fetch('/api/rooms', { method: 'POST' });
        if (!response.ok) throw new Error(`${response.status}`);
        const { code }: CreatedRoom = await response.json();
        enter(code, { type: 'join', name });
      } catch {
        setProblem({ reason: 'offline', code: '' });
      }
    },
    [enter],
  );

  // Odświeżenie strony wraca prosto na swoje miejsce.
  useEffect(() => {
    const seat = loadTabSeat();
    if (seat && seat.code === invitedTo()) enter(seat.code, { type: 'resume', token: seat.token });
    // Link z zaproszeniem otwarty w tej samej karcie zmienia tylko końcówkę adresu.
    const reload = () => location.reload();
    window.addEventListener('hashchange', reload);
    return () => {
      window.removeEventListener('hashchange', reload);
      connection.current?.close();
    };
  }, [enter]);

  const send = useCallback(
    (message: ClientMessage) => connection.current?.send(message) ?? false,
    [],
  );
  /** Nie czeka na serwer, żeby dało się wyjść także bez połączenia. */
  const leave = useCallback(() => {
    connection.current?.send({ type: 'leave' });
    connection.current?.close();
    // Z lobby wychodzi się na dobre, a w trakcie partii, także przerwanej, miejsce czeka.
    if (room?.view?.phase === 'lobby' && !room.view.paused) forgetSeat(room.code);
    showInAddress(null);
    setRoom(null);
  }, [room]);

  /** Odchodzi od pokoju, ale zostawia w nim miejsce, na które można wrócić ze startu. */
  const pause = useCallback(() => {
    connection.current?.close();
    showInAddress(null);
    setRoom(null);
  }, []);

  return { room, problem, enter, create, send, leave, pause };
}
