# ADR 0004: Keep the legacy SSE transport alongside Streamable HTTP

Status: accepted (2026-12-13, v0.2.0)

## Context

The MCP spec's original HTTP transport was a two-endpoint design (SSE stream
plus a POST message endpoint). Streamable HTTP supersedes it, but some
established clients still speak only the older protocol.

## Decision

`--transport sse` serves the legacy protocol at `GET /sse` and
`POST /messages?sessionId=...`, with one `McpServer`/`SSEServerTransport`
pair per session tracked in an in-process map. New integrations should use
`--transport http` (Streamable HTTP).

## Consequences

- Older clients keep working through the same tool surface.
- SSE sessions are stateful and in-process, so unlike the Streamable HTTP
  mode this transport does not scale beyond a single instance without external
  session routing. Acceptable for a CLI-run dev tool; documented rather than
  solved.
- When the client ecosystem completes the move to Streamable HTTP, this
  transport can be dropped with one release note.
