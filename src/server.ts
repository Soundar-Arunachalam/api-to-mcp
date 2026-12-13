import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { MappedTool } from "./mapper.js";
import { executeTool, type ExecutorConfig } from "./executor.js";

export const VERSION = "0.2.0";

/**
 * Factory for a configured MCP server instance. Transports that serve more
 * than one session (HTTP, SSE) call this once per request or session, since
 * an McpServer instance can hold a single transport connection.
 */
export function createMcpServer(
  tools: MappedTool[],
  config: ExecutorConfig,
): McpServer {
  const server = new McpServer({ name: "api-to-mcp", version: VERSION });
  for (const tool of tools) {
    server.registerTool(
      tool.name,
      { description: tool.description, inputSchema: tool.inputSchema },
      (toolArgs) => executeTool(tool, toolArgs, config),
    );
  }
  return server;
}
