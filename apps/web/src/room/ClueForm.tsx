import { type Code, checkClues, MAX_CLUE_LENGTH, type View } from '@przeciek/engine';
import { type SyntheticEvent, useEffect, useState } from 'react';
import { text } from '../text';
import { Button, ui } from '../ui/ui';
import { earlierClues } from './Archive';
import { type Timing, useSecondsLeft } from './Clock';
import s from './room.module.css';

interface ClueFormProps {
  view: View;
  code: Code;
  timing: Timing;
  onSubmit: (clues: string[]) => void;
}

/** Trzy tropy informatora, po jednym do każdej cyfry układu. */
export function ClueForm({ view, code, timing, onSubmit }: ClueFormProps) {
  const [clues, setClues] = useState(['', '', '']);
  const [problem, setProblem] = useState<string | null>(null);
  const earlier = view.results
    .filter((r) => r.team === view.team)
    .flatMap((r) => r.clues ?? [])
    .filter((c) => c !== null);
  const error = checkClues(clues, view.ownTopics ?? [], earlier);

  // Gotowe tropy nie przepadają, gdy informator nie zdąży kliknąć.
  const lastMoment = (useSecondsLeft(timing) ?? Number.POSITIVE_INFINITY) <= 1;
  // biome-ignore lint/correctness/useExhaustiveDependencies: liczy się tylko sama ostatnia chwila
  useEffect(() => {
    if (lastMoment && !error) onSubmit(clues);
  }, [lastMoment]);

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    setProblem(error && (text.online.clueProblems[error] ?? null));
    if (!error) onSubmit(clues);
  };
  return (
    <form className={`${ui.form} ${s.writing}`} onSubmit={submit}>
      {code.map((n, i) => (
        <label key={n} className={s.clue} data-n={n}>
          <span className={s.digit}>{n}</span>
          <span className={s.topic}>
            <strong>{view.ownTopics?.[n - 1]}</strong>
            {earlierClues(view, view.team, n) && <small>{earlierClues(view, view.team, n)}</small>}
          </span>
          <input
            value={clues[i]}
            maxLength={MAX_CLUE_LENGTH}
            autoComplete="off"
            aria-label={text.online.clueFor(n)}
            placeholder={text.online.clueFor(n)}
            onChange={(e) => setClues(clues.map((c, j) => (i === j ? e.target.value : c)))}
          />
        </label>
      ))}
      {problem && (
        <p className={ui.problem} role="alert">
          {problem}
        </p>
      )}
      <Button type="submit">{text.online.sendClues}</Button>
    </form>
  );
}
