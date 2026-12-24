import type { Theme, View } from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { useState } from 'react';
import { RulesForm } from '../screens/Settings';
import { text } from '../text';
import { ActionBar, Button, Group, Heading, Screen, ui } from '../ui/ui';
import { TimerSetting } from './TimerSetting';

interface RoomSettingsProps {
  view: View;
  send: (message: ClientMessage) => boolean;
  /** Motyw wybiera się w lobby, więc tu tylko przechodzi dalej. */
  theme?: Theme;
  onDone: () => void;
}

/** Ustawienia zmienia gospodarz, a pozostali od razu widzą skutek. */
export function RoomSettings({ view, send, theme = view.rules.theme, onDone }: RoomSettingsProps) {
  // Zasady idą na serwer w całości, więc kolejna zmiana wychodzi od poprzedniej, a nie od widoku,
  // który jeszcze nie wrócił.
  const [rules, setRules] = useState({ ...view.rules, theme });
  return (
    <Screen wide>
      <Heading title={text.settingsTitle} />
      <div className={`${ui.columns} ${ui.column}`}>
        <RulesForm
          rules={rules}
          online={view.mode === 'online'}
          onChange={(next) => {
            if (send({ type: 'setRules', rules: next })) setRules(next);
          }}
        />
        {/* Przez internet czas wybiera się od razu w lobby. */}
        {view.phase === 'lobby' && view.mode === 'live' && (
          <Group>
            <TimerSetting view={view} send={send} />
          </Group>
        )}
      </div>
      <ActionBar>
        <Button onClick={onDone}>{text.room.done}</Button>
      </ActionBar>
    </Screen>
  );
}
