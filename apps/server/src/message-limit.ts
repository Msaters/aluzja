/** Ile komunikatów naraz przyjmujemy z jednego połączenia i ile kolejnych na sekundę. */
export const BURST = 40;
export const PER_SECOND = 10;

/** Zapas, który maleje z każdym komunikatem i odnawia się z czasem. */
export class MessageLimit {
  private left = BURST;

  constructor(private at: number) {}

  take(now: number): boolean {
    this.left = Math.min(BURST, this.left + ((now - this.at) / 1000) * PER_SECOND);
    this.at = now;
    if (this.left < 1) return false;
    this.left -= 1;
    return true;
  }
}
