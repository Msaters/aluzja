import type { Room } from './room';

export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  CREATE_LIMIT: RateLimit;
  CONNECT_LIMIT: RateLimit;
}
