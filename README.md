# @persistblue/api-to-mcp

Convert any [OpenAPI](https://spec.openapis.org/) 3.0/3.1 spec — local file or URL, JSON or YAML — into a runnable [MCP](https://modelcontextprotocol.io/) server over `stdio`. Every matching operation becomes an MCP tool the LLM can call.

Requires Node.js 20+.

## Install

```sh
npm install -g @persistblue/api-to-mcp
```

Also available on [GitHub Packages](https://github.com/Soundar-Arunachalam?tab=packages) as `@soundar-arunachalam/api-to-mcp` (requires authenticating npm with a GitHub token).
```

Or run it without installing:

```sh
npx -y @persistblue/api-to-mcp --spec https://petstore3.swagger.io/api/v3/openapi.json
```

## Usage

```sh
api-to-mcp --spec <path-or-url> [--base-url <url>] [--methods <list>]
```

| Flag | Required | Default | Description |
| --- | --- | --- | --- |
| `--spec` | yes | — | Path or URL to an OpenAPI 3.0/3.1 spec (JSON or YAML) |
| `--base-url` | no | `spec.servers[0].url` | Override the base URL for outgoing requests |
| `--methods` | no | `GET,POST` | Comma-separated HTTP methods to expose as tools |
| `--transport` | no | `stdio` | `stdio`, `http` (Streamable HTTP at `/mcp`), or `sse` (legacy, at `/sse`) |
| `--host` | no | `127.0.0.1` | Bind address for `http`/`sse` transports |
| `--port` | no | `3000` | Port for `http`/`sse` transports |

Authentication: set the `API_TOKEN` environment variable to have `Authorization: Bearer <token>` attached to every outgoing request.

Example — expose GET and PUT operations from a local spec against a different environment:

```sh
API_TOKEN=sk-... api-to-mcp --spec ./openapi.yaml --base-url https://staging.example.com --methods GET,PUT
```

All logs go to **stderr**; **stdout** is reserved for the MCP protocol.

## MCP client config

### Claude Desktop

`claude_desktop_config.json` (Settings → Developer → Edit Config):

```json
{
  "mcpServers": {
    "petstore": {
      "command": "npx",
      "args": ["-y", "@persistblue/api-to-mcp", "--spec", "https://petstore3.swagger.io/api/v3/openapi.json"],
      "env": { "API_TOKEN": "your-token" }
    }
  }
}
```

### Cursor

`.cursor/mcp.json` (Cursor Settings → MCP → Add global MCP server):

```json
{
  "mcpServers": {
    "petstore": {
      "command": "npx",
      "args": ["-y", "@persistblue/api-to-mcp", "--spec", "https://petstore3.swagger.io/api/v3/openapi.json"],
      "env": { "API_TOKEN": "your-token" }
    }
  }
}
```

Tools are named from each operation's `operationId` (sanitized to `[a-zA-Z0-9_]`, max 64 chars) or `METHOD_PATH` when absent. Input schemas cover path params, query params, and a `body` object for JSON request bodies. Non-2xx responses and network errors are returned as `isError` tool results with the status code and response body, so the LLM can self-correct.

### Remote clients (HTTP / SSE)

Run the server as an HTTP endpoint instead of a subprocess:

```sh
api-to-mcp --spec https://petstore3.swagger.io/api/v3/openapi.json --transport http --port 3000
```

Point an MCP client that speaks Streamable HTTP at it:

```json
{
  "mcpServers": {
    "petstore": { "url": "http://localhost:3000/mcp" }
  }
}
```

Older clients that only speak the legacy protocol can use `--transport sse`, which serves `GET /sse` for the event stream and `POST /messages` for messages.

> The server binds to `127.0.0.1` by default. An HTTP/SSE listener exposes your upstream API to whoever can reach it — see the [ADRs](docs/adr/) for the design decisions and their trade-offs.

## Development

```sh
npm install
npm run build   # type-check + compile to dist/
npm run dev     # run via tsx without building
```

## Architecture

Four small modules plus a transport layer: `loader.ts` fetches and dereferences the spec, `mapper.ts` turns operations into Zod-validated tool definitions, `executor.ts` makes the actual HTTP calls, and `server.ts`/`transports.ts` expose them over stdio, Streamable HTTP, or SSE. Design decisions and trade-offs live in [`docs/adr/`](docs/adr/).

## Releasing

1. Bump the version and update `CHANGELOG.md`:

   ```sh
   npm version patch   # or minor / major
   ```

2. Push the tag to trigger the release workflow:

   ```sh
   git push --follow-tags
   ```

   Pushing a `v*` tag (e.g. `v0.1.1`) runs `.github/workflows/release.yml`, which builds the package and creates a GitHub Release with auto-generated notes and the `npm pack` tarball attached. To also publish to npm, add an `NPM_TOKEN` Actions secret and uncomment the publish step in the release workflow.

## License

[MIT](LICENSE)
