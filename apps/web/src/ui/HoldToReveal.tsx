import { type ReactNode, useEffect, useRef, useState } from 'react';
import { play } from '../sound/player';
import { text } from '../text';
import { Icon } from './Icon';
import { ui } from './ui';

const FIELDS = [1, 2, 3, 4];

interface HoldToRevealProps {
  /** Ile pól ma sekret: cztery hasła albo trzy numery. */
  count: 3 | 4;
  onSeen?: () => void;
  children: ReactNode;
}

/**
 * Pokazuje sekret podczas trzymania dużego przycisku albo, po kliknięciu w zasłonę, aż do
 * następnego kliknięcia. Poza tym sekretu nie ma nawet w drzewie strony. W obu przypadkach znika,
 * gdy strona traci fokus albo gaśnie ekran.
 */
export function HoldToReveal({ count, onSeen, children }: HoldToRevealProps) {
  const [shown, setShown] = useState<'held' | 'pinned' | null>(null);
  const main = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!shown) return;
    const cover = () => setShown(null);
    window.addEventListener('blur', cover);
    window.addEventListener('pagehide', cover);
    document.addEventListener('visibilitychange', cover);
    return () => {
      window.removeEventListener('blur', cover);
      window.removeEventListener('pagehide', cover);
      document.removeEventListener('visibilitychange', cover);
    };
  }, [shown]);

  // Gdy strona sama zasłania sekret, bo ktoś z niej wyszedł, nic nie gra.
  const wasShown = useRef(false);
  useEffect(() => {
    if (wasShown.current === (shown !== null)) return;
    wasShown.current = shown !== null;
    if (shown) play('reveal');
    else if (document.hasFocus()) play('cover');
  }, [shown]);

  const show = (how: 'held' | 'pinned') => {
    setShown(how);
    onSeen?.();
  };
  const cover = () => setShown(null);
  // Puszczenie przycisku kończy tylko trzymanie, nie odsłonięcie na dłużej.
  const release = () => setShown((now) => (now === 'held' ? null : now));
  const isPressKey = (key: string) => key === ' ' || key === 'Enter';

  return (
    <div className={ui.hold}>
      <div className={ui.secret} aria-live="polite">
        {shown ? (
          children
        ) : (
          <div className={ui.covered}>
            <ol className={ui.list} data-what={count === 4 ? 'topics' : 'code'} aria-hidden="true">
              {FIELDS.slice(0, count).map((n) => (
                <li key={n} data-n={count === 4 ? n : undefined} />
              ))}
            </ol>
            <button
              type="button"
              data-sound="own"
              className={ui.pin}
              onClick={() => {
                show('pinned');
                // Ten przycisk zaraz zniknie, więc klawiatura przechodzi na ten, który zasłania.
                main.current?.focus();
              }}
            >
              <Icon name="eye" />
              {text.pin}
            </button>
          </div>
        )}
      </div>
      <button
        ref={main}
        type="button"
        data-sound="own"
        className={`${ui.button} ${ui.holdButton}`}
        aria-pressed={shown !== null}
        onPointerDown={(e) => {
          if (e.button !== 0 || shown === 'pinned') return;
          e.currentTarget.setPointerCapture(e.pointerId);
          show('held');
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onClick={() => shown === 'pinned' && cover()}
        onKeyDown={(e) => {
          if (!isPressKey(e.key)) return;
          e.preventDefault();
          if (e.repeat) return;
          if (shown === 'pinned') cover();
          else show('held');
        }}
        onKeyUp={(e) => isPressKey(e.key) && release()}
        onBlur={release}
        onContextMenu={(e) => e.preventDefault()}
      >
        {shown === 'pinned' && <Icon name="hidden" />}
        {shown === 'pinned' ? text.pinned : shown ? text.holding : text.hold}
      </button>
    </div>
  );
}
