import { afterEach, describe, expect, it, vi } from 'vitest'
import { CalculationError, calculateBinary, calculateSqrt, type BinaryOperation } from './calculate'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function requestBody(init: RequestInit | undefined): unknown {
  return JSON.parse(String(init?.body))
}

describe('calculate', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('posts each binary operation with a and b', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(async () => jsonResponse(200, { result: 1 }))

    const cases: Array<[BinaryOperation, number, number, { a: number; b: number }]> = [
      ['add', 2, 3, { a: 2, b: 3 }],
      ['subtract', 5, 3, { a: 5, b: 3 }],
      ['multiply', -4, -2, { a: -4, b: -2 }],
      ['divide', -8, 2, { a: -8, b: 2 }],
      ['power', -2, 3, { a: -2, b: 3 }],
    ]

    for (const [operation, left, right, body] of cases) {
      await calculateBinary(operation, left, right)
      const call = fetchMock.mock.calls.at(-1)
      expect(call?.[0]).toBe(`/api/v1/${operation}`)
      expect(call?.[1]).toMatchObject({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      expect(requestBody(call?.[1])).toEqual(body)
    }
  })

  it('sends a negative add as negative JSON numbers', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(jsonResponse(200, { result: -5 }))

    await expect(calculateBinary('add', -2, -3)).resolves.toBe(-5)

    const call = fetchMock.mock.calls[0]
    expect(call?.[0]).toBe('/api/v1/add')
    expect(requestBody(call?.[1])).toEqual({ a: -2, b: -3 })
    expect(String(call?.[1]?.body)).toContain('-2')
    expect(String(call?.[1]?.body)).toContain('-3')
  })

  it('posts percent as b percent of a', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(jsonResponse(200, { result: 30 }))

    await expect(calculateBinary('percent', 15, 200)).resolves.toBe(30)

    const call = fetchMock.mock.calls[0]
    expect(call?.[0]).toBe('/api/v1/percent')
    expect(requestBody(call?.[1])).toEqual({ a: 200, b: 15 })
  })

  it('posts square root with a only', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(jsonResponse(200, { result: 3 }))

    await expect(calculateSqrt(9)).resolves.toBe(3)

    const call = fetchMock.mock.calls[0]
    expect(call?.[0]).toBe('/api/v1/sqrt')
    expect(requestBody(call?.[1])).toEqual({ a: 9 })
    expect(Object.keys(requestBody(call?.[1]) as object)).toEqual(['a'])
  })

  it('uses a relative URL when VITE_API_BASE_URL is unset', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(jsonResponse(200, { result: 4 }))

    await calculateBinary('multiply', 2, 2)

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/multiply')
  })

  it('prefixes VITE_API_BASE_URL and strips a trailing slash', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://example.test/')
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(jsonResponse(200, { result: 4 }))

    await calculateBinary('add', 1, 1)

    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://example.test/api/v1/add')
  })

  it('surfaces the backend error string', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(async () => jsonResponse(400, { error: 'division by zero' }))

    const pending = calculateBinary('divide', 1, 0)
    await expect(pending).rejects.toBeInstanceOf(CalculationError)
    await expect(pending).rejects.toThrow('division by zero')
  })

  it('reports a network failure without calling the result a success', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockRejectedValue(new TypeError('offline'))

    await expect(calculateSqrt(4)).rejects.toThrow('Could not reach the calculator')
  })
})
