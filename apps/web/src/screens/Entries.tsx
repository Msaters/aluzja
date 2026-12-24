import type { GuideEntry } from '../text';
import s from './Entries.module.css';

export function Entries({ entries }: { entries: readonly GuideEntry[] }) {
  return (
    <dl className={s.rules}>
      {entries.map((entry) => (
        <div key={entry.title}>
          <dt>{entry.title}</dt>
          <dd>{entry.body}</dd>
        </div>
      ))}
    </dl>
  );
}
