import { rivalsGuess, type View } from '@przeciek/engine';
import { useWording } from '../ui/theme';
import { Button, ui } from '../ui/ui';
import { type MarkAction, Marks, nextLabel } from './Marks';

interface TurnEndProps {
  view: View;
  send: (action: MarkAction | { type: 'next' }) => void;
}

/** Zakończenie tury, gdy typów nie ma w aplikacji, więc nie ma też czego odsłaniać. */
export function TurnEnd({ view, send }: TurnEndProps) {
  const words = useWording();
  const turn = view.turns?.[view.active];
  const { scoring } = view.rules;
  if (!turn || scoring === 'guesses') return null;
  return (
    <>
      <p className={ui.muted}>{words.turnEnd[scoring]}</p>
      {scoring === 'marks' && (
        <Marks
          target={view.active}
          outcomes={turn.marks}
          withRival={rivalsGuess(view)}
          send={send}
        />
      )}
      <Button onClick={() => send({ type: 'next' })}>{nextLabel(view)}</Button>
    </>
  );
}
