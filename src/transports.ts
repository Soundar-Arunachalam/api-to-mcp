import http from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { createMcpServer } from "./server.js";
import type { MappedTool } from "./mapper.js";
import type { ExecutorConfig } from "./executor.js";

export type TransportKind = "stdio" | "http" | "sse";

export interface HttpOptions {
  host: string;
  port: number;
}

interface Tooling {
  tools: MappedTool[];
  config: ExecutorConfig;
}

const MAX_BODY_BYTES = 1024 * 1024;

/** Shared listen helper: resolves once the server is accepting connections. */
function listen(httpServer: http.Server, opts: HttpOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(opts.port, opts.host, () => resolve());
  });
}

/** Collect and size-cap a request body. */
function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function jsonRpcError(res: http.ServerResponse, code: number, message: string): void {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32700, message }, id: null }));
}

/**
 * stdio: the classic single-client MCP transport. The process's stdin/stdout
 * become the protocol channel, which is why all logging must go to stderr.
 */
export async function startStdio(server: McpServer): Promise<void> {
  await server.connect(new StdioServerTransport());
  log("connected over stdio");
}

/**
 * Streamable HTTP (the current MCP HTTP standard) at POST /mcp, in stateless
 * mode: every request gets a fresh server+transport pair and the response is
 * plain JSON. No session state, so instances can be scaled out freely.
 */
export async function startHttp(tooling: Tooling, opts: HttpOptions): Promise<void> {
  const httpServer = http.createServer(async (req, res) => {
    if (req.method !== "POST") {
      jsonRpcError(res, 405, "Method not allowed: POST /mcp only");
      return;
    }

    let body: unknown;
    try {
      body = JSON.parse(await readBody(req));
    } catch (error) {
      jsonRpcError(res, 400, `Invalid JSON body: ${error instanceof Error ? error.message : error}`);
      return;
    }

    const server = createMcpServer(tooling.tools, tooling.config);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on("close", () => transport.close());

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch (error) {
      log(`request failed: ${error instanceof Error ? error.message : error}`);
      if (!res.headersSent) jsonRpcError(res, 500, "Internal server error");
    }
  });

  await listen(httpServer, opts);
  log(`Streamable HTTP listening on http://${opts.host}:${opts.port}/mcp`);
}

/**
 * Legacy SSE transport, kept for older MCP clients: GET /sse opens the event
 * stream, POST /messages?sessionId=... delivers client messages. Sessions are
 * stateful and live in-process.
 */
export async function startSse(tooling: Tooling, opts: HttpOptions): Promise<void> {
  const sessions = new Map<string, { transport: SSEServerTransport; server: McpServer }>();

  const httpServer = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

    if (req.method === "GET" && url.pathname === "/sse") {
      const transport = new SSEServerTransport("/messages", res);
      sessions.set(transport.sessionId, { transport, server: createMcpServer(tooling.tools, tooling.config) });
      res.on("close", () => {
        sessions.delete(transport.sessionId);
        transport.close();
      });
      await sessions.get(transport.sessionId)!.server.connect(transport);
      return;
    }

    if (req.method === "POST" && url.pathname === "/messages") {
      const sessionId = url.searchParams.get("sessionId");
      const session = sessionId ? sessions.get(sessionId) : undefined;
      if (!session) {
        jsonRpcError(res, 404, "Unknown or missing sessionId — open /sse first");
        return;
      }
      await session.transport.handlePostMessage(req, res);
      return;
    }

    res.writeHead(404).end();
  });

  await listen(httpServer, opts);
  log(`SSE listening on http://${opts.host}:${opts.port}/sse (messages: /messages)`);
}

function log(message: string): void {
  // stdout is the stdio MCP transport — logs always go to stderr.
  console.error(`api-to-mcp: ${message}`);
}
