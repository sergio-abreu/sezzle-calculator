# sezzle-calculator backend

Go REST API for calculator operations. Arithmetic lives on the `Calculator` struct in `internal/calculator`. Gin is only the HTTP adapter: handlers validate the request, call a `Calculator` method, and write the JSON response. They do not reimplement the arithmetic.

The API stores nothing and uses no credentials. CORS allows any origin (`Access-Control-Allow-Origin: *`), methods `GET`, `POST`, and `OPTIONS`, and the `Content-Type` header. `Access-Control-Allow-Credentials` is not set. An `OPTIONS` preflight returns `204` with those headers.

## Run

From this directory:

```bash
go run .
```

The process listens on the `PORT` environment variable, default `8080`. The HTTP server uses the Gin engine as its handler and sets `ReadHeaderTimeout` to 5 seconds.

```bash
PORT=9090 go run .
```

## Tests

Unit tests exercise only `Calculator` methods. End-to-end tests boot the Gin engine and send one happy-path HTTP request per route.

```bash
go test ./...
```

Coverage (do not commit the output file):

```bash
go test ./... -coverprofile=coverage.out && go tool cover -func=coverage.out
```

## Libraries

Direct modules:

- `github.com/gin-gonic/gin` — HTTP routing, recovery, and the handler engine. CORS is a small in-process middleware, not `gin-contrib/cors`.
- `github.com/stretchr/testify` — `assert` and `require` in tests.

JSON numbers, `math` (including `math.Pow` and `math.Sqrt`), and the `http.Server` underneath Gin are the Go standard library. No other modules are added on purpose. Gin and Testify pull in their own transitive dependencies.

## Operations

| Method | Path | Rule |
| --- | --- | --- |
| GET | `/health` | `{"status":"ok"}` |
| POST | `/api/v1/add` | `a + b` |
| POST | `/api/v1/subtract` | `a - b` |
| POST | `/api/v1/multiply` | `a * b` |
| POST | `/api/v1/divide` | `a / b` |
| POST | `/api/v1/power` | `a` raised to `b` via `math.Pow` |
| POST | `/api/v1/sqrt` | square root of `a` |
| POST | `/api/v1/percent` | `b` percent of `a`, defined as `a * (b / 100)` |

Binary routes require JSON numbers `a` and `b`. `POST /api/v1/sqrt` requires `a` and ignores `b` when `b` is present. A missing or null field is not the same as `0`: `{"a":1,"b":0}` is a present zero, and `{"a":1}` on a binary route is `400` with `{"error":"missing b"}`.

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

## Examples

Health:

```bash
curl -s http://localhost:8080/health
```

```json
{"status":"ok"}
```

Add (`-2 + -3`):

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

Division by zero:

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

Percent (`15` percent of `-200`, which is `-200 * (15 / 100)`):

```bash
curl -s -X POST http://localhost:8080/api/v1/percent \
  -H 'Content-Type: application/json' \
  -d '{"a":-200,"b":15}'
```

```json
{"result":-30}
```

## Docker

[`Dockerfile`](Dockerfile) is a multi-stage build. It compiles a static Linux binary, runs it as a non-root user, and listens on port 8080. The image healthcheck calls `GET /health`.

The root Compose file starts three replicas of this service and does not publish their ports. nginx in the frontend container is the published service at http://localhost:8080. See the [root README](../README.md).
