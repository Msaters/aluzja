import type { View } from '@przeciek/engine';
import { type ChatMessage, type ClientMessage, MAX_CHAT_LENGTH } from '@przeciek/protocol';
import { type SyntheticEvent, useEffect, useRef, useState } from 'react';
import { text } from '../text';
import { Icon } from '../ui/Icon';
import { useWording } from '../ui/theme';
import { ui } from '../ui/ui';
import s from './room.module.css';

const CHAT = 'czat';

interface ChatProps {
  view: View;
  chat: readonly ChatMessage[];
  send: (message: ClientMessage) => boolean;
}

const nameOf = (view: View, id: string) =>
  id === view.you ? text.room.you : (view.players.find((p) => p.id === id)?.name ?? '');

/** Ostatnia wiadomość nad grą. Na telefonie czat jest niżej, więc bez tego łatwo ją przeoczyć. */
export function ChatPeek({ view, chat }: Pick<ChatProps, 'view' | 'chat'>) {
  const last = chat.at(-1);
  const line = last ? `${nameOf(view, last.playerId)}: ${last.text}` : text.online.chatEmpty;
  return (
    <button
      type="button"
      className={s.peek}
      aria-label={text.online.toChat(line)}
      onClick={() => document.getElementById(CHAT)?.scrollIntoView({ block: 'end' })}
    >
      <Icon name="chat" />
      <span>{line}</span>
    </button>
  );
}

/** Narada redakcji. Rywale tych wiadomości nie dostają. */
export function Chat({ view, chat, send }: ChatProps) {
  const words = useWording();
  const [draft, setDraft] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const lastId = chat.at(-1)?.id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: przewijamy po każdej nowej wiadomości
  useEffect(() => {
    list.current?.scrollTo(0, list.current.scrollHeight);
  }, [lastId]);

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    if (draft.trim() && send({ type: 'chat', text: draft })) setDraft('');
  };

  return (
    <section id={CHAT} className={`${ui.card} ${s.chat}`} aria-label={words.chat}>
      <h2>{words.chat}</h2>
      {chat.length > 0 ? (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: przewijaną listę trzeba móc przewinąć klawiaturą
        <div ref={list} role="log" aria-label={text.online.messages} tabIndex={0}>
          {chat.map((m) => (
            <p key={m.id}>
              <strong>{nameOf(view, m.playerId)}</strong> {m.text}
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
            aria-label={words.write}
            placeholder={words.write}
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
