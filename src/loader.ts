import SwaggerParser from "@apidevtools/swagger-parser";
import type { OpenAPIV3 } from "openapi-types";

export interface LoadedSpec {
  api: OpenAPIV3.Document;
  baseUrl: string;
}

/**
 * Load an OpenAPI 3.0/3.1 spec (local path or URL, JSON or YAML), dereference
 * every `$ref` pointer, and resolve the base URL.
 */
export async function loadSpec(
  specLocation: string,
  baseUrlOverride?: string,
): Promise<LoadedSpec> {
  const api = (await SwaggerParser.dereference(specLocation)) as OpenAPIV3.Document;

  if (baseUrlOverride) return { api, baseUrl: baseUrlOverride };

  if (!api.servers?.length) {
    throw new Error(
      "No base URL available: the spec has no `servers` entry. Pass --base-url to set one.",
    );
  }

  return { api, baseUrl: expandServerVariables(api.servers[0]) };
}

/** Substitute each `{variable}` in a server template with its default value. */
function expandServerVariables(server: OpenAPIV3.ServerObject): string {
  return server.url.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const variable = server.variables?.[name];
    if (!variable) {
      throw new Error(
        `Server URL template {${name}} has no default in the spec. Pass --base-url to override it.`,
      );
    }
    return variable.default;
  });
}
