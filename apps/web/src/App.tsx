import { DEFAULT_LIMITS, viewFor } from '@przeciek/engine';
import { useEffect, useState } from 'react';
import type { Event, Session } from './game/session';
import { useSession } from './game/useSession';
import { useWakeLock } from './game/useWakeLock';
import { Finished, Tiebreak } from './screens/End';
import { Guesses } from './screens/Guesses';
import { PassDevice } from './screens/PassDevice';
import { Result } from './screens/Result';
import { Settings } from './screens/Settings';
import { HowTo, Start } from './screens/Start';
import { Table } from './screens/Table';

interface GameProps {
  session: Session;
  send: (event: Event) => void;
  onLeave: () => void;
}

function Game({ session: { state, step }, send, onLeave }: GameProps) {
  const morning = viewFor(state, 'morning');
  const evening = viewFor(state, 'evening');
  if (!morning || !evening) return null;
  const views = { morning, evening };

  switch (step.kind) {
    case 'topics':
    case 'code':
      return (
        <PassDevice
          // Nowy klucz zeruje „już widziane”, więc następna osoba zaczyna od zasłony.
          key={`${state.round}-${step.kind}-${step.team}`}
          what={step.kind}
          team={step.team}
          peek={step.peek}
          view={views[step.team]}
          send={send}
        />
      );
    case 'table':
      return <Table view={morning} send={send} onQuit={onLeave} />;
    case 'guesses':
      return <Guesses target={state.active} round={state.round} views={views} send={send} />;
    case 'result':
      return <Result view={morning} send={send} />;
    case 'tiebreak':
      return <Tiebreak key={step.team} team={step.team} send={send} />;
    case 'finished':
      return <Finished view={morning} views={views} send={send} onLeave={onLeave} />;
  }
}

export function App() {
  const { session, send, start } = useSession();
  const [place, setPlace] = useState<'start' | 'howTo' | 'settings' | 'game'>('start');
  useWakeLock(place === 'game');

  const step = session?.step;
  const screen =
    place === 'game' && step ? `${step.kind}-${'team' in step ? step.team : ''}` : place;
  // biome-ignore lint/correctness/useExhaustiveDependencies: przewijamy na górę przy zmianie ekranu
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  if (place === 'howTo') return <HowTo onBack={() => setPlace('start')} />;
  if (place === 'settings')
    return (
      <Settings
        initial={session?.state.limits ?? DEFAULT_LIMITS}
        onStart={(limits) => {
          start(limits);
          setPlace('game');
        }}
        onBack={() => setPlace('start')}
      />
    );
  if (place === 'game' && session)
    return <Game session={session} send={send} onLeave={() => setPlace('start')} />;
  return (
    <Start
      saved={session}
      onNew={() => setPlace('settings')}
      onResume={() => setPlace('game')}
      onHowTo={() => setPlace('howTo')}
    />
  );
}
