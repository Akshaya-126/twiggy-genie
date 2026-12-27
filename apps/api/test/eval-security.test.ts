import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";

import { requireEvalAccess } from "../src/middleware/eval.middleware.js";

function invoke(headers: Record<string, string | undefined> = {}) {
  let statusCode: number | undefined;
  let body: unknown;
  let nextCalled = false;

  const req = { headers } as unknown as Request;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      body = payload;
      return this;
    }
  } as unknown as Response;

  requireEvalAccess(req, res, () => {
    nextCalled = true;
  });

  return { statusCode, body, nextCalled };
}

test("blocks /api/eval/token in production when no EVAL_API_KEY is configured", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevKey = process.env.EVAL_API_KEY;
  process.env.NODE_ENV = "production";
  delete process.env.EVAL_API_KEY;

  try {
    const result = invoke();
    assert.equal(result.nextCalled, false);
    assert.equal(result.statusCode, 403);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevKey === undefined) delete process.env.EVAL_API_KEY;
    else process.env.EVAL_API_KEY = prevKey;
  }
});

test("blocks unauthorized access when EVAL_API_KEY is configured", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevKey = process.env.EVAL_API_KEY;
  process.env.NODE_ENV = "production";
  process.env.EVAL_API_KEY = "test-eval-secret-key";

  try {
    const missing = invoke();
    assert.equal(missing.nextCalled, false);
    assert.equal(missing.statusCode, 403);

    const wrong = invoke({ "x-eval-api-key": "wrong-key" });
    assert.equal(wrong.nextCalled, false);
    assert.equal(wrong.statusCode, 403);

    const valid = invoke({ "x-eval-api-key": "test-eval-secret-key" });
    assert.equal(valid.nextCalled, true);
    assert.equal(valid.statusCode, undefined);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevKey === undefined) delete process.env.EVAL_API_KEY;
    else process.env.EVAL_API_KEY = prevKey;
  }
});

test("allows local development access when EVAL_API_KEY is unset outside production", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevKey = process.env.EVAL_API_KEY;
  process.env.NODE_ENV = "development";
  delete process.env.EVAL_API_KEY;

  try {
    const result = invoke();
    assert.equal(result.nextCalled, true);
    assert.equal(result.statusCode, undefined);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevKey === undefined) delete process.env.EVAL_API_KEY;
    else process.env.EVAL_API_KEY = prevKey;
  }
});
