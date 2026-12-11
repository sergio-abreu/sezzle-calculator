export type DisplayProps = {
  expression: string
  entry: string
  lastResult: string
  message: string | null
}

export function Display({ expression, entry, lastResult, message }: DisplayProps) {
  return (
    <div className="readout" aria-live="polite" aria-atomic="true">
      <p className="expression">{expression}</p>
      <p className="row">
        <span className="label">Entry</span>
        <span className="value">{entry}</span>
      </p>
      <p className="row last-result">
        <span className="label">Last result</span>
        <span className="value">{lastResult}</span>
      </p>
      {message ? <p className="message">{message}</p> : null}
    </div>
  )
}
