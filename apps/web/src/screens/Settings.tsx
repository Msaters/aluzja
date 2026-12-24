import { type Limits, MAX_LIMIT, MIN_LIMIT } from '@przeciek/engine';
import { useState } from 'react';
import { text } from '../text';
import { Button, Digits, Heading, LinkButton, Screen, ui } from '../ui/ui';

const OPTIONS = Array.from({ length: MAX_LIMIT - MIN_LIMIT + 1 }, (_, i) => MIN_LIMIT + i);

interface SettingsProps {
  initial: Limits;
  onStart: (limits: Limits) => void;
  onBack: () => void;
}

/** Ile przecieków wygrywa i ile wpadek przegrywa. Wybór dotyczy całej partii i rewanży. */
export function Settings({ initial, onStart, onBack }: SettingsProps) {
  const [limits, setLimits] = useState(initial);
  return (
    <Screen>
      <Heading title={text.settingsTitle}>{text.settingsLead}</Heading>
      {(['leaks', 'slips'] as const).map((kind) => (
        <section key={kind} className={ui.setting} aria-label={text.limit[kind]}>
          <h2>{text.limit[kind]}</h2>
          <p className={ui.muted}>{text.limitNote[kind]}</p>
          <Digits
            options={OPTIONS}
            value={limits[kind]}
            label={(n) => `${text.limit[kind]}: ${n}`}
            onPick={(n) => setLimits({ ...limits, [kind]: n })}
          />
        </section>
      ))}
      <div className={ui.actions}>
        <Button onClick={() => onStart(limits)}>{text.startGame}</Button>
        <LinkButton onClick={onBack}>{text.back}</LinkButton>
      </div>
    </Screen>
  );
}
