import type { View } from '@przeciek/engine';
import { type ChatMessage, type ClientMessage, MAX_CHAT_LENGTH } from '@przeciek/protocol';
import { type SyntheticEvent, useEffect, useRef, useState } from 'react';
import { text } from '../text';
import { ui } from '../ui/ui';
import s from './room.module.css';

interface ChatProps {
  view: View;
  chat: readonly ChatMessage[];
  send: (message: ClientMessage) => void;
}

/** Narada redakcji. Rywale tych wiadomości nie dostają. */
export function Chat({ view, chat, send }: ChatProps) {
  const [draft, setDraft] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const lastId = chat.at(-1)?.id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: przewijamy po każdej nowej wiadomości
  useEffect(() => {
    list.current?.scrollTo(0, list.current.scrollHeight);
  }, [lastId]);

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    send({ type: 'chat', text: draft });
    setDraft('');
  };
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? '';

  return (
    <section className={`${ui.card} ${s.chat}`} aria-label={text.online.chat}>
      <h2>{text.online.chat}</h2>
      {chat.length > 0 ? (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: przewijaną listę trzeba móc przewinąć klawiaturą
        <div ref={list} role="log" aria-label={text.online.messages} tabIndex={0}>
          {chat.map((m) => (
            <p key={m.id}>
              <strong>{m.playerId === view.you ? text.room.you : nameOf(m.playerId)}</strong>{' '}
              {m.text}
            </p>
          ))}
        </div>
      ) : (
        <p className={ui.muted}>{text.online.chatEmpty}</p>
      )}
      {view.canChat ? (
        <form onSubmit={submit}>
          <input
            value={draft}
            maxLength={MAX_CHAT_LENGTH}
            autoComplete="off"
            enterKeyHint="send"
            aria-label={text.online.write}
            placeholder={text.online.write}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit">{text.online.send}</button>
        </form>
      ) : (
        <p className={ui.muted}>{text.online.chatMuted}</p>
      )}
    </section>
  );
}
