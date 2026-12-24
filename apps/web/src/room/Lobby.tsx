import {
  devicesOf,
  MAX_NAME_LENGTH,
  MAX_PER_TEAM,
  MAX_PLAYERS,
  type Mode,
  minPerTeam,
  normalize,
  type Player,
  sameTeamNames,
  TEAMS,
  type Team,
  type View,
} from '@przeciek/engine';
import type { ClientMessage } from '@przeciek/protocol';
import { useEffect, useState } from 'react';
import type { Setup } from '../game/session';
import { HowTo } from '../screens/HowTo';
import { Setting } from '../screens/Settings';
import { text } from '../text';
import { Ask } from '../ui/GameBar';
import { LookSetting, ModeSwitch } from '../ui/LookSetting';
import { useTeamNames, useWording } from '../ui/theme';
import { loadTheme } from '../ui/themeChoice';
import {
  ActionBar,
  Button,
  ConfirmLink,
  Group,
  Heading,
  LinkButton,
  Screen,
  TeamLabel,
  ui,
} from '../ui/ui';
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

/** Pole do wpisywania osób, które grają bez własnego telefonu. Zostaje otwarte na kolejne imię. */
function AddGuest({
  team,
  view,
  onAdd,
}: {
  team: Team;
  view: View;
  onAdd: (name: string) => void;
}) {
  const names = useTeamNames();
  const [name, setName] = useState('');
  const full =
    view.players.length >= MAX_PLAYERS ||
    view.players.filter((p) => p.team === team).length >= MAX_PER_TEAM;
  if (full) return null;
  const typed = normalize(name);
  const taken = typed !== '' && view.players.some((p) => normalize(p.name) === typed);
  return (
    <form
      className={s.add}
      onSubmit={(e) => {
        e.preventDefault();
        if (!typed || taken) return;
        onAdd(name);
        setName('');
      }}
    >
      <input
        value={name}
        aria-label={text.room.guestName(names[team])}
        placeholder={text.room.guestPlaceholder}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(e) => setName(e.target.value)}
      />
      <button type="submit" aria-label={text.room.addGuest(names[team])}>
        +
      </button>
      {taken && <p role="alert">{text.room.nameTaken}</p>}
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
  /** Podane gospodarzowi, gdy gracie na żywo. */
  onAdd: ((name: string) => void) | null;
}

function TeamList({ team, view, onSwitch, onRename, onRemove, onAdd }: TeamListProps) {
  const names = useTeamNames();
  const note = (p: Player) =>
    [
      p.id === view.you && text.room.you,
      p.id === view.hostId && text.room.host,
      !p.connected && !p.guest && text.room.away,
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
            <li key={p.id} data-away={!p.connected && !p.guest}>
              <span>{p.name}</span>
              {note(p) && <small>{note(p)}</small>}
              {onRemove && !p.connected && (
                <button
                  type="button"
                  className={s.remove}
                  aria-label={(p.guest ? text.room.removeGuest : text.room.remove)(p.name)}
                  onClick={() => onRemove(p.id)}
                >
                  ×
                </button>
              )}
            </li>
          ))}
      </ul>
      {onAdd && <AddGuest team={team} view={view} onAdd={onAdd} />}
      {view.team === team ? (
        <Rename view={view} onRename={onRename} />
      ) : (
        // Kto grał w przerwanej partii, zna hasła swojej drużyny.
        !view.paused?.locked && (
          <button type="button" className={s.switch} onClick={onSwitch}>
            {text.room.switchTeam}
          </button>
        )
      )}
    </section>
  );
}

interface LobbyProps {
  code: string;
  view: View;
  send: (message: ClientMessage) => boolean;
  onPlayHere: (setup: Setup) => void;
  onLeave: () => void;
}

