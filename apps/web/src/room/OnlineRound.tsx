import {
  isComplete,
  type Outcome,
  type Result,
  rivalOf,
  rivalsGuess,
  TEAMS,
  type TurnView,
  type View,
} from '@przeciek/engine';
import type { ChatMessage, ClientMessage } from '@przeciek/protocol';
import type { ReactNode } from 'react';
import { Picker } from '../screens/Guess';
import { text } from '../text';
import { useTeamNames } from '../ui/teamNames';
import { Button, ConfirmLink, Heading, ScoreCard, Screen, TeamLabel, ui } from '../ui/ui';
import { Archive } from './Archive';
import { Chat } from './Chat';
import { Clock, type Timing } from './Clock';
import { ClueForm } from './ClueForm';
import { Notebook } from './Notebook';
import s from './room.module.css';

interface PhaseProps {
  view: View;
  turn: TurnView;
  send: (message: ClientMessage) => void;
}

/** Tropy przy cyfrach, o ile cyfry są już znane temu graczowi. */
function ClueList({ turn }: { turn: Pick<TurnView, 'code' | 'clues'> }) {
  return (
    <ol className={`${ui.card} ${s.clues}`}>
      {turn.clues?.map((clue, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: tropy mają stałe miejsca
        <li key={i}>
          <span className={s.digit}>{turn.code?.[i] ?? '?'}</span>
          <span>{clue ?? text.online.noClue}</span>
        </li>
      ))}
    </ol>
  );
}

function Writing({ view, turn, send, timing }: PhaseProps & { timing: Timing }) {
  const informer = view.players.find((p) => p.id === turn.informerId);
  if (informer?.id !== view.you)
    return (
      <Heading
        title={turn.cluesReady ? text.online.cluesSent : text.online.writes(informer?.name ?? '')}
      >
        {turn.cluesReady ? text.online.waitForRivalClues : text.online.whileWriting}
      </Heading>
    );
  if (turn.cluesReady || !turn.code)
    return (
      <>
        <Heading title={text.online.cluesSent}>{text.online.waitForRivalClues}</Heading>
        <ClueList turn={turn} />
      </>
    );
  return (
    <>
      <Heading title={text.online.youWrite}>{text.online.youWriteLead}</Heading>
      <ClueForm
        view={view}
        code={turn.code}
        timing={timing}
        onSubmit={(clues) => send({ type: 'submitClues', clues })}
      />
    </>
  );
}

function Guessing({ view, turn, send }: PhaseProps) {
  const names = useTeamNames();
  const target = view.active;
  const own = target === view.team;

  if (own && turn.informerId === view.you)
    return (
      <>
        <Heading title={text.online.teamGuesses}>{text.online.teamGuessesLead}</Heading>
        <ClueList turn={turn} />
      </>
    );
  if (!own && !rivalsGuess(view))
    return (
      <>
        <Heading title={text.tableTitle(names[target])}>
          {text.online.onlyRead(view.rules.rivalsFrom)}
        </Heading>
        <ClueList turn={turn} />
      </>
    );
  const confirmed = own ? turn.ownConfirmed : turn.rivalConfirmed;
  return (
    <>
      <Heading title={own ? text.online.guessOwn : text.online.intercept(names[target])}>
        {confirmed
          ? text.online.waitForGuess
          : own
            ? text.online.guessOwnLead
            : text.online.interceptLead}
      </Heading>
      {confirmed ? (
        <ClueList turn={{ clues: turn.clues, code: turn.draft as TurnView['code'] }} />
      ) : (
        <>
          <Picker
            draft={turn.draft}
            clues={turn.clues ?? []}
            onPick={(slot, value) => send({ type: 'select', target, slot, value })}
          />
          <Button
            disabled={!isComplete(turn.draft)}
            onClick={() => send({ type: 'confirm', target })}
          >
            {text.room.confirm}
          </Button>
        </>
      )}
    </>
  );
}

function OutcomeRow({
  outcome,
  bad,
  children,
}: {
  outcome: Outcome;
  bad: Outcome;
  children: string;
}) {
  return (
    <li data-scored={outcome !== null && outcome === bad}>
      <span>{children}</span>
    </li>
  );
}

function Revealed({
  view,
  result,
  send,
}: { view: View; result: Result } & Pick<PhaseProps, 'send'>) {
  const names = useTeamNames();
  const { team } = result;
  const rival = rivalOf(team);
  const guessed = (draft: Result['ownGuess']) => (isComplete(draft) ? draft.join('-') : null);
  const host = view.players.find((p) => p.id === view.hostId);
  return (
    <>
      <Heading title={text.online.revealed(names[team], result.code.join('-'))} />
      <ClueList turn={result} />
      <ul className={s.outcomes}>
        <OutcomeRow outcome={result.own} bad="miss">
          {text.online.ownOutcome(names[team], result.own === 'hit', guessed(result.ownGuess))}
        </OutcomeRow>
        {rivalsGuess(view) && (
          <OutcomeRow outcome={result.rival} bad="hit">
            {text.online.rivalOutcome(
              names[rival],
              result.rival === 'hit',
              guessed(result.rivalGuess),
            )}
          </OutcomeRow>
        )}
      </ul>
      {view.hostId === view.you ? (
        <Button onClick={() => send({ type: 'next' })}>{text.online.next}</Button>
      ) : (
        <p className={ui.muted}>{text.online.nextBy(host?.name ?? '')}</p>
      )}
    </>
  );
}

interface OnlineRoundProps {
  view: View;
  chat: readonly ChatMessage[];
  timing: Timing;
  send: (message: ClientMessage) => boolean;
  onLeave: () => void;
}

/** Runda przez internet: pisanie tropów, odgadywanie obu układów i ich odsłonięcie. */
export function OnlineRound({ view, chat, timing, send, onLeave }: OnlineRoundProps) {
  const { phase, team, turns } = view;
  const target = phase === 'clues' ? team : view.active;
  const turn = turns?.[target];
  const result = view.results.at(-1);
  if (!turn) return null;

  let content: ReactNode;
  if (phase === 'reveal') content = result && <Revealed view={view} result={result} send={send} />;
  else if (phase === 'guess') content = <Guessing view={view} turn={turn} send={send} />;
  else content = <Writing view={view} turn={turn} send={send} timing={timing} />;

  return (
    <Screen team={team} wide>
      <div className={s.top}>
        <div>
          <TeamLabel team={team} />
          <span className={ui.muted}>{text.round(view.round)}</span>
        </div>
        <Clock timing={timing} />
        <Notebook view={view} timing={timing} start={target} />
      </div>
      <div className={s.columns}>
        <div>
          {content}
          {(target === team || view.results.some((r) => r.team === target)) && (
            <Archive team={target} view={view} />
          )}
        </div>
        <div>
          <Chat view={view} chat={chat} send={send} />
          <div className={ui.pair}>
            {TEAMS.map((t) => (
              <ScoreCard key={t} team={t} view={view} />
            ))}
          </div>
        </div>
      </div>
      <div className={ui.actions}>
        <ConfirmLink label={text.room.leave} ask={text.room.leaveGameAsk} onYes={onLeave} />
      </div>
    </Screen>
  );
}
