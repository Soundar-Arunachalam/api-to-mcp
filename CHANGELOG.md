# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
