import type { View } from '@przeciek/engine';
import { type ChatMessage, type ClientMessage, MAX_CHAT_LENGTH } from '@przeciek/protocol';
import { type SyntheticEvent, useEffect, useRef, useState } from 'react';
import { text } from '../text';
import { Icon } from '../ui/Icon';
import { useLook } from '../ui/look';
import { Sheet, ui } from '../ui/ui';
import { words } from '../wording';
import s from './room.module.css';

const CHAT = 'czat';

interface ChatProps {
  view: View;
  chat: readonly ChatMessage[];
  send: (message: ClientMessage) => boolean;
}

const nameOf = (view: View, id: string) =>
  id === view.you ? text.room.you : (view.players.find((p) => p.id === id)?.name ?? '');

/**
 * Ostatnia wiadomość nad grą. Na telefonie czat jest niżej, więc bez tego łatwo ją przeoczyć.
 * Przy małym czacie to cały czat, a rozmowa otwiera się w oknie.
 */
export function ChatPeek({ view, chat, send }: ChatProps) {
  const small = useLook().chat === 'small';
  const [open, setOpen] = useState(false);
  const last = chat.at(-1);
  const [seen, setSeen] = useState(last?.id);
  // Własnej wiadomości ani tej z otwartego okna nie trzeba nikomu sygnalizować.
  const fresh = small && !open && !!last && last.id !== seen && last.playerId !== view.you;
  const line = last ? `${nameOf(view, last.playerId)}: ${last.text}` : text.online.chatEmpty;
  const toggle = (next: boolean) => {
    setOpen(next);
    setSeen(last?.id);
  };
  return (
    <>
      <button
        type="button"
        data-quiet=""
        className={s.peek}
        data-small={small}
        data-new={fresh}
        aria-label={small ? text.online.openChat(line) : text.online.toChat(line)}
        onClick={() =>
          small ? toggle(true) : document.getElementById(CHAT)?.scrollIntoView({ block: 'end' })
        }
      >
        <Icon name="chat" />
        <span>{line}</span>
      </button>
      {open && (
        <Sheet title={words.chat} onClose={() => toggle(false)}>
          <Conversation view={view} chat={chat} send={send} />
        </Sheet>
      )}
    </>
  );
}

/** Narada drużyny. Rywale tych wiadomości nie dostają. */
export function Chat(props: ChatProps) {
  if (useLook().chat === 'small') return <ChatPeek {...props} />;
  return (
    <section id={CHAT} className={`${ui.card} ${s.chat}`} aria-label={words.chat}>
      <h2>{words.chat}</h2>
      <Conversation {...props} />
    </section>
  );
}

function Conversation({ view, chat, send }: ChatProps) {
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
    <div className={s.talk}>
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
          <button type="submit" data-quiet="">
            {text.online.send}
          </button>
        </form>
      ) : (
        <p className={ui.muted}>{text.online.chatMuted}</p>
      )}
    </div>
  );
}
