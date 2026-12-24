import {
  isComplete,
  type Outcome,
  type Result as RoundResult,
  rivalOf,
  rivalsGuess,
  TEAMS,
  type Team,
  type View,
  verdict,
} from '@przeciek/engine';
import { text } from '../text';
import { Button, Heading, ScoreCard, Screen, TeamLabel, ui } from '../ui/ui';
import s from './Result.module.css';

interface MarkProps {
  on: boolean;
  label: string;
  note: string;
  onToggle: () => void;
}

function Mark({ on, label, note, onToggle }: MarkProps) {
  return (
    <button type="button" className={s.mark} aria-pressed={on} onClick={onToggle}>
      <svg width="28" height="28" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M4 10.5l4 4 8-9"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>
        <strong>{label}</strong>
        <small>{note}</small>
      </span>
    </button>
  );
}

interface TeamResultProps {
  result: RoundResult;
  scored: boolean;
  withRival: boolean;
  send: (action: ResultAction) => void;
}

/** Ruchy z tego ekranu. Te same w grze na jednym urządzeniu i przez sieć. */
export type ResultAction =
  | { type: 'mark'; target: Team; field: 'own' | 'rival'; value: Outcome }
  | { type: 'next' }
  | { type: 'finish' };

function TeamResult({ result, scored, withRival, send }: TeamResultProps) {
  const { team, own, rival, ownGuess, rivalGuess } = result;
  const note = (base: string, guess: RoundResult['ownGuess']) =>
    isComplete(guess) ? `${base}, ${text.guessed(guess.join('-'))}` : base;
  return (
    <section className={`${ui.card} ${s.team}`} data-team={team} aria-label={text.codeOf(team)}>
      <div className={s.top}>
        <TeamLabel team={team} />
        <span className={s.code}>{result.code.join('-')}</span>
      </div>
      {scored && (
        <Mark
          on={own === 'miss'}
          label={text.slip(team)}
          note={note(text.slipNote, ownGuess)}
          onToggle={() =>
            send({
              type: 'mark',
              target: team,
              field: 'own',
              value: own === 'miss' ? 'hit' : 'miss',
            })
          }
        />
      )}
      {scored && withRival && (
        <Mark
          on={rival === 'hit'}
          label={text.leak(rivalOf(team))}
          note={note(text.leakNote, rivalGuess)}
          onToggle={() =>
            send({
              type: 'mark',
              target: team,
              field: 'rival',
              value: rival === 'hit' ? 'miss' : 'hit',
            })
          }
        />
      )}
    </section>
  );
}

interface ResultProps {
  view: View;
  send: (action: ResultAction) => void;
}

export function Result({ view, send }: ResultProps) {
  const result = view.results.at(-1);
  const scored = view.rules.scoring !== 'none';
  const outcome = verdict(view.results, view.round, view.rules);
  const label =
    result?.team === 'morning'
      ? text.nextTurn('evening')
      : outcome === 'continue'
        ? text.nextRound
        : outcome === 'tiebreak'
          ? text.toTiebreak
          : text.endGame;
  return (
    <Screen>
      <span>{text.round(view.round)}</span>
      <Heading title={text.resultTitle}>{text.resultLead[view.rules.scoring]}</Heading>
      {result && (
        <TeamResult result={result} scored={scored} withRival={rivalsGuess(view)} send={send} />
      )}
      {scored && (
        <div className={ui.pair}>
          {TEAMS.map((team) => (
            <ScoreCard key={team} team={team} view={view} />
          ))}
        </div>
      )}
      <div className={ui.actions}>
        <Button onClick={() => send({ type: 'next' })}>{label}</Button>
        {!scored && (
          <Button ghost onClick={() => send({ type: 'finish' })}>
            {text.endGame}
          </Button>
        )}
      </div>
    </Screen>
  );
}
