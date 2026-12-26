import { z, type ZodTypeAny } from "zod";

import { AgentError } from "../errors.js";
import type { McpClient } from "./client.js";
import type { ToolDefinition } from "../types.js";

type JsonSchema = {
  type?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean;
  enum?: unknown[];
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  items?: JsonSchema;
  minItems?: number;
  maxItems?: number;
};

function schemaToZod(schema: JsonSchema): ZodTypeAny {
  if (schema.enum) {
    if (
      schema.enum.length === 1 &&
      schema.enum[0] === true
    ) {
      return z.literal(true);
    }

    return z.enum(
      schema.enum.map(String) as [
        string,
        ...string[]
      ]
    );
  }

  if (schema.type === "object") {
    const shape: Record<string, ZodTypeAny> = {};

    for (const [name, property] of Object.entries(
      schema.properties ?? {}
    )) {
      const propertySchema = schemaToZod(property);
      shape[name] = schema.required?.includes(name)
        ? propertySchema
        : propertySchema.optional();
    }

    const objectSchema =
      schema.additionalProperties === false
        ? z.object(shape).strict()
        : z.object(shape).passthrough();

    return objectSchema;
  }

  if (schema.type === "array") {
    let arraySchema = z.array(
      schema.items
        ? schemaToZod(schema.items)
        : z.unknown()
    );

    if (schema.minItems !== undefined) {
      arraySchema = arraySchema.min(schema.minItems);
    }

    if (schema.maxItems !== undefined) {
      arraySchema = arraySchema.max(schema.maxItems);
    }

    return arraySchema;
  }

  if (schema.type === "integer") {
    let numberSchema = z.number().int();

    if (schema.minimum !== undefined) {
      numberSchema = numberSchema.min(schema.minimum);
    }

    if (schema.maximum !== undefined) {
      numberSchema = numberSchema.max(schema.maximum);
    }

    return numberSchema;
  }

  if (schema.type === "number") {
    let numberSchema = z.number();

    if (schema.minimum !== undefined) {
      numberSchema = numberSchema.min(schema.minimum);
    }

    if (schema.maximum !== undefined) {
      numberSchema = numberSchema.max(schema.maximum);
    }

    if (schema.exclusiveMinimum !== undefined) {
      numberSchema = numberSchema.gt(
        schema.exclusiveMinimum
      );
    }

    if (schema.exclusiveMaximum !== undefined) {
      numberSchema = numberSchema.lt(
        schema.exclusiveMaximum
      );
    }

    return numberSchema;
  }

  if (schema.type === "boolean") {
    return z.boolean();
  }

  if (schema.type === "string") {
    let stringSchema = z.string();

    if (schema.minLength !== undefined) {
      stringSchema = stringSchema.min(schema.minLength);
    }

    if (schema.maxLength !== undefined) {
      stringSchema = stringSchema.max(schema.maxLength);
    }

    if (schema.pattern) {
      stringSchema = stringSchema.regex(
        new RegExp(schema.pattern)
      );
    }

    return stringSchema;
  }

  return z.unknown();
}

function getAgentSchema(
  tool: ToolDefinition
): JsonSchema {
  if (tool.name !== "cancel_order") {
    return tool.inputSchema as JsonSchema;
  }

  const schema = tool.inputSchema as JsonSchema;

  return {
    ...schema,
    properties: {
      ...schema.properties,
      confirmed: {
        type: "boolean",
        enum: [true]
      }
    },
    required: [
      ...new Set([
        ...(schema.required ?? []),
        "confirmed"
      ])
    ]
  };
}

export class ToolExecutor {
  constructor(
    private readonly client: McpClient,
    private readonly tools: ToolDefinition[]
  ) {}

  async execute(
    name: string,
    args: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const tool = this.tools.find(
      (item) => item.name === name
    );

    if (!tool) {
      throw new AgentError(
        "Unknown MCP tool",
        "tool"
      );
    }

    const schema = getAgentSchema(tool);
    const parsed = schemaToZod(schema).safeParse(args);

    if (!parsed.success) {
      throw new AgentError(
        "Invalid MCP tool arguments",
        "validation"
      );
    }

    return this.client.callTool(name, parsed.data);
  }
}
