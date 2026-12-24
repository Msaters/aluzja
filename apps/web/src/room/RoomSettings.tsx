import type { View } from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { useState } from 'react';
import { RulesForm } from '../screens/Settings';
import { text } from '../text';
import { Button, Heading, Screen, ui } from '../ui/ui';
import { TimerSetting } from './TimerSetting';

interface RoomSettingsProps {
  view: View;
  send: (message: ClientMessage) => boolean;
  onDone: () => void;
}

/** Ustawienia zmienia gospodarz, a pozostali od razu widzą skutek. */
export function RoomSettings({ view, send, onDone }: RoomSettingsProps) {
  // Zasady idą na serwer w całości, więc kolejna zmiana wychodzi od poprzedniej, a nie od widoku,
  // który jeszcze nie wrócił.
  const [rules, setRules] = useState(view.rules);
  return (
    <Screen>
      <Heading title={text.settingsTitle} />
      <RulesForm
        rules={rules}
        online={view.mode === 'online'}
        onChange={(next) => {
          if (send({ type: 'setRules', rules: next })) setRules(next);
        }}
      />
      {/* Przez internet czas wybiera się od razu w lobby. */}
      {view.phase === 'lobby' && view.mode === 'live' && <TimerSetting view={view} send={send} />}
      <div className={ui.actions}>
        <Button onClick={onDone}>{text.room.done}</Button>
      </div>
    </Screen>
  );
}
