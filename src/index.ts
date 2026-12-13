#!/usr/bin/env node
import { parseArgs } from "node:util";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadSpec } from "./loader.js";
import { mapTools } from "./mapper.js";
import { executeTool, type ExecutorConfig } from "./executor.js";

const DEFAULT_METHODS = "GET,POST";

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

const executorConfig: ExecutorConfig = {
  baseUrl: args["base-url"] ?? "",
  bearerToken: process.env.API_TOKEN,
};

let server: McpServer;
let toolCount: number;

try {
  const { api, baseUrl } = await loadSpec(args.spec, args["base-url"]);
  executorConfig.baseUrl = executorConfig.baseUrl || baseUrl;

  const tools = mapTools(api, allowedMethods);
  toolCount = tools.length;

  server = new McpServer({ name: "api-to-mcp", version: "0.1.0" });
  for (const tool of tools) {
    server.registerTool(
      tool.name,
      { description: tool.description, inputSchema: tool.inputSchema },
      (toolArgs) => executeTool(tool, toolArgs, executorConfig),
    );
  }
} catch (error) {
  fail(`failed to load spec: ${error instanceof Error ? error.message : String(error)}`);
}

// NOTE: stdout is the MCP transport — every log must go to stderr.
console.error(
  `api-to-mcp: serving ${toolCount} tools (${allowedMethods.join(",")}) against ${executorConfig.baseUrl}`,
);

await server.connect(new StdioServerTransport());
console.error("api-to-mcp: connected over stdio");
