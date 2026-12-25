import { NO_TEAM_NAMES, viewFor } from '@przeciek/engine';
import { useEffect, useState } from 'react';
import { type Event, nextGuesser, type Session, SHARED_DEVICE_RULES } from './game/session';
import { useSession } from './game/useSession';
import { useWakeLock } from './game/useWakeLock';
import {
  askToInstall,
  currentBrowser,
  missedApp,
  OPEN_APP,
  opensApp,
  useInstall,
  waitsForPrompt,
} from './install';
import { Join } from './room/Join';
import { RoomScreen } from './room/RoomScreen';
import { invitedTo, loadSeat } from './room/seat';
import { useRoom } from './room/useRoom';
import { Finished, Tiebreak } from './screens/End';
import { Guess } from './screens/Guess';
import { PassDevice } from './screens/PassDevice';
import { Result } from './screens/Result';
import { Settings } from './screens/Settings';
import { Guide, type InstallLink, Start } from './screens/Start';
import { Table } from './screens/Table';
import { HAS_SERVER } from './server';
import { useDeviceSounds, useRoomSounds } from './sound/useSounds';
import { installedHow, installing, installWhy, text } from './text';
import { GameBar, RoundLabel } from './ui/GameBar';
import { TeamNamesContext } from './ui/teamNames';
import { Button } from './ui/ui';
import { teamNamesOf } from './wording';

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
  const bar = (
    <GameBar onLeave={onLeave}>
      <RoundLabel round={state.round} />
    </GameBar>
  );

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
          onQuit={onLeave}
        />
      );
    case 'table':
      return (
        <Table
          view={morning}
          waitsForGuess={nextGuesser(state) !== null}
          send={send}
          onQuit={onLeave}
        />
      );
    case 'settings':
      return (
        <Settings
          initial={state.rules}
          initialNames={state.teamNames}
          confirmLabel={text.saveSettings}
          onConfirm={(rules, teamNames) => send({ type: 'setRules', rules, teamNames })}
          onBack={() => send({ type: 'toTable' })}
        />
      );
    case 'guess':
      return (
        <Guess
          team={step.team}
          ready={step.ready}
          view={views[step.team]}
          send={send}
          onQuit={onLeave}
        />
      );
    case 'result':
      return <Result bar={bar} view={morning} send={send} />;
    case 'tiebreak':
      return (
        <Tiebreak
          bar={bar}
          key={step.team}
          team={step.team}
          onSubmit={(topics) => send({ type: 'guessTopics', team: step.team, topics })}
        />
      );
    case 'finished':
      return (
        <Finished
          view={morning}
          topics={{ morning: morning.ownTopics, evening: evening.ownTopics }}
        >
          <Button onClick={() => send({ type: 'rematch' })}>{text.rematch}</Button>
          <Button ghost onClick={onLeave}>
            {text.toStart}
          </Button>
        </Finished>
      );
  }
}

export function App() {
  const { session, send, start } = useSession();
  const { state: installState, prompt } = useInstall();
  const { room, problem, enter, create, send: sendToRoom, leave, pause } = useRoom();
  const [place, setPlace] = useState<'start' | 'install' | 'settings' | 'game' | 'join'>(() =>
    invitedTo() ? 'join' : missedApp ? 'install' : 'start',
  );
  useWakeLock(place === 'game' || room !== null);
  useRoomSounds(room);
  useDeviceSounds(!room && place === 'game' ? session : null);

  const step = session?.step;
  const view = room?.view;
  const screen = view
    ? `${view.phase}-${view.round}-${view.active}-${view.turns?.[view.active].revealed}`
    : place === 'game' && step
      ? `${step.kind}-${'team' in step ? step.team : ''}`
      : place;
  // biome-ignore lint/correctness/useExhaustiveDependencies: przewijamy na górę przy zmianie ekranu
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const installLink = (): InstallLink => {
    const showGuide = () => setPlace('install');
    if (installState === 'none')
      return {
        label: text.install,
        onClick: () => askToInstall().then((asked) => asked || showGuide()),
      };
    return opensApp()
      ? { label: text.openApp, href: OPEN_APP }
      : { label: text.installed, onClick: showGuide };
  };

  const seat = loadSeat();
  const returnToSeat = () => {
    setPlace('join');
    if (seat) enter(seat.code, { type: 'resume', token: seat.token });
  };
  if (room)
    return (
      <RoomScreen
        room={room}
        send={sendToRoom}
        onPlayHere={(setup) => {
          pause();
          start(setup);
          setPlace('game');
        }}
        onLeave={() => {
          leave();
          setPlace('start');
        }}
      />
    );
  if (place === 'join') {
    const invited = invitedTo();
    return (
      <Join
        initialCode={problem?.code || invited || ''}
        invited={invited !== null && problem?.reason !== 'roomNotFound'}
        problem={problem && (text.room.problems[problem.reason] ?? text.room.otherProblem)}
        onReturn={invited && seat?.code === invited ? returnToSeat : null}
        onCreate={create}
        onJoin={(code, name) => enter(code, { type: 'join', name })}
        onBack={() => setPlace('start')}
      />
    );
  }
  if (place === 'install' && installState === 'installed')
    return (
      <Guide
        title={text.installed}
        entries={[installedHow(currentBrowser())]}
        onBack={() => setPlace('start')}
      />
    );
  if (place === 'install')
    return (
      <Guide
        title={text.install}
        entries={[installing[currentBrowser()], installWhy]}
        onBack={() => setPlace('start')}
      >
        {prompt ? (
          <Button onClick={() => askToInstall().then((asked) => asked && setPlace('start'))}>
            {text.installNow}
          </Button>
        ) : (
          waitsForPrompt() && <p>{text.installWait}</p>
        )}
      </Guide>
    );
  if (place === 'settings')
    return (
      <Settings
        initial={session?.state.rules ?? SHARED_DEVICE_RULES}
        initialNames={session?.state.teamNames ?? NO_TEAM_NAMES}
        confirmLabel={text.startGame}
        onConfirm={(rules, teamNames) => {
          start({ rules, teamNames });
          setPlace('game');
        }}
        onBack={() => setPlace('start')}
      />
    );
  if (place === 'game' && session)
    return (
      <TeamNamesContext value={teamNamesOf(session.state.teamNames)}>
        <Game session={session} send={send} onLeave={() => setPlace('start')} />
      </TeamNamesContext>
    );
  return (
    <Start
      saved={session}
      seatIn={seat?.code ?? null}
      onNew={() => setPlace('settings')}
      onReturn={returnToSeat}
      onRoom={HAS_SERVER ? () => setPlace('join') : null}
      onResume={() => setPlace('game')}
      onAbandon={() => send({ type: 'abandon' })}
      install={
        // Instalować można tylko stronę z bezpiecznego adresu, czyli nie w próbie po Wi-Fi.
        HAS_SERVER && window.isSecureContext && installState !== 'app' ? installLink() : null
      }
    />
  );
}
