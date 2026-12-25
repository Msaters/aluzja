import { type Outcomes, type Result, rivalsGuess, type Team, type View } from '@przeciek/engine';
import type { ChatMessage } from '@przeciek/protocol';
import type { Session } from '../game/session';
import type { Sound } from './synth';

/**
 * Które dźwięki należą się po zmianie na ekranie. Liczą się tylko rzeczy, które i tak widać:
 * wybór numeru i zatwierdzenie brzmią tak samo przy dobrym i złym typie.
 */

/** Ruch, na który gra czeka od tego gracza. Inny napis to kolejny ruch, a `null` to brak ruchu. */
export function moveOf(view: View): string | null {
  const { phase, round, active, team, turns, you } = view;
  const own = active === team;
  const at = `${phase}-${round}-${active}`;
  switch (phase) {
    case 'clues': {
      const mine = turns?.[team];
      return mine?.informerId === you && !mine.cluesReady ? at : null;
    }
    case 'guess': {
      const turn = turns?.[active];
      if (!turn) return null;
      const waits = own
        ? turn.informerId !== you && !turn.ownConfirmed
        : rivalsGuess(view) && !turn.rivalConfirmed;
      return waits ? at : null;
    }
    // Na żywo reszta dzieje się w rozmowie, więc ważny jest tylko początek tury.
    case 'live':
      return own && !turns?.[active].informerId ? at : null;
    case 'tiebreak':
      return view.topicGuess ? null : phase;
    default:
      return null;
  }
}

const outcome = ({ own, rival }: Result): Sound[] => {
  const sounds: Sound[] = [];
  if (own === 'miss') sounds.push('miss');
  if (rival === 'hit') sounds.push('leak');
  if (sounds.length > 0) return sounds;
  return [own === 'hit' ? 'hit' : 'next'];
};

interface Marked {
  readonly turns: Readonly<Record<Team, { readonly marks: Outcomes }>> | null;
  readonly active: Team;
  readonly round: number;
}

/** Zaznaczenie punktu ręcznie. Cofnięcie jest zwykłym stuknięciem. */
function marked(before: Marked, after: Marked): Sound[] {
  const [was, is] = [before, after].map((v) => v.turns?.[v.active].marks);
  if (!was || !is || before.active !== after.active || before.round !== after.round) return [];
  if (was.own !== is.own) return [is.own === 'miss' ? 'miss' : 'tap'];
  if (was.rival !== is.rival) return [is.rival === 'hit' ? 'leak' : 'tap'];
  return [];
}

function ending({ winner, team, mode }: View): Sound {
  if (winner === 'draw') return 'draw';
  // Na żywo gra jeden telefon dla całego stołu, więc nie bierze niczyjej strony.
  return mode === 'live' || winner === null || winner === team ? 'win' : 'lose';
}

function lobby(before: View, after: View): Sound[] {
  const ids = (view: View) => view.players.filter((p) => !p.guest).map((p) => p.id);
  const [was, is] = [ids(before), ids(after)];
  if (is.some((id) => !was.includes(id))) return ['join'];
  if (was.some((id) => !is.includes(id))) return ['leave'];
  // Ktoś przeszedł do drugiej drużyny albo dopisano osobę bez telefonu.
  const seats = (view: View) => view.players.map((p) => `${p.id}-${p.team}`).join();
  return seats(before) === seats(after) ? [] : ['tap'];
}

/** Dźwięki wspólne dla całego pokoju. */
function shared(before: View, after: View): Sound[] {
  const { phase, active, round } = after;
  if (phase === 'lobby') return before.phase === 'lobby' ? lobby(before, after) : [];
  if (before.phase === 'lobby' || (before.phase === 'finished' && phase !== 'finished'))
    return ['start'];
  if (phase === 'finished') return before.phase === 'finished' ? [] : [ending(after)];

  const counted = after.rules.scoring === 'guesses';
  const result = after.results.at(-1);
  if (counted && result && after.results.length > before.results.length) return outcome(result);
  if (before.phase !== phase || before.active !== active || before.round !== round) return ['next'];

  const sent = (view: View) =>
    [view.turns?.morning, view.turns?.evening].flatMap((t) =>
      t ? [t.cluesReady, t.ownConfirmed, t.rivalConfirmed] : [],
    );
  const already = [...sent(before), before.topicGuess !== null, before.rivalGuessedTopics];
  const now = [...sent(after), after.topicGuess !== null, after.rivalGuessedTopics];
  if (now.some((done, i) => done && !already[i])) return ['sent'];
  // Na żywo zegar niczego nie kończy, więc serwer tylko go wyłącza.
  if (phase === 'live' && before.deadline !== null && after.deadline === null) return ['timeUp'];
  return after.rules.scoring === 'marks' ? marked(before, after) : [];
}

/** W pokoju każdy słyszy swoją kolej, a na żywo resztę gra tylko telefon gospodarza. */
export function roomCues(before: View, after: View): Sound[] {
  const online = after.mode === 'online';
  const sounds = online || after.you === after.hostId ? shared(before, after) : [];
  const move = moveOf(after);
  if (move && move !== moveOf(before))
    return [...sounds.filter((sound) => sound !== 'next'), 'turn'];
  if (sounds.length > 0 || !online) return sounds;
  const [was, is] = [before, after].map((v) => v.turns?.[v.active].draft.join());
  return was === is ? [] : ['tap'];
}

/** Czy przyszła wiadomość od kogoś innego. */
export function hasNewMessage(
  before: readonly ChatMessage[],
  after: readonly ChatMessage[],
  you: string,
): boolean {
  const last = after.at(-1);
  return last !== undefined && last.playerId !== you && last.id !== before.at(-1)?.id;
}

/** Jedno urządzenie słyszą obie drużyny naraz. */
export function deviceCues(before: Session | null, after: Session): Sound[] {
  const { state, step } = after;
  if (!before)
    return step.kind === 'topics' && step.team === 'morning' && !step.peek ? ['start'] : [];
  const was = before.step;
  const sameTeam = !('team' in was && 'team' in step) || was.team === step.team;
  if (was.kind === step.kind && sameTeam) {
    if (step.kind === 'table') return marked(before.state, state);
    const drafts = ({ turns, active }: Session['state']) =>
      `${turns?.[active].ownDraft}/${turns?.[active].rivalDraft}`;
    return step.kind === 'guess' && drafts(before.state) !== drafts(state) ? ['tap'] : [];
  }
  switch (step.kind) {
    case 'topics':
    case 'code':
      if (step.peek) return [];
      return [was.kind === 'finished' ? 'start' : 'turn'];
    case 'guess':
    case 'tiebreak':
      return ['turn'];
    case 'table':
      if (was.kind === 'guess') return before.state === state ? [] : ['sent'];
      return was.kind === 'code' && !was.peek ? ['next'] : [];
    case 'result': {
      const result = state.results.at(-1);
      return result ? outcome(result) : [];
    }
    case 'finished':
      return [state.winner === 'draw' ? 'draw' : 'win'];
    case 'settings':
      return [];
  }
}
