import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { MappedTool } from "./mapper.js";

const MAX_ERROR_BODY_LENGTH = 2000;

export interface ExecutorConfig {
  baseUrl: string;
  bearerToken?: string;
}

export async function executeTool(
  tool: MappedTool,
  args: Record<string, unknown>,
  config: ExecutorConfig,
): Promise<CallToolResult> {
  try {
    const response = await fetch(buildUrl(tool, args, config.baseUrl), {
      method: tool.method,
      headers: requestHeaders(tool, args, config),
      body: requestBody(tool, args),
    });

    const text = await response.text();

    if (!response.ok) {
      return errorResult(`HTTP ${response.status} ${response.statusText}\n\n${truncate(text)}`);
    }

    return { content: [{ type: "text", text: text || "(empty response body)" }] };
  } catch (error) {
    return errorResult(`Network error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function buildUrl(
  tool: MappedTool,
  args: Record<string, unknown>,
  baseUrl: string,
): string {
  let path = tool.pathTemplate;
  for (const param of tool.pathParams) {
    path = path.replaceAll(`{${param}}`, encodeURIComponent(String(args[param] ?? "")));
  }

  // NOTE: concatenate rather than resolve against the base, because an
  // absolute path passed to `new URL(path, base)` would drop the base's
  // own path (e.g. the `/api/v3` in `https://host/api/v3`).
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);

  const query = tool.queryParams.filter((param) => args[param] !== undefined);
  if (query.length > 0) {
    const search = new URLSearchParams();
    for (const param of query) {
      search.set(param, String(args[param]));
    }
    url.search = search.toString();
  }

  return url.toString();
}

function requestHeaders(
  tool: MappedTool,
  args: Record<string, unknown>,
  config: ExecutorConfig,
): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (tool.hasBody && args.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (config.bearerToken) {
    headers.Authorization = `Bearer ${config.bearerToken}`;
  }
  return headers;
}

function requestBody(tool: MappedTool, args: Record<string, unknown>): string | undefined {
  return tool.hasBody && args.body !== undefined ? JSON.stringify(args.body) : undefined;
}

function errorResult(text: string): CallToolResult {
  return {
    isError: true,
    content: [{ type: "text", text: truncate(text) }],
  };
}

function truncate(text: string): string {
  return text.length > MAX_ERROR_BODY_LENGTH
    ? `${text.slice(0, MAX_ERROR_BODY_LENGTH)}… (truncated)`
    : text;
}
