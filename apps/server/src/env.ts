import type { Ratings } from './ratings';
import type { Room } from './room';

export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  RATINGS: DurableObjectNamespace<Ratings>;
  CREATE_LIMIT: RateLimit;
  CONNECT_LIMIT: RateLimit;
  RATINGS_LIMIT: RateLimit;
}
