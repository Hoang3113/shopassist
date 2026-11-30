import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { describe, it } from "node:test";
import express from "express";
import { errorHandler, notFoundHandler } from "../errors.ts";
import type { SearchFaq } from "../search/loadFaqs.ts";
import { createSearchRouter } from "./search.ts";
import type { SearchRouterDeps } from "./search.ts";

const EPS = 1e-9;

function assertClose(actual: number, expected: number, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= EPS,
    msg ?? `expected ${expected} (+/- ${EPS}), got ${actual}`,
  );
}

const sampleFaqs: readonly SearchFaq[] = [
  { id: 3, question: "Chính sách đổi trả hàng", answer: "A3" },
  { id: 1, question: "Thanh toán khi nhận hàng", answer: "A1" },
  { id: 2, question: "Đổi trả", answer: "A2" },
];

async function withSearchServer(
  deps: SearchRouterDeps,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(createSearchRouter(deps));
  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server.once("listening", () => resolve());
    server.once("error", reject);
  });

  try {
    const addr = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

function makeFakeDeps(
  overrides?: Partial<SearchRouterDeps>,
): { deps: SearchRouterDeps; getCallCount: () => number } {
  let callCount = 0;
  const deps: SearchRouterDeps = {
    threshold: overrides?.threshold ?? 0.6,
    loadFaqs: async () => {
      callCount++;
      if (overrides?.loadFaqs) {
        return overrides.loadFaqs();
      }
      return sampleFaqs;
    },
  };
  return { deps, getCallCount: () => callCount };
}

interface SearchResultDto {
  id: number;
  question: string;
  answer: string;
  score: number;
}

interface SearchResponseBody {
  matched: boolean;
  threshold: number;
  results: SearchResultDto[];
}

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
}

