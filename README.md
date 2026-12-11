# sezzle-calculator

A calculator with a React UI and a Go API. The page sends one request per operation. The API does the arithmetic.

## Coverage

### Backend

[![backend coverage](https://sergio-abreu.github.io/sezzle-calculator/badges/backend.svg)](https://github.com/sergio-abreu/sezzle-calculator/actions)

### Frontend

[![frontend coverage](https://sergio-abreu.github.io/sezzle-calculator/badges/frontend.svg)](https://github.com/sergio-abreu/sezzle-calculator/actions)

Pushes to the default branch run both test suites and publish these badges with [coverage-badge](https://github.com/marketplace/actions/coverage-badge). The action writes `badges/coverage.svg` on the `gh-pages` branch; the workflow keeps a copy for each service. GitHub Pages must serve that branch from `/`. The badge percentage is the lowest of lines, statements, functions, and branches. For the backend, those four figures are the Go statement total. Local commands are in [Tests](#tests). Coverage files are generated locally and are not committed.

Operations:

| Method | Path | Rule |
| --- | --- | --- |
| GET | `/health` | `{"status":"ok"}` |
| POST | `/api/v1/add` | `a + b` |
| POST | `/api/v1/subtract` | `a - b` |
| POST | `/api/v1/multiply` | `a * b` |
| POST | `/api/v1/divide` | `a / b` |
| POST | `/api/v1/power` | `a` raised to `b` |
| POST | `/api/v1/sqrt` | square root of `a` |
| POST | `/api/v1/percent` | `b` percent of `a`, defined as `a * (b / 100)` |

## Prerequisites

- Go
- Node (this frontend was run with Node v25.9.0)
- Docker, with the Compose plugin (`docker compose`)

## Run locally

Local development binds the Go server to host port 8080. The Compose stack publishes the same host port. Run one of them at a time.

### Backend

From `backend/`:

```bash
go run .
```

The process listens on the `PORT` environment variable, default `8080`. [`backend/main.go`](backend/main.go) is the entrypoint. The HTTP server uses the Gin engine and sets `ReadHeaderTimeout` to 5 seconds.

```bash
PORT=9090 go run .
```

### Frontend

From `frontend/`, with the API already running:

```bash
npm install
npm run dev
```

Vite listens on port 5173. Open http://localhost:5173.

The client uses relative URLs such as `/api/v1/add` when `VITE_API_BASE_URL` is unset. [`frontend/vite.config.ts`](frontend/vite.config.ts) proxies `/api` and `/health` to `http://localhost:8080`, so the browser talks only to port 5173.

## Tests

Coverage files are generated locally and are not committed. The root `.gitignore` lists `coverage.out`, `*.out`, and `coverage/`.

### Backend

From `backend/`:

```bash
go test ./...
```

Unit tests cover `Calculator` methods. End-to-end tests boot the Gin engine and cover one happy path per endpoint.

Coverage:

```bash
go test ./... -coverprofile=coverage.out && go tool cover -func=coverage.out
```

### Frontend

From `frontend/`. Unit tests mock `fetch` and do not need the API process.

```bash
npm test
```

Coverage:

```bash
npx vitest run --coverage
```

That writes a `coverage/` directory.

## Full stack

From the repository root. This starts three backend replicas and nginx in front of them. Open http://localhost:8080.

```bash
docker compose up --build -d
```

That command starts three backend containers with this Compose file. `docker compose ps` shows three `backend` containers and one `frontend` container. The backend containers do not publish a host port. Host port 8080 is nginx.

Stop the stack with:

```bash
docker compose down
```

`docker compose logs frontend` shows `upstream=<address>` on proxied requests.

## Round-robin

[`docker-compose.yml`](docker-compose.yml) sets `deploy.replicas: 3` on the `backend` service. The frontend service waits until that service's healthcheck is healthy, so all three replicas exist before nginx is configured.

At frontend container start, [`frontend/docker-entrypoint.sh`](frontend/docker-entrypoint.sh) queries Docker's embedded DNS at `127.0.0.11` for every A record of the service name `backend`. It writes an nginx upstream with one `server <address>:8080` line per replica. nginx's default upstream method is round-robin. The config does not set `ip_hash`, `least_conn`, or `hash`. The image runs one nginx worker, so successive proxied requests rotate across those addresses.

The frontend container exits if fewer than three addresses are found, so a single-address upstream cannot start.

## API reference

Binary routes require JSON numbers `a` and `b`. `POST /api/v1/sqrt` requires `a` and ignores `b` when `b` is present. A missing or null field is not the same as `0`: `{"a":1,"b":0}` is a present zero, and `{"a":1}` on a binary route is `400` with `{"error":"missing b"}`.

Every POST sends `Content-Type: application/json`.

Negative numbers are valid operands. Zero is valid except as the divisor.

`math.Pow(0, 0)` is `1`, so `0` raised to `0` returns `{"result":1}`.

Results are IEEE-754 `float64`. Values such as `0.1 + 0.2` are not exact decimal fractions. This API does not do decimal or currency rounding.

Success is HTTP `200` and `{"result":<number>}`. A failure the client can fix is HTTP `400` and `{"error":"<message>"}`:

- `content type must be application/json`
- `malformed json`
- `missing a` / `missing b`
- `a must be a number` / `b must be a number`
- `division by zero`
- `non-finite result` (a non-finite operand, or a result that is `NaN` or `Inf`)
- `square root of negative number`

An unknown path returns `404` and `{"error":"not found"}`. A wrong method on a known path returns `405` and `{"error":"method not allowed"}`.

Curls against Docker use the published frontend port and the nginx proxy. The examples below use http://localhost:8080, which is that port when the stack is running, and the Go server when it is running locally.

Health:

```bash
curl -s http://localhost:8080/health
```

```json
{"status":"ok"}
```

Add, with a negative operand (`-2 + -3`):

```bash
curl -s -X POST http://localhost:8080/api/v1/add \
  -H 'Content-Type: application/json' \
  -d '{"a":-2,"b":-3}'
```

```json
{"result":-5}
```

Subtract:

```bash
curl -s -X POST http://localhost:8080/api/v1/subtract \
  -H 'Content-Type: application/json' \
  -d '{"a":5,"b":3}'
```

```json
{"result":2}
```

Multiply (`-4 * -2`):

```bash
curl -s -X POST http://localhost:8080/api/v1/multiply \
  -H 'Content-Type: application/json' \
  -d '{"a":-4,"b":-2}'
```

```json
{"result":8}
```

Divide (`-8 / 2`):

```bash
curl -s -X POST http://localhost:8080/api/v1/divide \
  -H 'Content-Type: application/json' \
  -d '{"a":-8,"b":2}'
```

```json
{"result":-4}
```

Division by zero (HTTP 400):

```bash
curl -s -X POST http://localhost:8080/api/v1/divide \
  -H 'Content-Type: application/json' \
  -d '{"a":1,"b":0}'
```

```json
{"error":"division by zero"}
```

Power (`-2` raised to `3`). `0` raised to `0` is `1`, matching `math.Pow`.

```bash
curl -s -X POST http://localhost:8080/api/v1/power \
  -H 'Content-Type: application/json' \
  -d '{"a":-2,"b":3}'
```

```json
{"result":-8}
```

Square root:

```bash
curl -s -X POST http://localhost:8080/api/v1/sqrt \
  -H 'Content-Type: application/json' \
  -d '{"a":9}'
```

```json
{"result":3}
```

Square root of a negative number (HTTP 400):

```bash
curl -s -X POST http://localhost:8080/api/v1/sqrt \
  -H 'Content-Type: application/json' \
  -d '{"a":-9}'
```

```json
{"error":"square root of negative number"}
```

Percent (`15` percent of `-200`, which is `-200 * (15 / 100)`):

```bash
curl -s -X POST http://localhost:8080/api/v1/percent \
  -H 'Content-Type: application/json' \
  -d '{"a":-200,"b":15}'
```

```json
{"result":-30}
```

Invalid JSON (HTTP 400). The `Content-Type` header is still required; without it the error is `content type must be application/json`.

```bash
curl -s -X POST http://localhost:8080/api/v1/add \
  -H 'Content-Type: application/json' \
  -d '{'
```

```json
{"error":"malformed json"}
```

## Design decisions and assumptions

- Gin is the HTTP adapter. Testify supplies `assert` and `require` in tests. No other direct Go module is added. CORS is a small in-process middleware, not `gin-contrib/cors`. JSON numbers, `math` (including `math.Pow` and `math.Sqrt`), and `http.Server` are the Go standard library. Gin and Testify pull in their own transitive dependencies.
- Arithmetic lives on a `Calculator` struct. Handlers decode JSON and call methods. They do not reimplement the arithmetic.
- Operands and results are `float64`. That has a precision limit: `0.1 + 0.2` is not an exact decimal. `math.Pow` defines `0` raised to `0` as `1`.
- Percent means `b` percent of `a`, computed as `a * (b / 100)`.
- Square root is unary. Power, percent, and the four basic operations are binary.
- Negative operands are valid. The square root of a negative number is HTTP 400.
- Non-finite results are HTTP 400 errors (`non-finite result`).
- The frontend validates the shape of input and renders API results. It does not implement the operations.
- There is one endpoint per operation. There is no `/api/v1/calculate` route and the body has no operation field.
- The UI uses relative URLs. The Vite proxy serves them in local dev. nginx serves them in Docker. The frontend image build does not set `VITE_API_BASE_URL`.
- Three backend replicas sit behind nginx round-robin. One URL is published.
- CORS allows any origin (`Access-Control-Allow-Origin: *`) because the API is stateless and uses no credentials. Allowed methods are `GET`, `POST`, and `OPTIONS`. The allowed request header is `Content-Type`. `Access-Control-Allow-Credentials` is not set. An `OPTIONS` preflight returns `204`.
- Power, square root, and percent were listed as optional in the brief and are included.

### Libraries

Backend, direct modules:

- `github.com/gin-gonic/gin` — HTTP routing, recovery, and the handler engine.
- `github.com/stretchr/testify` — `assert` and `require` in tests.

Frontend, direct packages:

- `react` and `react-dom` — UI
- `vite` — dev server, proxy, production build, and the built-in JSX transform. `@vitejs/plugin-react` is not used
- `typescript` — `strict` is on
- `vitest` and `jsdom` — unit tests in a browser-like DOM
- `@testing-library/react` and `@testing-library/user-event` — render the keypad and drive it with clicks and keys
- `@types/react` and `@types/react-dom` — TypeScript's React types ship separately from `react` and `react-dom`
- `@vitest/coverage-v8` — Vitest does not include a coverage provider, and `vitest run --coverage` needs this one

No component library, CSS framework, or state library. Styling is plain CSS in `frontend/src/index.css`.

## Repository map

- [`backend/`](backend/README.md) — Go API. [`backend/main.go`](backend/main.go) is the process entrypoint. `internal/calculator` holds the arithmetic. `internal/httpapi` is the Gin adapter. `Dockerfile` builds the replica image.
- [`frontend/`](frontend/README.md) — React UI. `src/` is the page, the keypad, and the API client. `Dockerfile` builds the static app and the nginx proxy. `docker-entrypoint.sh` writes the upstream from Docker DNS.
- [`docker-compose.yml`](docker-compose.yml) — three backend replicas and the published frontend.

## Left out

Persistence, authentication, and operations beyond the seven above.
