import { parseWords, type Rules, type TeamNames } from '@przeciek/engine';
import { useCallback, useEffect, useState } from 'react';
import csv from '../../../../data/hasla.csv?raw';
import { advance, browserContext, type Event, newSession, type Session } from './session';
import { loadSession, saveSession } from './storage';

const words = parseWords(csv);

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
    (rules: Rules, teamNames: TeamNames) =>
      setSession(
        newSession(browserContext(words), {
          rules,
          teamNames,
          usedWords: session?.state.usedWords ?? [],
        }),
      ),
    [session],
  );
  return { session, send, start };
}
