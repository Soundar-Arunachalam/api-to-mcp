# ADR 0002: Streamable HTTP runs stateless

Status: accepted (2026-12-13, v0.2.0)

## Context

The MCP Streamable HTTP transport supports both stateful operation (session
ids, resumability, GET channels) and stateless operation (each POST is
self-contained). The SDK's stateless pattern recreates the server/transport
pair per request and answers with plain JSON.

## Decision

Streamable HTTP is served at `POST /mcp` in **stateless mode**
(`sessionIdGenerator: undefined`, `enableJsonResponse: true`). Every request
gets a fresh `McpServer` + `StreamableHTTPServerTransport` pair, and the
response is always JSON rather than an SSE stream.

## Consequences

- No session store, no session expiry, no DELETE handling — the implementation
  stays small enough to reason about for a CLI tool.
- Horizontal scaling is trivial: no sticky sessions.
- Server-initiated notifications and resumability are unavailable; tool calls
  are request/response, which matches what an OpenAPI-backed tool server needs.
  Upgrade path: switch to session-per-client by generating session ids and
  routing GET/DELETE through a session map, as the SSE transport already does.
