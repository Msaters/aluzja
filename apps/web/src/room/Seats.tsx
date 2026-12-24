import { rivalOf, type Team, type View } from '@przeciek/engine';
import { text } from '../text';
import { Crest, ui } from '../ui/ui';
import s from './Seats.module.css';

/** Gracze siedzący przy stole. Tylko w stylu Stół. */
export function Seats({ view, side }: { view: View; side: 'own' | 'rival' }) {
  const team: Team = side === 'own' ? view.team : rivalOf(view.team);
  const informer = view.turns?.[team].informerId;
  return (
    <div className={s.seats} data-side={side} data-team={team}>
      {view.players
        .filter((p) => p.team === team)
        .map((p) => (
          <span key={p.id} className={s.seat} data-away={!p.connected}>
            <b aria-hidden="true">{p.name[0]}</b>
            <small>
              {p.id === view.you ? text.room.you : p.name}
              {p.id === informer && <span className={ui.muted}>{text.room.informs}</span>}
            </small>
          </span>
        ))}
      <Crest team={team} />
    </div>
  );
}
