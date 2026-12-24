import type { View } from '@przeciek/engine';
import {
  CLOSE,
  type ClientMessage,
  PING,
  PONG,
  type ServerError,
  type ServerMessage,
} from '@przeciek/protocol';

/** `lost` oznacza, że połączenie padło i trwa ponawianie. */
export type Status = 'connecting' | 'open' | 'lost';
type CloseReason = keyof typeof CLOSE;
/** Dlaczego nie ma sensu łączyć się dalej. */
export type EndReason = CloseReason | ServerError;
export type Hello = Extract<ClientMessage, { type: 'join' | 'resume' }>;

export interface Listener {
  onStatus: (status: Status) => void;
  onToken: (token: string) => void;
  onView: (view: View) => void;
  onEnd: (reason: EndReason) => void;
}

const HEARTBEAT_MS = 20_000;
/** Tyle czekamy na odpowiedź serwera, zanim uznamy połączenie za martwe. */
export const ANSWER_MS = 4_000;
const MAX_RETRY_MS = 8_000;

const closeReason = (code: number): CloseReason | undefined =>
  (Object.keys(CLOSE) as CloseReason[]).find((reason) => CLOSE[reason] === code);

/**
 * Połączenie z pokojem, które samo wraca po zerwaniu. Po pierwszym dołączeniu przedstawia
 * się tokenem, więc gracz odzyskuje swoje miejsce bez wpisywania czegokolwiek.
 */
export class RoomConnection {
  private ws: WebSocket | null = null;
  private failures = 0;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private answer: ReturnType<typeof setTimeout> | undefined;
  // Tylko trwające połączenie: o tempie ponawiania decyduje `reconnect`.
  private readonly heartbeat = setInterval(() => this.ws && this.check(), HEARTBEAT_MS);

  constructor(
    private readonly url: string,
    private hello: Hello,
    private readonly listener: Listener,
    /** Komunikaty wysyłane raz, zaraz po dołączeniu. */
    private setup: readonly ClientMessage[] = [],
  ) {
    window.addEventListener('online', this.check);
    document.addEventListener('visibilitychange', this.check);
    listener.onStatus('connecting');
    this.connect();
  }

  /** Bez połączenia komunikat przepada: po powrocie sytuacja w grze może być już inna. */
  send(message: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message));
  }

  close(): void {
    this.drop();
    clearInterval(this.heartbeat);
    window.removeEventListener('online', this.check);
    document.removeEventListener('visibilitychange', this.check);
  }

  private connect(): void {
    this.drop();
    const ws = new WebSocket(this.url);
    this.ws = ws;
    this.expectAnswer();
    ws.onopen = () => this.send(this.hello);
    ws.onmessage = ({ data }) => {
      clearTimeout(this.answer);
      if (data !== PONG) this.receive(JSON.parse(data));
    };
    ws.onclose = ({ code }) => {
      const reason = closeReason(code);
      if (reason) this.end(reason);
      else this.reconnect();
    };
  }

  private receive(message: ServerMessage): void {
    switch (message.type) {
      case 'joined':
        this.failures = 0;
        this.hello = { type: 'resume', token: message.token };
        this.listener.onToken(message.token);
        this.listener.onStatus('open');
        for (const first of this.setup) this.send(first);
        this.setup = [];
        break;
      case 'view':
        this.listener.onView(message.view);
        break;
      case 'error':
        // Inne błędy to spóźnione kliknięcia: aktualny widok i tak już przyszedł.
        if (message.about === 'join' || message.about === 'resume') this.end(message.error);
    }
  }

  /** Sprawdza, czy serwer odpowiada. Telefon po wybudzeniu nie wie, że stracił połączenie. */
  private readonly check = (): void => {
    if (document.visibilityState === 'hidden') return;
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(PING);
      this.expectAnswer();
    } else if (this.ws?.readyState !== WebSocket.CONNECTING) {
      this.connect();
    }
  };

  private expectAnswer(): void {
    clearTimeout(this.answer);
    this.answer = setTimeout(() => this.reconnect(), ANSWER_MS);
  }

  private reconnect(): void {
    this.drop();
    this.listener.onStatus('lost');
    const delay = Math.min(500 * 2 ** this.failures++, MAX_RETRY_MS);
    this.retry = setTimeout(() => this.connect(), delay);
  }

  private end(reason: EndReason): void {
    this.close();
    this.listener.onEnd(reason);
  }

  /** Porzuca bieżące połączenie, nie czekając, aż przeglądarka je domknie. */
  private drop(): void {
    clearTimeout(this.retry);
    clearTimeout(this.answer);
    if (!this.ws) return;
    this.ws.onopen = this.ws.onmessage = this.ws.onclose = null;
    this.ws.close();
    this.ws = null;
  }
}
