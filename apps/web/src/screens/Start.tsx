import type { Session } from '../game/session';
import { type GuideEntry, text } from '../text';
import { LookLink } from '../ui/LookSetting';
import { Button, Heading, LinkButton, Screen, ui } from '../ui/ui';
import { Entries } from './Entries';
import { HowTo } from './HowTo';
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
  /** `null`, gdy gra jest już zainstalowana albo nie da się jej zainstalować. */
  onInstall: (() => void) | null;
}

export function Start({ saved, seatIn, onNew, onReturn, onRoom, onResume, onInstall }: StartProps) {
  const unfinished = saved && saved.step.kind !== 'finished' ? saved : null;
  return (
    <Screen>
      <header className={s.intro}>
        <h1 className={s.name}>{text.title}</h1>
        <p className={s.lead}>{text.lead}</p>
        <p className={ui.muted}>{text.startNote}</p>
        <HowTo big />
      </header>
      <div className={ui.actions}>
        {unfinished && (
          <>
            <p className={ui.muted}>{text.resumeNote(unfinished.state.round)}</p>
            <Button onClick={onResume}>{text.resume}</Button>
          </>
        )}
        {seatIn && onRoom && <Button onClick={onReturn}>{text.room.comeBack(seatIn)}</Button>}
        <div className={s.doors}>
          <button type="button" onClick={onNew}>
            {text.newGame}
          </button>
          {onRoom && (
            <button type="button" onClick={onRoom}>
              {text.newRoom}
            </button>
          )}
        </div>
        <LookLink />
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
      <Entries entries={entries} />
      <div className={ui.actions}>
        <Button onClick={onBack}>{text.back}</Button>
      </div>
    </Screen>
  );
}
