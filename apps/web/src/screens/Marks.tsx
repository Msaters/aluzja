import {
  type Outcome,
  type Outcomes,
  rivalOf,
  type Team,
  type View,
  verdict,
} from '@przeciek/engine';
import { text } from '../text';
import { teamNamesOf } from '../themes';
import { useTeamNames, useWording } from '../ui/theme';
import s from './Marks.module.css';

/** Poprawka wyniku jednego układu. */
export interface MarkAction {
  type: 'mark';
  target: Team;
  field: 'own' | 'rival';
  value: Outcome;
}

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

interface MarksProps {
  /** Redakcja, której układ odgadywano. */
  target: Team;
  outcomes: Outcomes;
  withRival: boolean;
  /** Typy wpisane w aplikacji, jeśli to ona liczy punkty. */
  guesses?: { own: string | null; rival: string | null };
  send: (action: MarkAction) => void;
}

/** Wpadka i przeciek do zaznaczenia jednym dotknięciem. */
export function Marks({ target, outcomes: { own, rival }, withRival, guesses, send }: MarksProps) {
  const words = useWording();
  const names = useTeamNames();
  const note = (base: string, guess?: string | null) =>
    guess ? `${base}, ${text.guessed(guess)}` : base;
  return (
    <div className={s.marks}>
      <Mark
        on={own === 'miss'}
        label={words.slip(names[target])}
        note={note(words.slipNote, guesses?.own)}
        onToggle={() =>
          send({ type: 'mark', target, field: 'own', value: own === 'miss' ? 'hit' : 'miss' })
        }
      />
      {withRival && (
        <Mark
          on={rival === 'hit'}
          label={words.leak(names[rivalOf(target)])}
          note={note(text.leakNote, guesses?.rival)}
          onToggle={() =>
            send({ type: 'mark', target, field: 'rival', value: rival === 'hit' ? 'miss' : 'hit' })
          }
        />
      )}
    </div>
  );
}

/** Dokąd prowadzi zakończenie tury, z uwzględnieniem zaznaczonych już punktów. */
export function nextLabel({ active, score, round, rules, teamNames }: View): string {
  if (active === 'morning') return text.nextTurn(teamNamesOf(teamNames, rules.theme).evening);
  const outcome = verdict(score, round, rules);
  if (outcome === 'continue') return text.nextRound;
  return outcome === 'tiebreak' ? text.toTiebreak : text.endGame;
}
