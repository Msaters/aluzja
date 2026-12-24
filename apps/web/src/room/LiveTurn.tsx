import { isComplete, rivalsGuess, TEAMS, type View } from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { useState } from 'react';
import { Picker } from '../screens/Guess';
import { History } from '../screens/Table';
import { text } from '../text';
import { HoldToReveal } from '../ui/HoldToReveal';
import { SecretList } from '../ui/SecretList';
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
import s from './room.module.css';

interface LiveTurnProps {
  view: View;
  send: (message: ClientMessage) => void;
  onLeave: () => void;
}

/** Trwająca tura na własnym telefonie gracza albo całej redakcji. */
export function LiveTurn({ view, send, onLeave }: LiveTurnProps) {
  // Partia zaczyna się od tematów, a potem można do nich wrócić w każdej chwili.
  const [topicsOpen, setTopicsOpen] = useState(true);
  const { team, active: target, turns, rules } = view;
  const turn = turns?.[target];
  if (!turn) return null;

  if (topicsOpen)
    return (
      <Screen team={team}>
        <Heading title={text.room.topics(team)}>{text.room.topicsLead}</Heading>
        <HoldToReveal>
          <SecretList what="topics" team={team} view={view} />
        </HoldToReveal>
        <Button onClick={() => setTopicsOpen(false)}>{text.room.toGame}</Button>
      </Screen>
    );

  const own = team === target;
  const informer = view.players.find((p) => p.id === turn.informerId);
  const isInformer = informer?.id === view.you;
  const both = rivalsGuess(view);

  const picks = rules.scoring === 'guesses' && informer !== undefined && (own || both);
  const confirmed = own ? turn.ownConfirmed : turn.rivalConfirmed;
  const missing =
    rules.scoring === 'guesses' && (!turn.ownConfirmed || (both && !turn.rivalConfirmed));

  const lead = own
    ? !informer
      ? text.room.needInformer
      : isInformer
        ? rules.numbersOnly
          ? text.codeLeadNumbers
          : text.codeLead
        : text.room.informerIs(informer.name)
    : both
      ? text.room.rivalsTurn
      : text.room.rivalsTurnListen;

  return (
    <Screen team={team}>
      <div className={s.top}>
        <span>{text.round(view.round)}</span>
        <TeamLabel team={team} />
      </div>
      <Heading title={own ? text.room.ownTurn : text.room.turnOf(target)}>{lead}</Heading>
      {isInformer && (
        <HoldToReveal>
          <SecretList what="code" team={target} view={view} />
        </HoldToReveal>
      )}
      {picks &&
        (confirmed ? (
          <p className={ui.muted}>{missing ? text.room.waitForRivals : text.tableReady}</p>
        ) : (
          <section className={s.guess} aria-label={text.codeOf(target)}>
            <p className={ui.muted}>{own ? text.guessOwn : text.guessRival}</p>
            <Picker
              draft={turn.draft}
              onPick={(slot, value) => send({ type: 'select', target, slot, value })}
            />
            <Button
              disabled={!isComplete(turn.draft)}
              onClick={() => send({ type: 'confirm', target })}
            >
              {text.room.confirm}
            </Button>
          </section>
        ))}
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
        {isInformer && (
          <Button ghost={missing} onClick={() => send({ type: 'reveal' })}>
            {missing ? text.room.revealAnyway : text.reveal}
          </Button>
        )}
        <Button ghost onClick={() => setTopicsOpen(true)}>
          {text.room.ourTopics}
        </Button>
        {own && informer && !isInformer && (
          <LinkButton onClick={() => send({ type: 'claimInformer' })}>
            {text.room.takeOver}
          </LinkButton>
        )}
        <ConfirmLink label={text.room.leave} ask={text.room.leaveGameAsk} onYes={onLeave} />
      </div>
    </Screen>
  );
}
