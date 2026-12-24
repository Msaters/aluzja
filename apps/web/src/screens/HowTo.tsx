import { useState } from 'react';
import { text } from '../text';
import { useWording } from '../ui/theme';
import { LinkButton, Sheet } from '../ui/ui';
import { Entries } from './Entries';
import s from './HowTo.module.css';

/** Przycisk z zasadami dla nowych graczy. Na stronie startowej duży, gdzie indziej jako link. */
export function HowTo({ big }: { big?: boolean }) {
  const words = useWording();
  const [open, setOpen] = useState(false);
  return (
    <>
      {big ? (
        <button type="button" className={s.newcomer} onClick={() => setOpen(true)}>
          <span>{text.newHere}</span> <strong>{text.howTo}</strong>
        </button>
      ) : (
        <LinkButton onClick={() => setOpen(true)}>{text.howTo}</LinkButton>
      )}
      {open && (
        <Sheet title={text.howTo} onClose={() => setOpen(false)}>
          <ol className={s.steps}>
            {words.shortRules.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <h3 className={s.details}>{text.details}</h3>
          <Entries entries={words.rules} />
        </Sheet>
      )}
    </>
  );
}
