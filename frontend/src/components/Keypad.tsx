import type { BinaryOperation } from '../api/calculate'

export type KeyAction =
  | { type: 'digit'; digit: string }
  | { type: 'decimal' }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'sign' }
  | { type: 'operator'; operator: BinaryOperation }
  | { type: 'sqrt' }
  | { type: 'equals' }

type KeyDef = {
  label: string
  name: string
  action: KeyAction
  className: string
  /** Keyboard key, shown when it is not already the button face. */
  shortcut?: string
}

const KEYS: KeyDef[] = [
  { label: 'C', name: 'clear', shortcut: 'Esc', action: { type: 'clear' }, className: 'key-util' },
  { label: '\u232b', name: 'backspace', shortcut: 'Bksp', action: { type: 'backspace' }, className: 'key-util' },
  { label: '+/\u2212', name: 'toggle sign', shortcut: 'n', action: { type: 'sign' }, className: 'key-util' },
  { label: '\u221a', name: 'square root', shortcut: 'r', action: { type: 'sqrt' }, className: 'key-op' },
  { label: '7', name: '7', action: { type: 'digit', digit: '7' }, className: 'key-digit' },
  { label: '8', name: '8', action: { type: 'digit', digit: '8' }, className: 'key-digit' },
  { label: '9', name: '9', action: { type: 'digit', digit: '9' }, className: 'key-digit' },
  { label: '\u00f7', name: 'divide', shortcut: '/', action: { type: 'operator', operator: 'divide' }, className: 'key-op' },
  { label: '4', name: '4', action: { type: 'digit', digit: '4' }, className: 'key-digit' },
  { label: '5', name: '5', action: { type: 'digit', digit: '5' }, className: 'key-digit' },
  { label: '6', name: '6', action: { type: 'digit', digit: '6' }, className: 'key-digit' },
  { label: '\u00d7', name: 'multiply', shortcut: '*', action: { type: 'operator', operator: 'multiply' }, className: 'key-op' },
  { label: '1', name: '1', action: { type: 'digit', digit: '1' }, className: 'key-digit' },
  { label: '2', name: '2', action: { type: 'digit', digit: '2' }, className: 'key-digit' },
  { label: '3', name: '3', action: { type: 'digit', digit: '3' }, className: 'key-digit' },
  { label: '\u2212', name: 'subtract', shortcut: '-', action: { type: 'operator', operator: 'subtract' }, className: 'key-op' },
  { label: '0', name: '0', action: { type: 'digit', digit: '0' }, className: 'key-digit' },
  { label: '.', name: 'decimal point', action: { type: 'decimal' }, className: 'key-digit' },
  { label: 'x\u02b8', name: 'power', shortcut: '^', action: { type: 'operator', operator: 'power' }, className: 'key-op' },
  { label: '+', name: 'add', action: { type: 'operator', operator: 'add' }, className: 'key-op' },
  { label: '%', name: 'percent', action: { type: 'operator', operator: 'percent' }, className: 'key-op' },
  { label: '=', name: 'equals', shortcut: 'Enter', action: { type: 'equals' }, className: 'key-equals' },
]

type KeypadProps = {
  disabled: boolean
  pressedOperator: BinaryOperation | null
  onKey: (action: KeyAction) => void
}

export function Keypad({ disabled, pressedOperator, onKey }: KeypadProps) {
  return (
    <div className="keypad" role="group" aria-label="Keypad">
      {KEYS.map((key) => {
        const pressed = key.action.type === 'operator' && pressedOperator === key.action.operator
        return (
          <button
            key={key.name}
            type="button"
            className={key.className}
            aria-label={key.name}
            aria-pressed={key.action.type === 'operator' ? pressed : undefined}
            disabled={disabled}
            onClick={() => onKey(key.action)}
          >
            <span className="key-face">{key.label}</span>
            {key.shortcut ? (
              <kbd className="key-shortcut" aria-hidden="true">
                {key.shortcut}
              </kbd>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
