FROM golang:1.26-alpine AS build

WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/calculator .

FROM alpine:3.22

RUN apk add --no-cache wget \
    && adduser -D -u 65532 -h /home/app app
COPY --from=build /out/calculator /usr/local/bin/calculator

USER app
EXPOSE 8080
HEALTHCHECK --interval=5s --timeout=3s --start-period=5s --retries=10 \
    CMD wget -q -O /dev/null --no-hsts http://127.0.0.1:8080/health
ENTRYPOINT ["/usr/local/bin/calculator"]
