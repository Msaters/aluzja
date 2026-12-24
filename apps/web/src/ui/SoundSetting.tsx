import { changeVolume, play, useVolume, VOLUMES } from '../sound/player';
import { text } from '../text';
import { Choice, ui } from './ui';

/** Głośność na tym urządzeniu. Po wyborze od razu słychać, jak głośno jest. */
export function SoundSetting({ bare }: { bare?: boolean }) {
  return (
    <section className={ui.setting} aria-label={text.sound.title}>
      {!bare && <h2>{text.sound.title}</h2>}
      <p className={ui.muted}>{text.sound.note}</p>
      <Choice
        options={VOLUMES}
        value={useVolume()}
        label={(option) => text.sound.volume(text.sound.volumes[option])}
        show={(option) => text.sound.volumes[option]}
        onPick={(option) => {
          changeVolume(option);
          play('turn');
        }}
      />
    </section>
  );
}
