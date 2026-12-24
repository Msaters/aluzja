import type { Session } from '../game/session';
import { rules, text } from '../text';
import { Button, Heading, LinkButton, Screen, ui } from '../ui/ui';
import s from './Start.module.css';

interface StartProps {
  saved: Session | null;
  onNew: () => void;
  onResume: () => void;
  onHowTo: () => void;
}

export function Start({ saved, onNew, onResume, onHowTo }: StartProps) {
  const unfinished = saved && saved.step.kind !== 'finished' ? saved : null;
  return (
    <Screen>
      <header className={s.intro}>
        <h1 className={s.name}>{text.title}</h1>
        <p className={s.lead}>{text.lead}</p>
        <p className={ui.muted}>{text.startNote}</p>
      </header>
      <div className={ui.actions}>
        {unfinished && (
          <>
            <p className={ui.muted}>{text.resumeNote(unfinished.state.round)}</p>
            <Button onClick={onResume}>{text.resume}</Button>
          </>
        )}
        <Button ghost={unfinished !== null} onClick={onNew}>
          {text.newGame}
        </Button>
        <LinkButton onClick={onHowTo}>{text.howTo}</LinkButton>
      </div>
    </Screen>
  );
}

export function HowTo({ onBack }: { onBack: () => void }) {
  return (
    <Screen>
      <Heading title={text.howTo} />
      <dl className={s.rules}>
        {rules.map((rule) => (
          <div key={rule.title}>
            <dt>{rule.title}</dt>
            <dd>{rule.body}</dd>
          </div>
        ))}
      </dl>
      <div className={ui.actions}>
        <Button onClick={onBack}>{text.back}</Button>
      </div>
    </Screen>
  );
}
