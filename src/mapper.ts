import { z } from "zod";
import type { OpenAPIV3 } from "openapi-types";

const MAX_TOOL_NAME_LENGTH = 64;

export interface MappedTool {
  name: string;
  description: string;
  method: string;
  pathTemplate: string;
  pathParams: string[];
  queryParams: string[];
  hasBody: boolean;
  inputSchema: z.ZodObject<z.ZodRawShape>;
}

const HTTP_METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"] as const;

type HttpMethod = (typeof HTTP_METHODS)[number];

/**
 * Map every allowed operation in the spec to a MappedTool. Operation names are
 * deduplicated so two operations never register under the same tool name.
 */
export function mapTools(api: OpenAPIV3.Document, allowedMethods: string[]): MappedTool[] {
  const methods = new Set(allowedMethods.map((method) => method.toLowerCase()));
  const tools: MappedTool[] = [];
  const usedNames = new Set<string>();

  for (const [pathTemplate, pathItem] of Object.entries(api.paths)) {
    for (const method of HTTP_METHODS) {
      if (!methods.has(method)) continue;

      const operation = (pathItem as OpenAPIV3.PathItemObject)[method];
      if (!operation) continue;

      const tool = mapOperation(
        operation as OpenAPIV3.OperationObject,
        pathItem as OpenAPIV3.PathItemObject,
        method,
        pathTemplate,
      );
      let name = tool.name;
      let suffix = 2;
      while (usedNames.has(name)) {
        name = truncateName(`${tool.name}_${suffix}`);
        suffix += 1;
      }
      usedNames.add(name);
      tools.push({ ...tool, name });
    }
  }

  return tools;
}

function mapOperation(
  operation: OpenAPIV3.OperationObject,
  pathItem: OpenAPIV3.PathItemObject,
  method: HttpMethod,
  pathTemplate: string,
): MappedTool {
  const pathParams: string[] = [];
  const queryParams: string[] = [];
  const shape: Record<string, z.ZodTypeAny> = {};
  const descriptions: string[] = [];

  if (operation.summary) descriptions.push(operation.summary);
  if (operation.description) descriptions.push(operation.description);

  // Path-item-level parameters apply to every operation under the path.
  const parameters = [...(pathItem.parameters ?? []), ...(operation.parameters ?? [])];

  for (const parameter of parameters) {
    if ("$ref" in parameter) continue;
    if (parameter.in === "path" || parameter.in === "query") {
      const target = parameter.in === "path" ? pathParams : queryParams;
      target.push(parameter.name);
      shape[parameter.name] = parameterSchema(parameter);
    }
  }

  // After dereferencing there are no $refs left, but the type still allows them.
  const requestBody =
    operation.requestBody && !("$ref" in operation.requestBody)
      ? operation.requestBody
      : undefined;
  const bodyContent = requestBody?.content?.["application/json"];
  const hasBody = bodyContent !== undefined;
  if (hasBody) {
    shape.body = bodySchema(bodyContent);
  }

  const description = descriptions.join("\n\n") || `${method.toUpperCase()} ${pathTemplate}`;

  return {
    name: toolName(operation.operationId, method, pathTemplate),
    description,
    method: method.toUpperCase(),
    pathTemplate,
    pathParams,
    queryParams,
    hasBody,
    inputSchema: z.object(shape),
  };
}

function parameterSchema(parameter: OpenAPIV3.ParameterObject): z.ZodTypeAny {
  const base = jsonSchemaToZod(parameter.schema);
  return parameter.required ? base : base.optional();
}

function bodySchema(content: OpenAPIV3.MediaTypeObject): z.ZodTypeAny {
  const schema = jsonSchemaToZod(content.schema);
  return schema.describe("JSON request body");
}

/** Best-effort mapping of a JSON Schema fragment to Zod; unknown shapes fall back to `unknown`. */
function jsonSchemaToZod(
  schema: OpenAPIV3.SchemaObject | OpenAPIV3.ReferenceObject | undefined,
): z.ZodTypeAny {
  if (!schema || "$ref" in schema) return z.unknown();

  switch (schema.type) {
    case "string":
      return schema.enum
        ? z.enum(schema.enum.filter((value): value is string => typeof value === "string"))
        : z.string();
    case "number":
    case "integer":
      return z.number();
    case "boolean":
      return z.boolean();
    default:
      return z.unknown();
  }
}

/** Sanitize the operation name: alphanumeric + underscores, max 64 chars. */
function toolName(
  operationId: string | undefined,
  method: HttpMethod,
  pathTemplate: string,
): string {
  const raw = operationId ?? `${method}_${pathTemplate}`;
  return truncateName(raw.replace(/[^a-zA-Z0-9_]/g, "_"));
}

function truncateName(name: string): string {
  return name.slice(0, MAX_TOOL_NAME_LENGTH);
}
