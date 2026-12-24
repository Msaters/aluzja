import {
  MAX_NAME_LENGTH,
  type Mode,
  minPerTeam,
  type Player,
  sameTeamNames,
  TEAMS,
  type Team,
  type Theme,
  type View,
} from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { useState } from 'react';
import { HowTo } from '../screens/HowTo';
import { Setting } from '../screens/Settings';
import { ThemeSetting } from '../screens/ThemeSetting';
import { text } from '../text';
import { LookSetting, ModeSwitch } from '../ui/LookSetting';
import { useTeamNames, useWording } from '../ui/theme';
import { ActionBar, Button, ConfirmLink, Group, Heading, Screen, TeamLabel, ui } from '../ui/ui';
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

/** Nazwę drużyny może zmienić każdy, kto w niej jest. */
function Rename({ view, onRename }: { view: View; onRename: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const saved = view.teamNames[view.team] ?? '';
  const taken = sameTeamNames({ ...view.teamNames, [view.team]: name });
  if (!open)
    return (
      <button
        type="button"
        className={s.switch}
        onClick={() => {
          setName(saved);
          setOpen(true);
        }}
      >
        {text.renameTeam}
      </button>
    );
  return (
    <form
      className={s.rename}
      onSubmit={(e) => {
        e.preventDefault();
        if (taken) return;
        onRename(name);
        setOpen(false);
      }}
    >
      <label>
        {text.newTeamName}
        <input
          value={name}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          // biome-ignore lint/a11y/noAutofocus: pole otwiera się po dotknięciu przycisku
          autoFocus
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {taken && <p role="alert">{text.sameTeamNames}</p>}
      <button type="submit" className={s.switch}>
        {text.saveTeamName}
      </button>
    </form>
  );
}

interface TeamListProps {
  team: Team;
  view: View;
  onSwitch: () => void;
  onRename: (name: string) => void;
  /** Podane tylko gospodarzowi. */
  onRemove: ((playerId: string) => void) | null;
}

function TeamList({ team, view, onSwitch, onRename, onRemove }: TeamListProps) {
  const names = useTeamNames();
  const note = (p: Player) =>
    [
      p.id === view.you && text.room.you,
      p.id === view.hostId && text.room.host,
      !p.connected && text.room.away,
    ]
      .filter(Boolean)
      .join(', ');
  return (
    <section className={s.team} data-team={team} aria-label={names[team].full}>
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
      {view.team === team ? (
        <Rename view={view} onRename={onRename} />
      ) : (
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
  send: (message: ClientMessage) => boolean;
  onLeave: () => void;
}

export function Lobby({ code, view, send, onLeave }: LobbyProps) {
  const words = useWording();
  const [editing, setEditing] = useState(false);
  // Wybór gospodarza, zanim wróci w widoku. Bez niego szybkie wejście w ustawienia by go cofnęło.
  const [picked, setPicked] = useState<Theme | null>(null);
  const theme = picked ?? view.rules.theme;
  const isHost = view.hostId === view.you;
  const host = view.players.find((p) => p.id === view.hostId)?.name ?? '';
  const min = minPerTeam(view.mode);
  const present = (team: Team) => view.players.filter((p) => p.team === team && p.connected).length;
  const ready = TEAMS.every((team) => present(team) >= min);

  if (editing && isHost)
    return <RoomSettings view={view} send={send} theme={theme} onDone={() => setEditing(false)} />;

  return (
    <Screen wide>
      <div className={ui.columns}>
        <div className={ui.column}>
          <div className={ui.top}>
            <Heading title={text.room.lobby}>{text.room.lobbyLead}</Heading>
            <ModeSwitch />
          </div>
          <Invite code={code} />
          <div className={ui.pair}>
            {TEAMS.map((team) => (
              <TeamList
                key={team}
                team={team}
                view={view}
                onSwitch={() => send({ type: 'switchTeam', team })}
                onRename={(name) => send({ type: 'setTeamName', name })}
                onRemove={isHost ? (playerId) => send({ type: 'remove', playerId }) : null}
              />
            ))}
          </div>
          <p className={ui.muted}>{words.gameRules(view.mode, view.rules, view.timerSec)}</p>
          <div className={s.links}>
            <HowTo />
            <ConfirmLink label={text.room.leave} ask={text.room.leaveLobbyAsk} onYes={onLeave} />
          </div>
        </div>
        <div className={ui.column}>
          {isHost && (
            <Group>
              <Setting<Mode>
                title={text.room.mode}
                note={words.modeNotes[view.mode]}
                options={['live', 'online']}
                show={(mode) => text.room.modeNames[mode]}
                value={view.mode}
                onPick={(mode) => send({ type: 'setMode', mode })}
              />
              {view.mode === 'online' && <TimerSetting view={view} send={send} />}
              <ThemeSetting
                theme={theme}
                onPick={(next) => {
                  if (send({ type: 'setRules', rules: { ...view.rules, theme: next } }))
                    setPicked(next);
                }}
              />
            </Group>
          )}
          <Group>
            <LookSetting />
          </Group>
        </div>
      </div>
      <ActionBar>
        {isHost ? (
          <>
            {!ready && <p className={ui.muted}>{words.notReady(min)}</p>}
            <div className={s.start}>
              <Button ghost onClick={() => setEditing(true)}>
                {text.settingsTitle}
              </Button>
              <Button disabled={!ready} onClick={() => send({ type: 'start' })}>
                {text.startGame}
              </Button>
            </div>
          </>
        ) : (
          <p className={ui.muted}>{text.room.waitForStart(host)}</p>
        )}
      </ActionBar>
    </Screen>
  );
}
