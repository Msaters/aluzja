import type { Session } from '../game/session';
import { type GuideEntry, text } from '../text';
import { Button, Heading, LinkButton, Screen, ui } from '../ui/ui';
import s from './Start.module.css';

interface StartProps {
  saved: Session | null;
  /** Kod pokoju, w którym czeka miejsce gracza. */
  seatIn: string | null;
  onNew: () => void;
  onReturn: () => void;
  /** `null`, gdy strona działa bez serwera. */
  onRoom: (() => void) | null;
  onResume: () => void;
  onHowTo: () => void;
  /** `null`, gdy gra jest już zainstalowana albo nie da się jej zainstalować. */
  onInstall: (() => void) | null;
}

export function Start({
  saved,
  seatIn,
  onNew,
  onReturn,
  onRoom,
  onResume,
  onHowTo,
  onInstall,
}: StartProps) {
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
        {seatIn && onRoom && <Button onClick={onReturn}>{text.room.comeBack(seatIn)}</Button>}
        <Button ghost={unfinished !== null || seatIn !== null} onClick={onNew}>
          {text.newGame}
        </Button>
        {onRoom && (
          <Button ghost onClick={onRoom}>
            {text.newRoom}
          </Button>
        )}
        <LinkButton onClick={onHowTo}>{text.howTo}</LinkButton>
        {onInstall && <LinkButton onClick={onInstall}>{text.install}</LinkButton>}
      </div>
    </Screen>
  );
}

interface GuideProps {
  title: string;
  entries: readonly GuideEntry[];
  onBack: () => void;
}

export function Guide({ title, entries, onBack }: GuideProps) {
  return (
    <Screen>
      <Heading title={title} />
      <dl className={s.rules}>
        {entries.map((entry) => (
          <div key={entry.title}>
            <dt>{entry.title}</dt>
            <dd>{entry.body}</dd>
          </div>
        ))}
      </dl>
      <div className={ui.actions}>
        <Button onClick={onBack}>{text.back}</Button>
      </div>
    </Screen>
  );
}
