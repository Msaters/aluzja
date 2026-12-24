import {
  isComplete,
  type Outcome,
  type Result,
  rivalOf,
  rivalsGuess,
  type TurnView,
  type View,
} from '@przeciek/engine';
import type { ChatMessage, ClientMessage } from '@przeciek/protocol';
import type { ReactNode } from 'react';
import { Board, type Slot } from '../screens/Board';
import { codeText, text } from '../text';
import { Icon, type IconName } from '../ui/Icon';
import { LookLink } from '../ui/LookSetting';
import { useLook } from '../ui/look';
import { useTeamNames, useWording } from '../ui/theme';
import { Button, ConfirmLink, ScoreLine, TeamLabel, ui } from '../ui/ui';
import { Archive, earlierClues } from './Archive';
import { Chat, ChatPeek } from './Chat';
import { Clock, type Timing } from './Clock';
import { ClueForm } from './ClueForm';
import { Notebook } from './Notebook';
import s from './OnlineRound.module.css';
import { Seats } from './Seats';

interface PhaseProps {
  view: View;
  turn: TurnView;
  send: (message: ClientMessage) => void;
}

/** Tytuł fazy z ikoną, a pod nim jedno zdanie, co teraz zrobić. */
function Title({
  icon,
  children,
  lead,
}: {
  icon: IconName;
  children: string;
  lead?: string | undefined;
}) {
  return (
    <header className={s.title}>
      <h1>
        <Icon name={icon} />
        <span>{children}</span>
      </h1>
      {lead && <p>{lead}</p>}
    </header>
  );
}

interface ClueListProps {
  turn: Pick<TurnView, 'code' | 'clues'>;
  topics?: readonly string[] | null;
}

