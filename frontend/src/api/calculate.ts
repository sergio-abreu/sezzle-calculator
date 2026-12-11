export type BinaryOperation =
  | 'add'
  | 'subtract'
  | 'multiply'
  | 'divide'
  | 'power'
  | 'percent'

export class CalculationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CalculationError'
  }
}

function apiBase(): string {
  const raw = import.meta.env.VITE_API_BASE_URL
  if (typeof raw !== 'string') {
    return ''
  }
  const trimmed = raw.trim().replace(/\/+$/, '')
  return trimmed
}

type Payload = { a: number; b?: number }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

async function post(path: string, body: Payload): Promise<number> {
  let response: Response
  try {
    response = await fetch(`${apiBase()}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new CalculationError('Could not reach the calculator')
  }

  let data: unknown
  try {
    data = await response.json()
  } catch {
    throw new CalculationError('Unexpected response')
  }

  if (response.ok && isRecord(data) && typeof data.result === 'number') {
    return data.result
  }

  if (isRecord(data) && typeof data.error === 'string' && data.error !== '') {
    throw new CalculationError(data.error)
  }

  throw new CalculationError('Unexpected response')
}

/**
 * left is the first number entered and right is the second.
 * Percent is b percent of a: the first entry is the percentage (b)
 * and the second is the base (a), so 15 then 200 posts {"a":200,"b":15}.
 */
export function calculateBinary(
  operation: BinaryOperation,
  left: number,
  right: number,
): Promise<number> {
  if (operation === 'percent') {
    return post('/api/v1/percent', { a: right, b: left })
  }
  return post(`/api/v1/${operation}`, { a: left, b: right })
}

export function calculateSqrt(value: number): Promise<number> {
  return post('/api/v1/sqrt', { a: value })
}
