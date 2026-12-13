# ADR 0003: McpServer instances are created per request/session

Status: accepted (2026-12-13, v0.2.0)

## Context

An `McpServer` instance from the MCP SDK binds to a single transport
connection. Serving multiple concurrent sessions (SSE) or stateless requests
(Streamable HTTP) therefore needs more than one instance.

## Decision

Tool registration is extracted into a factory, `createMcpServer(tools, config)`
(`src/server.ts`). The spec is loaded and mapped **once** at startup; the
factory only re-registers the already-mapped tools on a new instance, which is
pure in-memory work. Transports call the factory once per request (HTTP) or
once per session (SSE); stdio uses one instance for the process lifetime.

## Consequences

- All transports share one registration code path — a tool bug is fixed in
  exactly one place.
- The factory is cheap enough to call per request; if it ever stops being
  (e.g. large specs), instances can be pooled without changing callers.
