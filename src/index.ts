#!/usr/bin/env node
import { parseArgs } from "node:util";
import { loadSpec } from "./loader.js";
import { mapTools } from "./mapper.js";
import { createMcpServer, VERSION } from "./server.js";
import { startHttp, startSse, startStdio, type HttpOptions, type TransportKind } from "./transports.js";
import type { ExecutorConfig } from "./executor.js";

const DEFAULT_METHODS = "GET,POST";
const TRANSPORTS: TransportKind[] = ["stdio", "http", "sse"];

function fail(message: string): never {
  console.error(`api-to-mcp: ${message}`);
  process.exit(1);
}

function parseCliArgs() {
  try {
    const { values } = parseArgs({
      options: {
        spec: { type: "string" },
        "base-url": { type: "string" },
        methods: { type: "string", default: DEFAULT_METHODS },
        transport: { type: "string", default: "stdio" },
        host: { type: "string", default: "127.0.0.1" },
        port: { type: "string", default: "3000" },
      },
    });
    return values;
  } catch (error) {
    fail(`invalid arguments: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const args = parseCliArgs();
if (!args.spec) fail("--spec <path-or-url> is required");

const allowedMethods = (args.methods ?? DEFAULT_METHODS)
  .split(",")
  .map((method) => method.trim().toUpperCase())
  .filter(Boolean);
if (allowedMethods.length === 0) fail("--methods must contain at least one HTTP method");

const transport = args.transport as TransportKind;
if (!TRANSPORTS.includes(transport)) {
  fail(`--transport must be one of: ${TRANSPORTS.join(", ")}`);
}

const port = Number(args.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) fail("--port must be an integer between 1 and 65535");

const executorConfig: ExecutorConfig = {
  baseUrl: args["base-url"] ?? "",
  bearerToken: process.env.API_TOKEN,
};

let toolCount: number;
let tooling: { tools: ReturnType<typeof mapTools>; config: ExecutorConfig };

try {
  const { api, baseUrl } = await loadSpec(args.spec, args["base-url"]);
  executorConfig.baseUrl = executorConfig.baseUrl || baseUrl;

  const tools = mapTools(api, allowedMethods);
  if (tools.length === 0) fail("no operations matched the allowed methods — nothing to serve");

  toolCount = tools.length;
  tooling = { tools, config: executorConfig };
} catch (error) {
  fail(`failed to load spec: ${error instanceof Error ? error.message : String(error)}`);
}

// NOTE: stdout is the stdio MCP transport — every log must go to stderr.
console.error(
  `api-to-mcp v${VERSION}: serving ${toolCount} tools (${allowedMethods.join(",")}) against ${executorConfig.baseUrl}`,
);

if (transport === "stdio") {
  await startStdio(createMcpServer(tooling.tools, tooling.config));
} else {
  const opts: HttpOptions = { host: args.host!, port };
  await (transport === "http" ? startHttp(tooling, opts) : startSse(tooling, opts));
  if (args.host !== "127.0.0.1" && args.host !== "localhost") {
    console.error(
      `api-to-mcp: warning — bound to ${args.host}; anyone who can reach this address can call your API. Keep it on 127.0.0.1 unless you mean to expose it.`,
    );
  }
}
