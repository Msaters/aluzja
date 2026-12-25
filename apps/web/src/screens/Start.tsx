import { type ReactNode, useState } from 'react';
import type { Session } from '../game/session';
import { type GuideEntry, text } from '../text';
import { Ask, Tool } from '../ui/GameBar';
import { Icon, type IconName } from '../ui/Icon';
import { LookSetting, ModeSwitch } from '../ui/LookSetting';
import { SoundSetting } from '../ui/SoundSetting';
import { Button, Heading, Screen, Sheet, ui } from '../ui/ui';
import { Entries } from './Entries';
import { HowTo } from './HowTo';
import s from './Start.module.css';

interface TileProps {
  n: number;
  icon: IconName;
  onClick: () => void;
  children: ReactNode;
}

/** Te same cztery pola co w grze: kolory w Skupieniu, a karty na Stole. */
function Tile({ n, icon, onClick, children }: TileProps) {
  return (
    <button type="button" className={s.tile} data-n={n} onClick={onClick}>
      <Icon name={icon} />
      <span>{children}</span>
    </button>
  );
}

/** Zainstalowaną grę otwiera zwykły link, bo tylko jego przejmuje okno gry. */
export type InstallLink = { label: string } & ({ href: string } | { onClick: () => void });

interface StartProps {
  saved: Session | null;
  /** Kod pokoju, w którym czeka miejsce gracza. */
  seatIn: string | null;
  onNew: () => void;
  onReturn: () => void;
  /** `null`, gdy strona działa bez serwera. */
  onRoom: (() => void) | null;
  onResume: () => void;
  onAbandon: () => void;
  /** `null`, gdy gra działa już we własnym oknie albo nie da się jej zainstalować. */
  install: InstallLink | null;
}

export function Start({
  saved,
  seatIn,
  onNew,
  onReturn,
  onRoom,
  onResume,
  onAbandon,
  install,
}: StartProps) {
  const [options, setOptions] = useState(false);
  const [abandoning, setAbandoning] = useState(false);
  const unfinished = saved && saved.step.kind !== 'finished' ? saved : null;
  return (
    <main className={s.start}>
      <header className={s.intro}>
        <div className={s.mode}>
          <ModeSwitch />
        </div>
        <h1 className={s.name}>{text.title}</h1>
        <p className={s.lead}>{text.lead}</p>
        <p className={ui.muted}>{text.startNote}</p>
        {(unfinished || (seatIn && onRoom)) && (
          <div className={s.back}>
            {unfinished && (
              <>
                <div className={s.saved}>
                  <p className={ui.muted}>{text.resumeNote(unfinished.state.round)}</p>
                  <Tool icon="trash" label={text.abandon} onClick={() => setAbandoning(true)} />
                </div>
                <Button onClick={onResume}>{text.resume}</Button>
                {abandoning && (
                  <Ask
                    {...text.abandonAsk}
                    onYes={() => {
                      setAbandoning(false);
                      onAbandon();
                    }}
                    onNo={() => setAbandoning(false)}
                  />
                )}
              </>
            )}
            {seatIn && onRoom && <Button onClick={onReturn}>{text.room.comeBack(seatIn)}</Button>}
          </div>
        )}
        {install &&
          ('href' in install ? (
            <a className={s.install} href={install.href} target="_blank" rel="noopener">
              {install.label}
            </a>
          ) : (
            <button type="button" className={s.install} onClick={install.onClick}>
              {install.label}
            </button>
          ))}
      </header>
      <div className={s.table}>
        <div className={s.tiles}>
          <Tile n={1} icon="phone" onClick={onNew}>
            {text.newGame}
          </Tile>
          {onRoom && (
            <Tile n={2} icon="devices" onClick={onRoom}>
              {text.newRoom}
            </Tile>
          )}
          <HowTo
            trigger={(open) => (
              <Tile n={3} icon="question" onClick={open}>
                <small>{text.newHere}</small> {text.howTo}
              </Tile>
            )}
          />
          <Tile n={4} icon="palette" onClick={() => setOptions(true)}>
            <small>{text.optionsNote}</small> {text.options}
          </Tile>
          {options && (
            <Sheet title={text.options} onClose={() => setOptions(false)}>
              <div className={s.options}>
                <LookSetting chat={onRoom !== null} />
                <SoundSetting />
              </div>
            </Sheet>
          )}
        </div>
      </div>
    </main>
  );
}

interface GuideProps {
  title: string;
  entries: readonly GuideEntry[];
  onBack: () => void;
  children?: ReactNode;
}

export function Guide({ title, entries, onBack, children }: GuideProps) {
  return (
    <Screen>
      <Heading title={title} />
      {children}
      <Entries entries={entries} />
      <div className={ui.actions}>
        <Button onClick={onBack}>{text.back}</Button>
      </div>
    </Screen>
  );
}
