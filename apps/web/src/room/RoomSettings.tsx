import type { View } from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { RulesForm } from '../screens/Settings';
import { text } from '../text';
import { Button, Heading, Screen, ui } from '../ui/ui';
import { TimerSetting } from './TimerSetting';

interface RoomSettingsProps {
  view: View;
  send: (message: ClientMessage) => void;
  onDone: () => void;
}

/** Ustawienia zmienia gospodarz, a pozostali od razu widzą skutek. */
export function RoomSettings({ view, send, onDone }: RoomSettingsProps) {
  return (
    <Screen>
      <Heading title={text.settingsTitle} />
      <RulesForm
        rules={view.rules}
        online={view.mode === 'online'}
        onChange={(rules) => send({ type: 'setRules', rules })}
      />
      {/* Przez internet czas wybiera się od razu w lobby. */}
      {view.phase === 'lobby' && view.mode === 'live' && <TimerSetting view={view} send={send} />}
      <div className={ui.actions}>
        <Button onClick={onDone}>{text.room.done}</Button>
      </div>
    </Screen>
  );
}
