import { rivalsGuess, speakerOf, TEAMS, type View } from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { useState } from 'react';
import { Board } from '../screens/Board';
import { History } from '../screens/Table';
import { TurnEnd } from '../screens/TurnEnd';
import { text } from '../text';
import { HoldToReveal } from '../ui/HoldToReveal';
import { LookLink } from '../ui/LookSetting';
import { SecretList } from '../ui/SecretList';
import { useTeamNames, useWording } from '../ui/theme';
import {
  Button,
  ConfirmLink,
  Heading,
  LinkButton,
  ScoreCard,
  Screen,
  TeamLabel,
  ui,
} from '../ui/ui';
import { Clock, type Timing } from './Clock';
import { RoomSettings } from './RoomSettings';
import s from './room.module.css';

interface LiveTurnProps {
  view: View;
  timing: Timing;
  send: (message: ClientMessage) => boolean;
  onLeave: () => void;
}

/** Trwająca tura na własnym telefonie gracza albo całej redakcji. */
export function LiveTurn({ view, timing, send, onLeave }: LiveTurnProps) {
  const words = useWording();
  const names = useTeamNames();
  // Partia zaczyna się od tematów, a potem można do nich wrócić w każdej chwili.
  const [open, setOpen] = useState<'topics' | 'settings' | null>(
    view.results.length === 0 ? 'topics' : null,
  );
  const { team, active: target, turns, rules } = view;
  const turn = turns?.[target];
  if (!turn) return null;

  if (open === 'settings' && view.hostId === view.you)
    return <RoomSettings view={view} send={send} onDone={() => setOpen(null)} />;
  if (open === 'topics')
    return (
      <Screen team={team} split>
        <Heading title={text.room.topics(names[team])}>{text.room.topicsLead}</Heading>
        <HoldToReveal count={4}>
          <SecretList what="topics" team={team} view={view} />
        </HoldToReveal>
        <Button onClick={() => setOpen(null)}>{text.room.toGame}</Button>
      </Screen>
    );

  const own = team === target;
  const informer = view.players.find((p) => p.id === turn.informerId);
  const speaker = speakerOf(view.players, target, view.round);
  const isInformer = informer?.id === view.you;
  const both = rivalsGuess(view);

  const counted = rules.scoring === 'guesses';
  const picks = counted && informer !== undefined && (own || both);
  const confirmed = own ? turn.ownConfirmed : turn.rivalConfirmed;
  const missing = counted && (!turn.ownConfirmed || (both && !turn.rivalConfirmed));

  const lead = own
    ? !informer
      ? speaker
        ? text.room.nowSpeaks(speaker)
        : text.room.needInformer
      : isInformer
        ? rules.numbersOnly
          ? text.codeLeadNumbers
          : text.codeLead
        : text.room.informerIs(speaker ?? informer.name)
    : both
      ? text.room.rivalsTurn
      : text.room.rivalsTurnListen;

  const guess =
    picks &&
    (confirmed ? (
      <p className={ui.muted}>{missing ? words.waitForGuess : text.tableReady}</p>
    ) : (
      <section className={s.guess} aria-label={text.codeOf(names[target])}>
        <p className={ui.muted}>{own ? words.guessOwn : text.guessRival}</p>
        <Board
          key={`${view.round}-${target}`}
          draft={turn.draft}
          onPick={(slot, value) => send({ type: 'select', target, slot, value })}
          confirmLabel={text.room.confirm}
          onConfirm={() => send({ type: 'confirm', target })}
        />
      </section>
    ));

  return (
    <Screen team={team} wide>
      <div className={`${ui.columns} ${ui.roomy}`}>
        <div className={ui.column}>
          <div className={s.top}>
            <span>{text.round(view.round)}</span>
            <Clock timing={timing} />
            <TeamLabel team={team} />
          </div>
          <Heading title={own ? text.room.ownTurn : text.room.turnOf(names[target])}>
            {lead}
          </Heading>
          {isInformer && (
            <HoldToReveal key={`${view.round}-${target}`} count={3}>
              <SecretList what="code" team={target} view={view} />
            </HoldToReveal>
          )}
          {!isInformer && guess}
        </div>
        <div className={ui.column}>
          {/* Nad typem podpowiadającego jest już zasłonięty układ, więc typ idzie do drugiej kolumny. */}
          {isInformer && guess}
          {rules.scoring !== 'none' && (
            <div className={ui.pair}>
              {TEAMS.map((t) => (
                <ScoreCard key={t} team={t} view={view} />
              ))}
            </div>
          )}
          {view.results.length > 0 && <History results={view.results} />}
          <div className={ui.actions}>
            {own && !informer && (
              <Button onClick={() => send({ type: 'claimInformer' })}>{text.room.claim}</Button>
            )}
            {informer && !counted && !isInformer && (
              <p className={ui.muted}>
                {rules.scoring === 'marks' ? words.informerMarks : words.informerEnds}
              </p>
            )}
            {isInformer && !counted && <TurnEnd view={view} send={send} />}
            {isInformer && counted && (
              <Button ghost={missing} onClick={() => send({ type: 'reveal' })}>
                {missing ? text.room.revealAnyway : text.reveal}
              </Button>
            )}
            <div className={s.start}>
              <Button ghost onClick={() => setOpen('topics')}>
                {text.room.ourTopics}
              </Button>
              {view.hostId === view.you && (
                <Button ghost onClick={() => setOpen('settings')}>
                  {text.settingsTitle}
                </Button>
              )}
            </div>
            {own && informer && !isInformer && (
              <LinkButton onClick={() => send({ type: 'claimInformer' })}>
                {text.room.takeOver}
              </LinkButton>
            )}
            <div className={ui.links}>
              <LookLink />
              <ConfirmLink label={text.room.leave} ask={text.room.leaveGameAsk} onYes={onLeave} />
            </div>
          </div>
        </div>
      </div>
    </Screen>
  );
}
