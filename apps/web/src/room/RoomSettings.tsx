import type { View } from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { RulesForm, Setting } from '../screens/Settings';
import { text } from '../text';
import { Button, Heading, Screen, ui } from '../ui/ui';

/** Zero oznacza grę bez limitu. */
const TIMERS = [60, 90, 120, 180, 0] as const;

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
      {view.phase === 'lobby' && (
        <Setting<number>
          title={text.room.timer}
          note={text.room.timerNote[view.mode]}
          options={TIMERS}
          show={(seconds) => (seconds ? text.minutes(seconds) : text.room.noTimer)}
          value={view.timerSec ?? 0}
          onPick={(seconds) => send({ type: 'setTimer', seconds: seconds || null })}
        />
      )}
      <div className={ui.actions}>
        <Button onClick={onDone}>{text.room.done}</Button>
      </div>
    </Screen>
  );
}