describe("POST /search", () => {
  it("S1: returns 200, matched=true, ranked top 3 with exact keys and scores", async () => {
    const { deps } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "Đổi trả" }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as SearchResponseBody;
      assert.equal(body.matched, true);
      assert.equal(body.threshold, 0.6);
      assert.deepEqual(
        body.results.map((r) => r.id),
        [2, 3, 1],
      );
      assert.deepEqual(
        body.results.map((r) => r.answer),
        ["A2", "A3", "A1"],
      );
      assertClose(body.results[0]!.score, 1);
      assertClose(body.results[1]!.score, 1);
      assertClose(body.results[2]!.score, (1 / 3 + 1 / 2) / 2);
      for (const item of body.results) {
        assert.deepEqual(Object.keys(item).sort(), ["answer", "id", "question", "score"]);
      }
    });
  });

  it("S2: returns matched=false and still includes top K results with score 0", async () => {
    const { deps } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "zzz" }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as SearchResponseBody;
      assert.equal(body.matched, false);
      assert.deepEqual(
        body.results.map((r) => r.id),
        [1, 2, 3],
      );
      for (const item of body.results) {
        assert.equal(item.score, 0);
      }
    });
  });

  it("S3: uses >= at exact threshold boundary (threshold=1)", async () => {
    const { deps } = makeFakeDeps({ threshold: 1 });
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "đổi trả" }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as SearchResponseBody;
      assert.equal(body.matched, true);
      assert.equal(body.threshold, 1);
    });
  });

  it('S3b: threshold boundary pair for query "đổi trai" (0.875 -> true, 1 -> false)', async () => {
    const { deps: matchDeps } = makeFakeDeps({ threshold: 0.875 });
    await withSearchServer(matchDeps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "đổi trai" }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as SearchResponseBody;
      assert.equal(body.matched, true);
      assert.equal(body.threshold, 0.875);
      assertClose(body.results[0]!.score, 0.875);
    });

    const { deps: missDeps } = makeFakeDeps({ threshold: 1 });
    await withSearchServer(missDeps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "đổi trai" }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as SearchResponseBody;
      assert.equal(body.matched, false);
      assert.equal(body.threshold, 1);
      assert.equal(body.results.length, 3);
      assertClose(body.results[0]!.score, 0.875);
    });
  });

  it("S4: returns matched=false and empty results without calling loader when no tokens remain", async () => {
    const { deps, getCallCount } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "%%%" }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as SearchResponseBody;
      assert.deepEqual(body, { matched: false, threshold: 0.6, results: [] });
      assert.equal(getCallCount(), 0);
    });
  });

  it("S5: returns matched=false and empty results when loader returns []", async () => {
    const { deps } = makeFakeDeps({ loadFaqs: async () => [] });
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "đổi trả" }),
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as SearchResponseBody;
      assert.deepEqual(body, { matched: false, threshold: 0.6, results: [] });
    });
  });

  for (const tc of [
    { name: "S6: missing query {}", payload: {} },
    { name: "S7: numeric query {query: 123}", payload: { query: 123 } },
    { name: "S8: null query {query: null}", payload: { query: null } },
  ]) {
    it(tc.name, async () => {
      const { deps } = makeFakeDeps();
      await withSearchServer(deps, async (baseUrl) => {
        const res = await fetch(`${baseUrl}/search`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(tc.payload),
        });
        assert.equal(res.status, 400);
        const body = (await res.json()) as ErrorResponseBody;
        assert.equal(body.error.code, "VALIDATION_ERROR");
        assert.deepEqual(body.error.details, [
          { field: "query", message: "query phải là chuỗi và không được để trống" },
        ]);
      });
    });
  }

  it("S9: whitespace-only query returns 400 after trim", async () => {
    const { deps } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "   " }),
      });
      assert.equal(res.status, 400);
      const body = (await res.json()) as ErrorResponseBody;
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.deepEqual(body.error.details, [
        { field: "query", message: "query không được để trống" },
      ]);
    });
  });

  it("S10: array body [] returns 400 with field 'body'", async () => {
    const { deps } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "[]",
      });
      assert.equal(res.status, 400);
      const body = (await res.json()) as ErrorResponseBody;
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.deepEqual(body.error.details, [
        { field: "body", message: "Body phải là object JSON có trường query" },
      ]);
    });
  });

  it("S11: POST with no body returns 400 with field 'body'", async () => {
    const { deps } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
      });
      assert.equal(res.status, 400);
      const body = (await res.json()) as ErrorResponseBody;
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.deepEqual(body.error.details, [
        { field: "body", message: "Body phải là object JSON có trường query" },
      ]);
    });
  });

  it("S12: enforces 500 code points after trim (ASCII)", async () => {
    const { deps } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const okRes = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "a".repeat(500) }),
      });
      assert.equal(okRes.status, 200);

      const paddedOkRes = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: `  ${"a".repeat(500)}  ` }),
      });
      assert.equal(paddedOkRes.status, 200);

      const badRes = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "a".repeat(501) }),
      });
      assert.equal(badRes.status, 400);
      const body = (await badRes.json()) as ErrorResponseBody;
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.deepEqual(body.error.details, [
        { field: "query", message: "query tối đa 500 ký tự" },
      ]);
    });
  });

  it("S13: counts surrogate-pair emoji as 1 code point (500 ok, 501 fail)", async () => {
    const { deps } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const okRes = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "😊".repeat(500) }),
      });
      assert.equal(okRes.status, 200);
      assert.deepEqual(await okRes.json(), { matched: false, threshold: 0.6, results: [] });

      const badRes = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "😊".repeat(501) }),
      });
      assert.equal(badRes.status, 400);
      const body = (await badRes.json()) as ErrorResponseBody;
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.deepEqual(body.error.details, [
        { field: "query", message: "query tối đa 500 ký tự" },
      ]);
    });
  });

  it("S14: counts NFD e + combining acute as 2 code points (250 ok, 251 fail)", async () => {
    const { deps } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const okRes = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "e\u0301".repeat(250) }),
      });
      assert.equal(okRes.status, 200);

      const badRes = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "e\u0301".repeat(251) }),
      });
      assert.equal(badRes.status, 400);
    });
  });

  it("S15: malformed JSON returns 400 INVALID_JSON", async () => {
    const { deps } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: '{"query":',
      });
      assert.equal(res.status, 400);
      const body = (await res.json()) as ErrorResponseBody;
      assert.equal(body.error.code, "INVALID_JSON");
    });
  });

  it("S16: loader ECONNREFUSED returns 503 SERVICE_UNAVAILABLE without leaking stack or details", async () => {
    const { deps } = makeFakeDeps({
      loadFaqs: async () => {
        throw Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:5433"), {
          code: "ECONNREFUSED",
        });
      },
    });
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "đổi trả" }),
      });
      assert.equal(res.status, 503);
      const text = await res.text();
      assert.equal(text.includes("ECONNREFUSED"), false);
      assert.equal(text.includes("stack"), false);
      assert.deepEqual(JSON.parse(text), {
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Cơ sở dữ liệu hiện không khả dụng",
        },
      });
    });
  });

  it("S17: unexpected loader error returns 500 INTERNAL_SERVER_ERROR without leaking stack or message", async () => {
    const { deps } = makeFakeDeps({
      loadFaqs: async () => {
        throw new Error("boom");
      },
    });
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: "đổi trả" }),
      });
      assert.equal(res.status, 500);
      const text = await res.text();
      assert.equal(text.includes("boom"), false);
      assert.equal(text.includes("stack"), false);
      assert.deepEqual(JSON.parse(text), {
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Đã xảy ra lỗi hệ thống",
        },
      });
    });
  });

  it("S18: GET /search returns 404 NOT_FOUND", async () => {
    const { deps } = makeFakeDeps();
    await withSearchServer(deps, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/search`, { method: "GET" });
      assert.equal(res.status, 404);
      const body = (await res.json()) as ErrorResponseBody;
      assert.equal(body.error.code, "NOT_FOUND");
    });
  });
});
