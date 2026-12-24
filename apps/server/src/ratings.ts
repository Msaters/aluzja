import { DurableObject } from 'cloudflare:workers';
import type { Ratings as Votes } from '@przeciek/protocol';
import type { Env } from './env';

export interface Rating {
  readonly word: string;
  readonly good: number;
  readonly bad: number;
}

/** Jeden obiekt na całą grę. Trzyma same liczby przy hasłach, bez informacji, kto głosował. */
export class Ratings extends DurableObject<Env> {
  private readonly sql = this.ctx.storage.sql;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS ratings (word TEXT PRIMARY KEY, good INTEGER NOT NULL, bad INTEGER NOT NULL)',
    );
  }

  add(votes: Votes['votes']): void {
    for (const { word, good } of votes)
      this.sql.exec(
        `INSERT INTO ratings VALUES (?1, ?2, ?3)
         ON CONFLICT (word) DO UPDATE SET good = good + ?2, bad = bad + ?3`,
        word,
        good ? 1 : 0,
        good ? 0 : 1,
      );
  }

  /** Od najgorzej ocenianych. */
  list(): Rating[] {
    return this.sql
      .exec<{ word: string; good: number; bad: number }>(
        'SELECT word, good, bad FROM ratings ORDER BY bad - good DESC, word',
      )
      .toArray();
  }
}
