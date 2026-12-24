import {
  isComplete,
  type Outcome,
  type Result,
  rivalOf,
  rivalsGuess,
  type View,
} from '@przeciek/engine';
import { codeText, text } from '../text';
import { Icon } from '../ui/Icon';
import { useTeamNames, useWording } from '../ui/theme';
import s from './Outcomes.module.css';

export const guessed = (draft: Result['ownGuess']) => (isComplete(draft) ? codeText(draft) : null);

interface RowProps {
  outcome: Outcome;
  /** Wynik, za który jest punkt: wpadka własnej redakcji albo przeciek dla rywali. */
  scores: Outcome;
  children: string;
}

function Row({ outcome, scores, children }: RowProps) {
  const words = useWording();
  const scored = outcome === scores;
  return (
    <li data-scored={scored}>
      {scored && <Icon name={scores === 'hit' ? words.plusIcon : 'cross'} />}
      <span>{children}</span>
    </li>
  );
}

/** Co wyszło z typów obu redakcji i kto dostał za to punkt. */
export function Outcomes({ view, result }: { view: View; result: Result }) {
  const words = useWording();
  const names = useTeamNames();
  const { team, own, rival } = result;
  const [ownName, rivalName] = [names[team], names[rivalOf(team)]];
  return (
    <ul className={s.outcomes} data-part="outcomes">
      <Row outcome={own} scores="miss">
        {own
          ? words.ownOutcome(ownName, own === 'hit', guessed(result.ownGuess))
          : text.noGuess(ownName)}
      </Row>
      {rivalsGuess(view) && (
        <Row outcome={rival} scores="hit">
          {rival
            ? words.rivalOutcome(rivalName, rival === 'hit', guessed(result.rivalGuess))
            : text.noGuess(rivalName)}
        </Row>
      )}
    </ul>
  );
}
