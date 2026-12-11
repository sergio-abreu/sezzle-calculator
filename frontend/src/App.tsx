import { useEffect, useReducer, useRef } from 'react'
import {
  CalculationError,
  calculateBinary,
  calculateSqrt,
  type BinaryOperation,
} from './api/calculate'
import { Display } from './components/Display'
import { Keypad, type KeyAction } from './components/Keypad'
import { formatResult } from './formatResult'

type Mode = 'empty' | 'typing' | 'result'

type State = {
  mode: Mode
  entryText: string
  exactValue: number | null
  pendingOp: BinaryOperation | null
  pendingValue: number | null
  pendingLabel: string
  lastResult: number | null
  expression: string
  message: string | null
  busy: boolean
}

const initialState: State = {
  mode: 'empty',
  entryText: '',
  exactValue: null,
  pendingOp: null,
  pendingValue: null,
  pendingLabel: '',
  lastResult: null,
  expression: '',
  message: null,
  busy: false,
}

const OPERATOR_SYMBOL: Record<Exclude<BinaryOperation, 'percent'>, string> = {
  add: '+',
  subtract: '-',
  multiply: '\u00d7',
  divide: '\u00f7',
  power: '^',
}

type ReducerAction =
  | Exclude<KeyAction, { type: 'sqrt' } | { type: 'equals' }>
  | { type: 'message'; text: string }
  | { type: 'busy'; expression: string }
  | { type: 'success'; result: number; expression: string }
  | { type: 'failure'; text: string }

function expressionFor(operation: BinaryOperation, left: string, right?: string): string {
  if (operation === 'percent') {
    return right === undefined ? `${left}% of` : `${left}% of ${right}`
  }
  const symbol = OPERATOR_SYMBOL[operation]
  return right === undefined ? `${left} ${symbol}` : `${left} ${symbol} ${right}`
}

function parseTyped(text: string): number | null {
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(text)) {
    return null
  }
  const value = Number(text)
  if (!Number.isFinite(value)) {
    return null
  }
  return value
}

function currentNumericValue(state: State): number | null {
  if (state.mode === 'result') {
    return state.exactValue
  }
  if (state.mode !== 'typing') {
    return null
  }
  return parseTyped(state.entryText)
}

function entryLabel(state: State): string {
  if (state.mode === 'result' && state.exactValue !== null) {
    return formatResult(state.exactValue)
  }
  return state.entryText
}

function applyDigit(state: State, digit: string): State {
  if (state.mode === 'result' || state.mode === 'empty') {
    return { ...state, mode: 'typing', entryText: digit, exactValue: null, message: null }
  }
  if (state.entryText === '0') {
    return { ...state, entryText: digit, message: null }
  }
  if (state.entryText === '-0') {
    return { ...state, entryText: `-${digit}`, message: null }
  }
  return { ...state, entryText: state.entryText + digit, message: null }
}

function applyDecimal(state: State): State {
  if (state.mode === 'result' || state.mode === 'empty') {
    return { ...state, mode: 'typing', entryText: '0.', exactValue: null, message: null }
  }
  if (state.entryText.includes('.')) {
    return { ...state, message: 'Only one decimal point' }
  }
  if (state.entryText === '-') {
    return { ...state, entryText: '-0.', message: null }
  }
  return { ...state, entryText: `${state.entryText}.`, message: null }
}

function applyBackspace(state: State): State {
  if (state.mode === 'empty') {
    return state
  }
  const source =
    state.mode === 'result' && state.exactValue !== null
      ? formatResult(state.exactValue)
      : state.entryText
  const next = source.slice(0, -1)
  if (next === '') {
    return { ...state, mode: 'empty', entryText: '', exactValue: null, message: null }
  }
  return { ...state, mode: 'typing', entryText: next, exactValue: null, message: null }
}

function applySign(state: State): State {
  if (state.mode === 'result' && state.exactValue !== null) {
    const next = -state.exactValue
    return { ...state, exactValue: next, entryText: formatResult(next), message: null }
  }
  if (state.mode === 'empty') {
    return { ...state, mode: 'typing', entryText: '-', exactValue: null, message: null }
  }
  if (state.entryText.startsWith('-')) {
    const rest = state.entryText.slice(1)
    if (rest === '') {
      return { ...state, mode: 'empty', entryText: '', exactValue: null, message: null }
    }
    return { ...state, entryText: rest, message: null }
  }
  return { ...state, entryText: `-${state.entryText}`, message: null }
}

function applyOperator(state: State, operator: BinaryOperation): State {
  if (state.pendingOp !== null && state.mode === 'typing') {
    return state
  }
  if (state.pendingOp !== null && state.mode === 'empty' && state.pendingValue !== null) {
    return {
      ...state,
      pendingOp: operator,
      expression: expressionFor(operator, state.pendingLabel),
      message: null,
    }
  }
  const value = currentNumericValue(state)
  if (value === null) {
    return { ...state, message: 'Enter a number' }
  }
  const label = entryLabel(state)
  return {
    ...state,
    pendingOp: operator,
    pendingValue: value,
    pendingLabel: label,
    mode: 'empty',
    entryText: '',
    exactValue: null,
    expression: expressionFor(operator, label),
    message: null,
  }
}

