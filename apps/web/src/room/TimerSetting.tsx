import type { View } from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { Setting } from '../screens/Settings';
import { text } from '../text';
import { useWording } from '../ui/theme';

/** Zero oznacza grę bez limitu. */
const TIMERS = [60, 90, 120, 180, 0] as const;

interface TimerSettingProps {
  view: View;
  send: (message: ClientMessage) => void;
}

/** Czas na ruch da się zmienić tylko przed grą. */
export function TimerSetting({ view, send }: TimerSettingProps) {
  const words = useWording();
  return (
    <Setting<number>
      title={text.room.timer}
      note={words.timerNote[view.mode]}
      options={TIMERS}
      show={(seconds) => (seconds ? text.minutes(seconds) : text.room.noTimer)}
      value={view.timerSec ?? 0}
      onPick={(seconds) => send({ type: 'setTimer', seconds: seconds || null })}
    />
  );
}
