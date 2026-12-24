import type { Rules, Theme, View } from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { useState } from 'react';
import { PackSetting } from '../screens/PackSetting';
import { RulesForm } from '../screens/Settings';
import { text } from '../text';
import { ActionBar, Button, Group, Heading, Screen, ui } from '../ui/ui';
import { TimerSetting } from './TimerSetting';

interface RoomSettingsProps {
  view: View;
  send: (message: ClientMessage) => boolean;
  /** Motyw z opcji gospodarza. W lobby może jeszcze nie być go w widoku. */
  theme?: Theme;
  onDone: () => void;
}

/** Ustawienia zmienia gospodarz, a pozostali od razu widzą skutek. */
export function RoomSettings({ view, send, theme = view.rules.theme, onDone }: RoomSettingsProps) {
  // Zasady idą na serwer w całości, więc kolejna zmiana wychodzi od poprzedniej, a nie od widoku,
  // który jeszcze nie wrócił.
  const [rules, setRules] = useState({ ...view.rules, theme });
  const change = (next: Rules) => {
    if (send({ type: 'setRules', rules: next })) setRules(next);
  };
  return (
    <Screen wide>
      <Heading title={text.settingsTitle} />
      <div className={ui.columns}>
        <div className={ui.column}>
          <Group>
            <PackSetting packs={rules.packs} onChange={(packs) => change({ ...rules, packs })} />
          </Group>
          {/* Przez internet czas wybiera się od razu w lobby. */}
          {view.phase === 'lobby' && view.mode === 'live' && (
            <Group>
              <TimerSetting view={view} send={send} />
            </Group>
          )}
        </div>
        <div className={ui.column}>
          <RulesForm rules={rules} online={view.mode === 'online'} onChange={change} />
        </div>
      </div>
      <ActionBar>
        <Button onClick={onDone}>{text.room.done}</Button>
      </ActionBar>
    </Screen>
  );
}