function reducer(state: State, action: ReducerAction): State {
  if (state.busy && action.type !== 'success' && action.type !== 'failure') {
    return state
  }
  switch (action.type) {
    case 'digit':
      return applyDigit(state, action.digit)
    case 'decimal':
      return applyDecimal(state)
    case 'backspace':
      return applyBackspace(state)
    case 'clear':
      return { ...initialState }
    case 'sign':
      return applySign(state)
    case 'operator':
      return applyOperator(state, action.operator)
    case 'message':
      return { ...state, message: action.text }
    case 'busy':
      return { ...state, busy: true, message: null, expression: action.expression }
    case 'success':
      return {
        ...state,
        busy: false,
        mode: 'result',
        entryText: formatResult(action.result),
        exactValue: action.result,
        pendingOp: null,
        pendingValue: null,
        pendingLabel: '',
        lastResult: action.result,
        expression: action.expression,
        message: null,
      }
    case 'failure':
      return { ...state, busy: false, message: action.text }
    default:
      return state
  }
}

function displayEntry(state: State): string {
  if (state.mode === 'empty' || state.entryText === '') {
    return '0'
  }
  return state.entryText
}

function displayLast(state: State): string {
  if (state.lastResult === null) {
    return '\u2014'
  }
  return formatResult(state.lastResult)
}

function actionFromKeyboard(event: KeyboardEvent): KeyAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return null
  }
  const key = event.key
  if (/^[0-9]$/.test(key)) {
    return { type: 'digit', digit: key }
  }
  if (key === '.') {
    return { type: 'decimal' }
  }
  if (key === 'Backspace') {
    return { type: 'backspace' }
  }
  if (key === 'Escape') {
    return { type: 'clear' }
  }
  if (key === 'Enter' || key === '=') {
    return { type: 'equals' }
  }
  if (key === '+') {
    return { type: 'operator', operator: 'add' }
  }
  if (key === '-') {
    return { type: 'operator', operator: 'subtract' }
  }
  if (key === '*') {
    return { type: 'operator', operator: 'multiply' }
  }
  if (key === '/') {
    return { type: 'operator', operator: 'divide' }
  }
  if (key === '^') {
    return { type: 'operator', operator: 'power' }
  }
  if (key === '%') {
    return { type: 'operator', operator: 'percent' }
  }
  if (key === 'r' || key === 'R') {
    return { type: 'sqrt' }
  }
  if (key === 'n' || key === 'N') {
    return { type: 'sign' }
  }
  return null
}

function errorText(error: unknown): string {
  if (error instanceof CalculationError) {
    return error.message
  }
  return 'Could not reach the calculator'
}

export function App() {
  const [state, dispatch] = useReducer(reducer, initialState)
  const busyRef = useRef(false)
  const onKeyRef = useRef<(action: KeyAction) => void>(() => {})

  function finish(error: unknown) {
    busyRef.current = false
    dispatch({ type: 'failure', text: errorText(error) })
  }

  function succeed(result: number, expression: string) {
    busyRef.current = false
    dispatch({ type: 'success', result, expression })
  }

  function submitEquals() {
    if (busyRef.current) {
      return
    }
    const right =
      state.pendingOp !== null && state.pendingValue !== null && state.mode === 'typing'
        ? parseTyped(state.entryText)
        : null
    if (state.pendingOp === null || state.pendingValue === null || right === null) {
      dispatch({ type: 'message', text: 'Enter a second number' })
      return
    }
    const operation = state.pendingOp
    const left = state.pendingValue
    const expression = expressionFor(operation, state.pendingLabel, state.entryText)
    busyRef.current = true
    dispatch({ type: 'busy', expression })
    void calculateBinary(operation, left, right).then(
      (result) => succeed(result, expression),
      finish,
    )
  }

  function submitSqrt() {
    if (busyRef.current) {
      return
    }
    const value = currentNumericValue(state)
    if (value === null) {
      dispatch({ type: 'message', text: 'Enter a number' })
      return
    }
    const expression = `\u221a(${entryLabel(state)})`
    busyRef.current = true
    dispatch({ type: 'busy', expression })
    void calculateSqrt(value).then(
      (result) => succeed(result, expression),
      finish,
    )
  }

  function onKey(action: KeyAction) {
    if (busyRef.current) {
      return
    }
    if (action.type === 'equals') {
      submitEquals()
      return
    }
    if (action.type === 'sqrt') {
      submitSqrt()
      return
    }
    dispatch(action)
  }

  onKeyRef.current = onKey

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const action = actionFromKeyboard(event)
      if (!action) {
        return
      }
      if ((action.type === 'equals' || action.type === 'sqrt') && event.repeat) {
        event.preventDefault()
        return
      }
      event.preventDefault()
      onKeyRef.current(action)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  return (
    <main className="calculator">
      <h1>Calculator</h1>
      <Display
        expression={state.expression}
        entry={displayEntry(state)}
        lastResult={displayLast(state)}
        message={state.message}
      />
      <Keypad disabled={state.busy} pressedOperator={state.pendingOp} onKey={onKey} />
    </main>
  )
}
