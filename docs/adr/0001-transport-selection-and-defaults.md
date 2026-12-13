# ADR 0001: Transport selection and secure defaults

Status: accepted (2026-12-13, v0.2.0)

## Context

MCP servers can expose tools over stdio (single local client) or over HTTP
(multiple/remote clients). api-to-mcp launched as a stdio-only CLI; supporting
HTTP and SSE transports makes the generated tool surface reachable by remote
MCP clients and shared deployments.

## Decision

- `--transport stdio|http|sse` with **stdio as the default**.
- HTTP binds to `127.0.0.1:3000` by default (`--host`, `--port` to override).
- A stderr warning prints whenever the bind address is not loopback.

## Consequences

- Existing users' client configs keep working unchanged.
- Serving over HTTP exposes the upstream API to whoever can reach the listener;
  the loopback default plus the non-loopback warning make that exposure
  deliberate rather than accidental.
- Inbound authentication for the HTTP/SSE listeners is out of scope for v0.2
  (the tool forwards `API_TOKEN` for *outbound* calls). Upgrade path: validate
  a bearer token or check `Origin` before connecting a session.
