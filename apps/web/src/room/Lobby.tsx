import { type Mode, minPerTeam, type Player, TEAMS, type Team, type View } from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { useState } from 'react';
import { HowTo } from '../screens/HowTo';
import { Setting } from '../screens/Settings';
import { text } from '../text';
import { Button, ConfirmLink, Heading, Screen, TeamLabel, ui } from '../ui/ui';
import { RoomSettings } from './RoomSettings';
import s from './room.module.css';
import { inviteLink } from './seat';
import { TimerSetting } from './TimerSetting';

function Invite({ code }: { code: string }) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  const url = inviteLink(code);
  const share = async () => {
    try {
      if (navigator.share) return await navigator.share({ title: text.title, url });
      await navigator.clipboard.writeText(url);
      setResult('copied');
    } catch (e) {
      // Zamknięcie okna udostępniania to nie błąd.
      if ((e as Error).name !== 'AbortError') setResult('failed');
    }
  };
  return (
    <section className={s.invite} aria-label={text.room.code}>
      <span className={s.code}>{code}</span>
      <Button ghost onClick={share}>
        {result === 'copied' ? text.room.copied : text.room.invite}
      </Button>
      {/* Poza https przeglądarka nie pozwala kopiować, więc link trzeba przepisać. */}
      {result === 'failed' && <p className={s.link}>{url}</p>}
    </section>
  );
}

interface TeamListProps {
  team: Team;
  view: View;
  onSwitch: () => void;
  /** Podane tylko gospodarzowi. */
  onRemove: ((playerId: string) => void) | null;
}

function TeamList({ team, view, onSwitch, onRemove }: TeamListProps) {
  const note = (p: Player) =>
    [
      p.id === view.you && text.room.you,
      p.id === view.hostId && text.room.host,
      !p.connected && text.room.away,
    ]
      .filter(Boolean)
      .join(', ');
  return (
    <section className={s.team} data-team={team} aria-label={text.room.team(team)}>
      <TeamLabel team={team} />
      <ul>
        {view.players
          .filter((p) => p.team === team)
          .map((p) => (
            <li key={p.id} data-away={!p.connected}>
              {p.name}
              {note(p) && <small>{note(p)}</small>}
              {onRemove && !p.connected && (
                <button
                  type="button"
                  className={s.remove}
                  aria-label={text.room.remove(p.name)}
                  onClick={() => onRemove(p.id)}
                >
                  ×
                </button>
              )}
            </li>
          ))}
      </ul>
      {view.team !== team && (
        <button type="button" className={s.switch} onClick={onSwitch}>
          {text.room.switchTeam}
        </button>
      )}
    </section>
  );
}

interface LobbyProps {
  code: string;
  view: View;
  send: (message: ClientMessage) => void;
  onLeave: () => void;
}

export function Lobby({ code, view, send, onLeave }: LobbyProps) {
  const [editing, setEditing] = useState(false);
  const isHost = view.hostId === view.you;
  const host = view.players.find((p) => p.id === view.hostId)?.name ?? '';
  const min = minPerTeam(view.mode);
  const present = (team: Team) => view.players.filter((p) => p.team === team && p.connected).length;
  const ready = TEAMS.every((team) => present(team) >= min);

  if (editing && isHost)
    return <RoomSettings view={view} send={send} onDone={() => setEditing(false)} />;

  return (
    <Screen>
      <Heading title={text.room.lobby}>{text.room.lobbyLead}</Heading>
      <Invite code={code} />
      <div className={ui.pair}>
        {TEAMS.map((team) => (
          <TeamList
            key={team}
            team={team}
            view={view}
            onSwitch={() => send({ type: 'switchTeam', team })}
            onRemove={isHost ? (playerId) => send({ type: 'remove', playerId }) : null}
          />
        ))}
      </div>
      {isHost && (
        <Setting<Mode>
          title={text.room.mode}
          note={text.room.modeNotes[view.mode]}
          options={['live', 'online']}
          show={(mode) => text.room.modeNames[mode]}
          value={view.mode}
          onPick={(mode) => send({ type: 'setMode', mode })}
        />
      )}
      {isHost && view.mode === 'online' && <TimerSetting view={view} send={send} />}
      <p className={ui.muted}>{text.room.rules(view.mode, view.rules, view.timerSec)}</p>
      <div className={ui.actions}>
        {isHost ? (
          <>
            {!ready && <p className={ui.muted}>{text.room.notReady(min)}</p>}
            <Button disabled={!ready} onClick={() => send({ type: 'start' })}>
              {text.startGame}
            </Button>
            <Button ghost onClick={() => setEditing(true)}>
              {text.settingsTitle}
            </Button>
          </>
        ) : (
          <p className={ui.muted}>{text.room.waitForStart(host)}</p>
        )}
        <HowTo />
        <ConfirmLink label={text.room.leave} ask={text.room.leaveLobbyAsk} onYes={onLeave} />
      </div>
    </Screen>
  );
}
