import { rivalOf, type View } from '@przeciek/engine';
import type { ChatMessage, ClientMessage } from '@przeciek/protocol';
import type { Setup } from '../game/session';
import { Finished, Tiebreak } from '../screens/End';
import { Result } from '../screens/Result';
import { text } from '../text';
import { GameBar, RoundLabel } from '../ui/GameBar';
import { GameTheme, useTeamNames } from '../ui/theme';
import { loadTheme } from '../ui/themeChoice';
import { Button, ConfirmLink, Heading, LinkButton, Screen, ui } from '../ui/ui';
import { Archive } from './Archive';
import { Chat } from './Chat';
import { Clock, type Timing } from './Clock';
import { LiveTurn } from './LiveTurn';
import { Lobby } from './Lobby';
import { Notebook } from './Notebook';
import { OnlineRound } from './OnlineRound';
import s from './room.module.css';
import { StallNotice } from './StallNotice';
import type { Room } from './useRoom';

interface PhaseProps {
  onPlayHere: (setup: Setup) => void;
  code: string;
  view: View;
  chat: readonly ChatMessage[];
  timing: Timing;
  send: (message: ClientMessage) => boolean;
  onLeave: () => void;
}

function Phase({ code, view, chat, timing, send, onPlayHere, onLeave }: PhaseProps) {
  const names = useTeamNames();
  const online = view.mode === 'online';
  const bar = (
    <GameBar room onLeave={onLeave}>
      <RoundLabel round={view.round} />
    </GameBar>
  );
  switch (view.phase) {
    case 'lobby':
      return (
        <Lobby code={code} view={view} send={send} onPlayHere={onPlayHere} onLeave={onLeave} />
      );
    case 'live':
      return view.turns?.[view.active].revealed ? (
        <Result bar={bar} view={view} send={send} />
      ) : (
        <LiveTurn view={view} timing={timing} send={send} onLeave={onLeave} />
      );
    case 'clues':
    case 'guess':
    case 'reveal':
      return <OnlineRound view={view} chat={chat} timing={timing} send={send} onLeave={onLeave} />;
    case 'tiebreak': {
      const aside = (
        <>
          <Clock timing={timing} />
          {online && (
            <>
              <Notebook view={view} timing={timing} start={rivalOf(view.team)} big />
              <Archive team={rivalOf(view.team)} view={view} />
              <Chat view={view} chat={chat} send={send} />
            </>
          )}
        </>
      );
      return view.topicGuess ? (
        <Screen team={view.team}>
          {bar}
          <Heading title={text.tiebreakTitle(names[view.team])}>
            {text.room.waitForTiebreak}
          </Heading>
          {aside}
        </Screen>
      ) : (
        <Tiebreak
          bar={bar}
          team={view.team}
          onSubmit={(topics) => send({ type: 'guessTopics', topics: [...topics] })}
        >
          {aside}
        </Tiebreak>
      );
    }
    case 'finished': {
      const host = view.players.find((p) => p.id === view.hostId)?.name ?? '';
      const topics = { [view.team]: view.ownTopics, [rivalOf(view.team)]: view.rivalTopics };
      return (
        <Finished view={view} topics={topics as Parameters<typeof Finished>[0]['topics']}>
          {view.hostId === view.you ? (
            <>
              <Button onClick={() => send({ type: 'rematch' })}>{text.rematch}</Button>
              <Button ghost onClick={() => send({ type: 'toLobby' })}>
                {text.room.toLobby}
              </Button>
            </>
          ) : (
            <p className={ui.muted}>{text.room.waitForRematch(host)}</p>
          )}
          {online && (
            <>
              <Notebook view={view} timing={timing} start={rivalOf(view.team)} big />
              <Chat view={view} chat={chat} send={send} />
            </>
          )}
          <ConfirmLink label={text.room.leave} ask={text.room.leaveGameAsk} onYes={onLeave} />
        </Finished>
      );
    }
  }
}

interface RoomScreenProps {
  room: Room;
  send: (message: ClientMessage) => boolean;
  /** Zaczyna partię na tym jednym urządzeniu, poza pokojem. */
  onPlayHere: (setup: Setup) => void;
  onLeave: () => void;
}

export function RoomScreen({ room, send, onPlayHere, onLeave }: RoomScreenProps) {
  const { code, status, view, chat, clockOffset } = room;
  if (!view)
    return (
      <Screen>
        <Heading title={text.room.connecting}>{status === 'lost' && text.room.lost}</Heading>
        <LinkButton onClick={onLeave}>{text.back}</LinkButton>
      </Screen>
    );
  // Na żywo każdy patrzy na swój ekran, więc widzi swój motyw. Przez internet wszyscy mają motyw gospodarza.
  const theme = view.mode === 'live' ? loadTheme() : view.rules.theme;
  const timing = { deadline: view.deadline, offset: clockOffset };
  return (
    <GameTheme theme={theme} teamNames={view.teamNames}>
      {status === 'lost' && (
        <p className={s.lost} role="status">
          {text.room.lost}
        </p>
      )}
      <Phase
        code={code}
        view={view}
        chat={chat}
        timing={timing}
        send={send}
        onPlayHere={onPlayHere}
        onLeave={onLeave}
      />
      <StallNotice view={view} timing={timing} send={send} />
    </GameTheme>
  );
}
