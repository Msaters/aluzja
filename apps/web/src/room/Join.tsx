import { MAX_NAME_LENGTH } from '@przeciek/engine';
import { parseRoomCode } from '@przeciek/protocol';
import { type SyntheticEvent, useState } from 'react';
import { HowTo } from '../screens/HowTo';
import { text } from '../text';
import { ModeSwitch } from '../ui/LookSetting';
import { Button, Heading, LinkButton, Screen, ui } from '../ui/ui';
import { loadName, saveName } from './seat';

interface JoinProps {
  initialCode: string;
  /** Kto przyszedł z zaproszenia, ten tylko dołącza. */
  invited: boolean;
  problem: string | null;
  /** Podane, gdy w tym pokoju czeka miejsce zajęte wcześniej w tej przeglądarce. */
  onReturn: (() => void) | null;
  onCreate: (name: string) => void;
  onJoin: (code: string, name: string) => void;
  onBack: () => void;
}

export function Join({
  initialCode,
  invited,
  problem,
  onReturn,
  onCreate,
  onJoin,
  onBack,
}: JoinProps) {
  const [name, setName] = useState(loadName);
  const [input, setInput] = useState(initialCode);
  const [wrongCode, setWrongCode] = useState(false);

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    const code = parseRoomCode(input);
    setWrongCode(!code);
    saveName(name);
    if (code) onJoin(code, name);
  };

  return (
    <Screen>
      <div className={ui.bar}>
        <LinkButton onClick={onBack}>{text.back}</LinkButton>
        <ModeSwitch />
      </div>
      <Heading title={text.room.title}>{invited ? text.room.invited : text.room.lead}</Heading>
      {onReturn && (
        <div className={ui.stack}>
          <Button onClick={onReturn}>{text.room.toSeat}</Button>
          <p className={ui.muted}>{text.room.orAsNew}</p>
        </div>
      )}
      <form className={ui.stack} onSubmit={submit}>
        <label className={ui.field}>
          {text.room.name}
          <input
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {!invited && (
          <>
            <Button
              disabled={!name.trim()}
              onClick={() => {
                saveName(name);
                onCreate(name);
              }}
            >
              {text.room.create}
            </Button>
            <p className={ui.or}>{text.room.or}</p>
          </>
        )}
        <label className={ui.field}>
          {text.room.code}
          <input
            value={input}
            autoComplete="off"
            autoCapitalize="characters"
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
        {(wrongCode || problem) && (
          <p className={ui.problem} role="alert">
            {wrongCode ? text.room.wrongCode : problem}
          </p>
        )}
        <Button
          type="submit"
          ghost={!invited || onReturn !== null}
          disabled={!name.trim() || !input.trim()}
        >
          {text.room.join}
        </Button>
      </form>
      <div className={ui.center}>
        <HowTo />
      </div>
    </Screen>
  );
}