/** Tropy przy cyfrach, o ile cyfry są już znane temu graczowi. */
function ClueList({ turn, topics }: ClueListProps) {
  return (
    <ol className={s.clues}>
      {turn.clues?.map((clue, i) => {
        const n = turn.code?.[i];
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: tropy mają stałe miejsca
          <li key={i} data-n={n}>
            <span className={s.digit}>{n ?? '?'}</span>
            <span className={s.clue}>
              <span>{clue ?? text.online.noClue}</span>
              {n && topics && <small>{topics[n - 1]}</small>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Writing({ view, turn, send, timing }: PhaseProps & { timing: Timing }) {
  const words = useWording();
  const { style } = useLook();
  const informer = view.players.find((p) => p.id === turn.informerId);
  if (informer?.id !== view.you)
    return (
      <>
        <Title icon="pencil" lead={turn.cluesReady ? words.waitForRivalClues : words.whileWriting}>
          {turn.cluesReady ? text.online.cluesSent : text.online.writes(informer?.name ?? '')}
        </Title>
        {style === 'stol' && (
          <div className={s.stage} data-part="stage" aria-hidden="true">
            <div className={s.backs}>
              <Icon name={words.plusIcon} />
              <Icon name={words.plusIcon} />
              <Icon name={words.plusIcon} />
            </div>
          </div>
        )}
      </>
    );
  if (turn.cluesReady || !turn.code)
    return (
      <>
        <Title icon="pencil" lead={words.waitForRivalClues}>
          {text.online.cluesSent}
        </Title>
        <div className={s.stage} data-part="stage">
          <ClueList turn={turn} topics={view.ownTopics} />
        </div>
      </>
    );
  return (
    <>
      <Title icon="pencil" lead={text.online.youWriteLead}>
        {text.online.youWrite}
      </Title>
      <div className={s.stage} data-part="stage">
        <ClueForm
          view={view}
          code={turn.code}
          timing={timing}
          onSubmit={(clues) => send({ type: 'submitClues', clues })}
        />
      </div>
    </>
  );
}

/** Czy gracz może teraz układać tropy na numerach. */
function canPlace(view: View, turn: TurnView): boolean {
  if (view.phase !== 'guess') return false;
  const own = view.active === view.team;
  if (own) return turn.informerId !== view.you && !turn.ownConfirmed;
  return rivalsGuess(view) && !turn.rivalConfirmed;
}

function Guessing({ view, turn, send }: PhaseProps) {
  const words = useWording();
  const names = useTeamNames();
  const target = view.active;
  const own = target === view.team;
  const topics = own ? view.ownTopics : null;

  if (own && turn.informerId === view.you)
    return (
      <>
        <Title icon="eye" lead={text.online.teamGuessesLead}>
          {words.teamGuesses}
        </Title>
        <div className={s.stage} data-part="stage">
          <ClueList turn={turn} topics={topics} />
        </div>
      </>
    );
  if (!own && !rivalsGuess(view))
    return (
      <>
        <Title icon="ear" lead={words.onlyRead(view.rules.rivalsFrom)}>
          {text.tableTitle(names[target])}
        </Title>
        <div className={s.stage} data-part="stage">
          <ClueList turn={turn} />
        </div>
      </>
    );
  const title = own ? text.online.guessOwn : words.intercept(names[target]);
  if (!canPlace(view, turn))
    return (
      <>
        <Title icon={own ? 'bulb' : 'ear'} lead={words.waitForGuess}>
          {title}
        </Title>
        <div className={s.stage} data-part="stage">
          <ClueList
            turn={{ clues: turn.clues, code: turn.draft as TurnView['code'] }}
            topics={topics}
          />
        </div>
      </>
    );
  const slots = [1, 2, 3, 4].map(
    (n): Slot => ({ topic: topics?.[n - 1] ?? null, earlier: earlierClues(view, target, n) }),
  );
  return (
    <>
      <Title
        icon={own ? 'bulb' : 'ear'}
        lead={own ? text.online.guessOwnLead : text.online.interceptLead}
      >
        {title}
      </Title>
      <Board
        key={`${view.round}-${target}`}
        draft={turn.draft}
        clues={turn.clues ?? []}
        slots={slots}
        onPick={(slot, value) => send({ type: 'select', target, slot, value })}
      >
        <Button
          disabled={!isComplete(turn.draft)}
          onClick={() => send({ type: 'confirm', target })}
        >
          {text.room.confirm}
        </Button>
      </Board>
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
  const words = useWording();
  return (
    <li data-scored={outcome !== null && outcome === bad}>
      {outcome === bad && <Icon name={bad === 'hit' ? words.plusIcon : 'cross'} />}
      <span>{children}</span>
    </li>
  );
}

function Revealed({
  view,
  result,
  send,
}: { view: View; result: Result } & Pick<PhaseProps, 'send'>) {
  const words = useWording();
  const names = useTeamNames();
  const { team } = result;
  const rival = rivalOf(team);
  const guessed = (draft: Result['ownGuess']) => (isComplete(draft) ? codeText(draft) : null);
  const host = view.players.find((p) => p.id === view.hostId);
  return (
    <>
      <Title icon={words.plusIcon} lead={words.story(result.own === 'hit', result.rival === 'hit')}>
        {text.online.revealed(names[team], result.code.join('-'))}
      </Title>
      <div className={s.stage} data-part="stage">
        <ClueList turn={result} topics={team === view.team ? view.ownTopics : null} />
        <ul className={s.outcomes}>
          <OutcomeRow outcome={result.own} bad="miss">
            {words.ownOutcome(names[team], result.own === 'hit', guessed(result.ownGuess))}
          </OutcomeRow>
          {rivalsGuess(view) && (
            <OutcomeRow outcome={result.rival} bad="hit">
              {words.rivalOutcome(names[rival], result.rival === 'hit', guessed(result.rivalGuess))}
            </OutcomeRow>
          )}
        </ul>
        {view.hostId === view.you ? (
          <Button onClick={() => send({ type: 'next' })}>{text.online.next}</Button>
        ) : (
          <p className={ui.muted}>{text.online.nextBy(host?.name ?? '')}</p>
        )}
      </div>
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
  const { style } = useLook();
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
    <main className={s.round} data-team={team} data-target={target} data-phase={phase}>
      <div className={s.top}>
        <div className={s.who}>
          <TeamLabel team={team} />
          <span>{text.round(view.round)}</span>
        </div>
        <ScoreLine view={view} />
        <Clock timing={timing} />
        <Notebook view={view} timing={timing} start={target} />
      </div>
      <ChatPeek view={view} chat={chat} />
      {style === 'stol' && <Seats view={view} side="rival" />}
      {content}
      {!canPlace(view, turn) && (
        <div className={s.archive}>
          <Archive team={target} view={view} />
        </div>
      )}
      {style === 'stol' && <Seats view={view} side="own" />}
      <div className={s.talk}>
        <Chat view={view} chat={chat} send={send} />
        <div className={s.leave}>
          <LookLink />
          <ConfirmLink label={text.room.leave} ask={text.room.leaveGameAsk} onYes={onLeave} />
        </div>
      </div>
    </main>
  );
}
