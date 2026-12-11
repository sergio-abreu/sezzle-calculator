import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function fieldValue(label: string): string {
  const labelNode = screen.getByText(label)
  const value = labelNode.nextElementSibling
  if (!(value instanceof HTMLElement)) {
    throw new Error(`missing value for ${label}`)
  }
  return value.textContent ?? ''
}

async function press(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) {
    await user.click(screen.getByRole('button', { name }))
  }
}

function requestBody(init: RequestInit | undefined): unknown {
  return JSON.parse(String(init?.body))
}

describe('calculator', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('adds two negative numbers and shows the result', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(jsonResponse(200, { result: -5 }))
    const user = userEvent.setup()
    render(<App />)

    await press(user, 'toggle sign', '2', 'add', 'toggle sign', '3', 'equals')

    await waitFor(() => {
      expect(fieldValue('Last result')).toBe('-5')
    })
    expect(fieldValue('Entry')).toBe('-5')
    const call = fetchMock.mock.calls[0]
    expect(call?.[0]).toBe('/api/v1/add')
    expect(call?.[1]).toMatchObject({ method: 'POST' })
    expect(requestBody(call?.[1])).toEqual({ a: -2, b: -3 })
  })

  it('shows a percent expression and posts b percent of a', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(jsonResponse(200, { result: 30 }))
    const user = userEvent.setup()
    render(<App />)

    await press(user, '1', '5', 'percent', '2', '0', '0', 'equals')

    await waitFor(() => {
      expect(fieldValue('Last result')).toBe('30')
    })
    expect(screen.getByText('15% of 200')).toBeTruthy()
    const call = fetchMock.mock.calls[0]
    expect(call?.[0]).toBe('/api/v1/percent')
    expect(requestBody(call?.[1])).toEqual({ a: 200, b: 15 })
  })

  it('takes a square root immediately and omits b', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(jsonResponse(200, { result: 3 }))
    const user = userEvent.setup()
    render(<App />)

    await press(user, '9', 'square root')

    await waitFor(() => {
      expect(fieldValue('Entry')).toBe('3')
    })
    const call = fetchMock.mock.calls[0]
    expect(call?.[0]).toBe('/api/v1/sqrt')
    expect(requestBody(call?.[1])).toEqual({ a: 9 })
  })

  it('renders a backend division by zero error', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(jsonResponse(400, { error: 'division by zero' }))
    const user = userEvent.setup()
    render(<App />)

    await press(user, '8', 'divide', '0', 'equals')

    expect(await screen.findByText('division by zero')).toBeTruthy()
    expect(fieldValue('Last result')).toBe('\u2014')
  })

  it('rejects an empty square root, a lone minus, equals too early, and a second decimal without fetching', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    render(<App />)

    await press(user, 'square root')
    expect(screen.getByText('Enter a number')).toBeTruthy()

    await press(user, 'toggle sign', 'square root')
    expect(screen.getByText('Enter a number')).toBeTruthy()
    expect(fieldValue('Entry')).toBe('-')

    await press(user, 'clear', 'equals')
    expect(screen.getByText('Enter a second number')).toBeTruthy()

    await press(user, '5', 'add', 'equals')
    expect(screen.getByText('Enter a second number')).toBeTruthy()

    await press(user, 'clear', '1', 'decimal point', 'decimal point')
    expect(screen.getByText('Only one decimal point')).toBeTruthy()
    expect(fieldValue('Entry')).toBe('1.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('labels keyboard shortcuts that differ from the button face', () => {
    render(<App />)
    for (const shortcut of ['Esc', 'Bksp', 'n', 'r', '/', '*', '-', '^', 'Enter']) {
      expect(screen.getByText(shortcut)).toBeTruthy()
    }
  })

  it('toggles the sign and clears the entry', async () => {
    const user = userEvent.setup()
    render(<App />)

    await press(user, 'toggle sign')
    expect(fieldValue('Entry')).toBe('-')

    await press(user, '2')
    expect(fieldValue('Entry')).toBe('-2')

    await press(user, 'toggle sign')
    expect(fieldValue('Entry')).toBe('2')

    await press(user, '3', 'clear')
    expect(fieldValue('Entry')).toBe('0')
    expect(fieldValue('Last result')).toBe('\u2014')
  })

  it('hides floating-point noise but sends the raw result next', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    const noisy = 0.30000000000000004
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { result: noisy }))
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { result: 1.3 }))
    const user = userEvent.setup()
    render(<App />)

    await press(user, '1', 'add', '2', 'equals')
    await waitFor(() => {
      expect(fieldValue('Entry')).toBe('0.3')
    })
    expect(fieldValue('Last result')).toBe('0.3')

    await press(user, 'add', '1', 'equals')
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
    })
    expect(requestBody(fetchMock.mock.calls[1]?.[1])).toEqual({ a: noisy, b: 1 })
  })

  it('calculates from the keyboard', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(jsonResponse(200, { result: -5 }))
    const user = userEvent.setup()
    render(<App />)

    await user.keyboard('n2+n3=')

    await waitFor(() => {
      expect(fieldValue('Last result')).toBe('-5')
    })
    expect(requestBody(fetchMock.mock.calls[0]?.[1])).toEqual({ a: -2, b: -3 })
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/add')
  })

  it('ignores a second submit while a request is in flight', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)
    let resolveFetch: (response: Response) => void = () => {}
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
    )
    const user = userEvent.setup()
    render(<App />)

    await press(user, '2', 'add', '3')
    const equals = screen.getByRole('button', { name: 'equals' })
    await user.click(equals)

    await waitFor(() => {
      expect((equals as HTMLButtonElement).disabled).toBe(true)
    })
    await user.keyboard('=')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    resolveFetch(jsonResponse(200, { result: 5 }))
    await waitFor(() => {
      expect(fieldValue('Last result')).toBe('5')
    })
  })
})
