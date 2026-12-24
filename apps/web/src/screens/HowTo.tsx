import { type ReactNode, useState } from 'react';
import { text } from '../text';
import { useWording } from '../ui/theme';
import { LinkButton, Sheet } from '../ui/ui';
import { Entries } from './Entries';
import s from './HowTo.module.css';

/** Zasady w oknie. Otwiera je link albo przycisk podany w `trigger`. */
export function HowTo({ trigger }: { trigger?: (open: () => void) => ReactNode }) {
  const words = useWording();
  const [open, setOpen] = useState(false);
  return (
    <>
      {trigger ? (
        trigger(() => setOpen(true))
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
