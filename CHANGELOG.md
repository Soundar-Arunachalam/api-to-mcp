# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-13

### Added

- `--transport stdio|http|sse` flag (default `stdio`, fully backwards compatible).
- Streamable HTTP transport (the current MCP HTTP standard) at `POST /mcp`, running stateless so instances scale without sticky sessions ([ADR 0002](docs/adr/0002-stateless-streamable-http.md)).
- Legacy SSE transport for older clients at `GET /sse` + `POST /messages` ([ADR 0004](docs/adr/0004-legacy-sse-transport.md)).
- `--host` (default `127.0.0.1`) and `--port` (default `3000`) flags for the network transports ([ADR 0001](docs/adr/0001-transport-selection-and-defaults.md)).

### Fixed

- Specs declaring relative server URLs (e.g. `/api/v3`) now resolve against the spec's own URL when loaded over HTTP, and fail with a clear message telling you to pass `--base-url` when loaded from a local file — previously the relative path silently became the base URL and every call failed.

## [0.1.2] - 2026-12-13

### Added

- GitHub Packages publishing: every release is also published as `@soundar-arunachalam/api-to-mcp` on `npm.pkg.github.com`.

## [0.1.1] - 2026-12-13

### Changed

- Package renamed to `@persistblue/api-to-mcp` — the unscoped `api-to-mcp` name is owned by another publisher. CLI command is unchanged.

### Added

- npm publishing enabled: every `v*` tag now publishes to npm alongside the GitHub Release.

## [0.1.0] - 2026-12-13

### Added

- `@persistblue/api-to-mcp` CLI that converts any OpenAPI 3.0/3.1 spec (local file or URL, JSON or YAML) into a runnable `stdio` MCP server.
- Automatic `$ref` dereferencing and base-URL resolution (with `--base-url` override and server-variable defaults).
- Dynamic tool generation from `operationId` (sanitized, deduplicated) with Zod input schemas covering path params, query params, and JSON request bodies.
- `Authorization: Bearer <API_TOKEN>` attachment from the environment.
- Errors (network failures, non-2xx responses) surfaced as `isError` tool results so the LLM can self-correct.
