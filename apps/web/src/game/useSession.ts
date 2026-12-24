import { useCallback, useEffect, useState } from 'react';
import {
  advance,
  browserContext,
  type Event,
  newSession,
  type Session,
  type Setup,
} from './session';
import { loadSession, saveSession } from './storage';
import { words } from './words';

export function useSession() {
  const [session, setSession] = useState<Session | null>(() => loadSession());

  useEffect(() => {
    if (session) saveSession(session);
  }, [session]);

  // Losowanie dzieje się przed zmianą stanu, bo React może wywołać funkcję zmieniającą dwa razy.
  const send = useCallback(
    (event: Event) => {
      if (session) setSession(advance(session, event, browserContext(words)));
    },
    [session],
  );
  const start = useCallback(
    (setup: Setup) =>
      setSession(
        newSession(browserContext(words), {
          ...setup,
          usedWords: session?.state.usedWords ?? [],
        }),
      ),
    [session],
  );
  return { session, send, start };
}