export function Lobby({ code, view, send, onPlayHere, onLeave }: LobbyProps) {
  const words = useWording();
  const [editing, setEditing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const { paused } = view;
  const isHost = view.hostId === view.you;
  const live = view.mode === 'live';
  const [inviting, setInviting] = useState(false);
  // Bez drugiego telefonu gra się na tym jednym, podając go sobie.
  const alone = live && devicesOf(view.players).length === 1;
  // Przez internet cały pokój mówi słowami z opcji gospodarza.
  const theme = isHost && !live && !paused ? loadTheme() : view.rules.theme;
  // biome-ignore lint/correctness/useExhaustiveDependencies: tylko gdy zmienia się gospodarz albo tryb gry
  useEffect(() => {
    if (theme !== view.rules.theme) send({ type: 'setRules', rules: { ...view.rules, theme } });
  }, [isHost, live, paused]);
  const host = view.players.find((p) => p.id === view.hostId)?.name ?? '';
  const min = minPerTeam(view.mode);
  const present = (team: Team) => view.players.filter((p) => p.team === team && p.connected).length;
  const ready = alone || TEAMS.every((team) => present(team) >= min);

  const playHere = () => {
    const namesOf = (team: Team) => view.players.filter((p) => p.team === team).map((p) => p.name);
    onPlayHere({
      rules: { ...view.rules, theme: loadTheme() },
      teamNames: view.teamNames,
      timerSec: view.timerSec,
      names: { morning: namesOf('morning'), evening: namesOf('evening') },
    });
  };

  if (editing && isHost && !paused)
    return <RoomSettings view={view} send={send} theme={theme} onDone={() => setEditing(false)} />;

  return (
    <Screen wide>
      <div className={ui.columns}>
        <div className={ui.column}>
          <div className={ui.top}>
            <Heading title={paused ? text.room.paused.title : text.room.lobby}>
              {paused
                ? text.room.paused.lead(paused.round)
                : alone
                  ? text.room.lobbyAlone
                  : live
                    ? text.room.lobbyLive
                    : text.room.lobbyLead}
            </Heading>
            <ModeSwitch />
          </div>
          {!live && <Invite code={code} />}
          <div className={ui.pair}>
            {TEAMS.map((team) => (
              <TeamList
                key={team}
                team={team}
                view={view}
                onSwitch={() => send({ type: 'switchTeam', team })}
                onRename={(name) => send({ type: 'setTeamName', name })}
                onRemove={isHost ? (playerId) => send({ type: 'remove', playerId }) : null}
                onAdd={isHost && live ? (name) => send({ type: 'addGuest', team, name }) : null}
              />
            ))}
          </div>
          {live && inviting && <Invite code={code} />}
          {/* Gospodarz widzi te same ustawienia obok i pod przyciskiem. */}
          {!isHost && (
            <p className={ui.muted}>{words.gameRules(view.mode, view.rules, view.timerSec)}</p>
          )}
          <div className={s.links}>
            {live && !inviting && (
              <LinkButton onClick={() => setInviting(true)}>{text.room.addPhone}</LinkButton>
            )}
            <HowTo />
            <ConfirmLink
              label={text.room.leave}
              ask={paused ? text.room.paused.leaveAsk : text.room.leaveLobbyAsk}
              onYes={onLeave}
            />
          </div>
        </div>
        <div className={ui.column}>
          {isHost && (
            <Group>
              {/* Przerwana partia trzyma się swojego trybu i zasad, zmienić można tylko czas. */}
              {!paused && (
                <Setting<Mode>
                  title={text.room.mode}
                  note={words.modeNotes[view.mode]}
                  options={['live', 'online']}
                  show={(mode) => text.room.modeNames[mode]}
                  value={view.mode}
                  onPick={(mode) => send({ type: 'setMode', mode })}
                />
              )}
              {view.mode === 'online' && <TimerSetting view={view} send={send} />}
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
              {paused ? (
                <>
                  <Button ghost onClick={() => setResetting(true)}>
                    {text.room.paused.reset}
                  </Button>
                  <Button disabled={!ready} onClick={() => send({ type: 'continueGame' })}>
                    {text.room.paused.resume}
                  </Button>
                </>
              ) : (
                <>
                  <Button ghost onClick={() => setEditing(true)}>
                    {text.settingsTitle}
                  </Button>
                  <Button
                    disabled={!ready}
                    onClick={alone ? playHere : () => send({ type: 'start' })}
                  >
                    {alone ? text.room.startHere : text.startGame}
                  </Button>
                </>
              )}
            </div>
            {resetting && (
              <Ask
                {...text.room.paused.resetAsk}
                onYes={() => {
                  send({ type: 'resetGame' });
                  setResetting(false);
                }}
                onNo={() => setResetting(false)}
              />
            )}
          </>
        ) : (
          <p className={ui.muted}>
            {paused ? text.room.paused.waitFor(host) : text.room.waitForStart(host)}
          </p>
        )}
      </ActionBar>
    </Screen>
  );
}
