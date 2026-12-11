# sezzle-calculator frontend

React + TypeScript calculator. Each key that calculates sends one POST to the matching Go route. The page does not compute the result itself.

The paths, status codes, and JSON shapes match the API in `backend/`. One extra requirement from that code: every POST sends `Content-Type: application/json`. Without that header the API returns 400 and `{"error":"content type must be application/json"}`.

## Install

From this directory, with the Node.js already installed on the machine (this app was run with Node v25.9.0):

```bash
npm install
```

## Dev server

A live calculation needs the API. From `backend/`:

```bash
go run .
```

The API listens on port 8080 unless `PORT` is set. Then, from this directory:

```bash
npm run dev
```

Vite listens on port 5173. Open http://localhost:5173.

## Production build

```bash
npm run build
```

The output is `dist/`. Serve that as static files. Point `VITE_API_BASE_URL` at the API when you build, or leave it unset and proxy `/api` and `/health` on the same origin (the same way the dev server does).

## Tests

Unit tests mock `fetch`. They do not need the API process.

```bash
npm test
```

Coverage:

```bash
npx vitest run --coverage
```

That writes a `coverage/` directory. It is listed in the root `.gitignore`. Do not commit it.

## `VITE_API_BASE_URL`

The client reads `VITE_API_BASE_URL` when it builds a request. A trailing slash is removed. Example:

```bash
VITE_API_BASE_URL=http://localhost:8080 npm run dev
```

When the variable is unset or blank, requests use relative URLs such as `/api/v1/add`. The dev proxy and a later nginx proxy can then share one origin with the page.

## Proxy

`vite.config.ts` forwards `/api` and `/health` to `http://localhost:8080`. With the default relative URLs, the browser talks only to port 5173 and Vite forwards the API calls.

## Operations

There is no `/api/v1/calculate` route and the body has no operation field. Each operation is its own POST. A binary body is `{"a": number, "b": number}`. Square root sends `{"a": number}` only.

| Key | Method and path | Rule |
| --- | --- | --- |
| add | `POST /api/v1/add` | `a + b` |
| subtract | `POST /api/v1/subtract` | `a - b` |
| multiply | `POST /api/v1/multiply` | `a * b` |
| divide | `POST /api/v1/divide` | `a / b` |
| power | `POST /api/v1/power` | `a` raised to `b` |
| square root | `POST /api/v1/sqrt` | square root of `a`, sent immediately |
| percent | `POST /api/v1/percent` | `b` percent of `a`, which is `a * (b / 100)` |

HTTP 200 `{"result": number}` is success. HTTP 400 `{"error": string}` is shown in the readout, including `division by zero` and `square root of negative number`.

Percent on the keypad takes the percentage first and the base second. Enter 15, press %, enter 200, press equals. The readout says `15% of 200` and the result is 30. The request body is `{"a":200,"b":15}` so it matches the API meaning: `b` percent of `a`.

The displayed result uses 12 significant digits, so a value such as `0.30000000000000004` shows as `0.3`. The next operation still sends the raw API number. A negative result stays negative and can be the first operand of the next operation.

Empty entry, a second decimal point, and equals before a second operand show a short message and do not call `fetch`. A lone minus sign is still empty. The keypad ignores further input while a request is in flight.

## Negative numbers

`+/−` toggles the sign of the current entry. Press it before any digits to start a negative number. It is not the subtract key. On the keyboard, `n` does the same thing. Subtract stays on `−` and the `-` key.

## Keyboard

| Key | Action |
| --- | --- |
| `0`–`9` | digit |
| `.` | decimal point |
| Backspace | delete the last character |
| Escape | clear |
| Enter or `=` | equals |
| `+` `-` `*` `/` | add, subtract, multiply, divide |
| `^` | power |
| `%` | percent |
| `r` | square root |
| `n` | toggle sign |

Buttons have accessible names and a visible outline while focused from the keyboard. A key shows its shortcut under the symbol when that shortcut is not already the label: Esc, Bksp, n, r, /, *, -, ^, and Enter.

## Libraries

Direct packages:

- `react` and `react-dom` — UI
- `vite` — dev server, proxy, production build, and the built-in JSX transform. `@vitejs/plugin-react` is not used
- `typescript` — `strict` is on
- `vitest` and `jsdom` — unit tests in a browser-like DOM
- `@testing-library/react` and `@testing-library/user-event` — render the keypad and drive it with clicks and keys
- `@types/react` and `@types/react-dom` — TypeScript's React types ship separately from `react` and `react-dom`
- `@vitest/coverage-v8` — Vitest does not include a coverage provider, and `vitest run --coverage` needs this one

No component library, CSS framework, or state library. Styling is plain CSS in `src/index.css`.

## Docker

[`Dockerfile`](Dockerfile) builds the Vite production bundle, then copies it into nginx. The image build leaves `VITE_API_BASE_URL` unset, so the bundle keeps relative URLs. nginx serves the static app and proxies `/api/` and `/health`.

The root Compose file publishes this service at http://localhost:8080 and runs three backend replicas. nginx load-balances those replicas with its default round-robin upstream. See the [root README](../README.md).
