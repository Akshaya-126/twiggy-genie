import {
  GoogleGenAI,
  type Content,
  type FunctionDeclaration,
  type GenerateContentResponse
} from "@google/genai";

import { AgentError } from "../errors.js";

export type GeminiChunk = {
  text?: string;
  functionCalls?: Array<{
    id?: string;
    name?: string;
    args?: Record<string, unknown>;
    thoughtSignature?: string;
  }>;
};

export type GeminiStreamParams = {
  contents: Content[];
  functionDeclarations: FunctionDeclaration[];
  systemInstruction: string;
};

export interface GeminiStreamClient {
  stream(
    params: GeminiStreamParams
  ): Promise<AsyncIterable<GeminiChunk>>;
}

export type GeminiClientConfig = {
  apiKey: string;
  model?: string;
};

function mapGeminiError(error: unknown): AgentError {
  const message =
    error instanceof Error ? error.message : "";

  if (/429|rate limit|quota/i.test(message)) {
    return new AgentError(
      "Gemini API rate limit exceeded",
      "gemini"
    );
  }

  return new AgentError(
    "Gemini API request failed",
    "gemini",
    {
      cause: error
    }
  );
}

function toGeminiChunk(
  chunk: GenerateContentResponse
): GeminiChunk {
  const functionCalls =
    chunk.candidates?.[0]?.content?.parts
      ?.filter((part) => part.functionCall)
      .map((part) => ({
        id: part.functionCall?.id,
        name: part.functionCall?.name,
        args: part.functionCall?.args,
        thoughtSignature: part.thoughtSignature
      })) ??
    chunk.functionCalls?.map((call) => ({
      id: call.id,
      name: call.name,
      args: call.args
    }));

  return {
    text:
      functionCalls && functionCalls.length > 0
        ? undefined
        : chunk.text,
    functionCalls
  };
}

export function createGeminiClient(
  config: GeminiClientConfig
): GeminiStreamClient {
  if (!config.apiKey.trim()) {
    throw new AgentError(
      "Gemini API key is not configured",
      "configuration"
    );
  }

  const ai = new GoogleGenAI({
    apiKey: config.apiKey
  });
  const model = config.model ?? "gemini-2.5-flash";

  return {
    async stream(params) {
      try {
        const stream =
          await ai.models.generateContentStream({
            model,
            contents: params.contents,
            config: {
              systemInstruction: params.systemInstruction,
              temperature: 0.2,
              tools: [
                {
                  functionDeclarations:
                    params.functionDeclarations
                }
              ],
              automaticFunctionCalling: {
                disable: true
              }
            }
          });

        return (async function* () {
          try {
            for await (const chunk of stream) {
              yield toGeminiChunk(chunk);
            }
          } catch (error) {
            throw mapGeminiError(error);
          }
        })();
      } catch (error) {
        throw mapGeminiError(error);
      }
    }
  };
}
