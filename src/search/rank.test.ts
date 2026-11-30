import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { rankFaqs } from "./rank.ts";
import type { RankableFaq } from "./rank.ts";

const EPS = 1e-9;

function assertClose(actual: number, expected: number, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= EPS,
    msg ?? `expected ${expected} (+/- ${EPS}), got ${actual}`,
  );
}

interface TestFaq extends RankableFaq {
  readonly answer: string;
}

const sampleFaqs: readonly TestFaq[] = [
  { id: 3, question: "Chính sách đổi trả hàng", answer: "A3" },
  { id: 1, question: "Thanh toán khi nhận hàng", answer: "A1" },
  { id: 2, question: "Đổi trả", answer: "A2" },
];

describe("rankFaqs", () => {
  it("R1: ranks descending by score and breaks ties by ascending id", () => {
    const ranked = rankFaqs(["doi", "tra"], sampleFaqs, 3);
    assert.deepEqual(
      ranked.map((r) => r.id),
      [2, 3, 1],
    );
    assert.deepEqual(
      ranked.map((r) => r.answer),
      ["A2", "A3", "A1"],
    );
    assertClose(ranked[0]!.score, 1);
    assertClose(ranked[1]!.score, 1);
    assertClose(ranked[2]!.score, (1 / 3 + 1 / 2) / 2);
  });

  it("R2: truncates to topK", () => {
    const ranked = rankFaqs(["doi", "tra"], sampleFaqs, 2);
    assert.deepEqual(
      ranked.map((r) => r.id),
      [2, 3],
    );
  });

  it("R3: returns [] when faqs is empty", () => {
    assert.deepEqual(rankFaqs(["doi", "tra"], [], 3), []);
  });

  it("R4: returns [] when topK <= 0", () => {
    assert.deepEqual(rankFaqs(["doi", "tra"], sampleFaqs, 0), []);
    assert.deepEqual(rankFaqs(["doi", "tra"], sampleFaqs, -1), []);
  });

  it("R5: returns all zero scores sorted by ascending id when nothing matches", () => {
    const ranked = rankFaqs(["zzz"], sampleFaqs, 3);
    assert.deepEqual(
      ranked.map((r) => r.id),
      [1, 2, 3],
    );
    for (const item of ranked) {
      assert.equal(item.score, 0);
    }
  });

  it("R6: handles FAQ whose question produces zero tokens without throwing", () => {
    const ranked = rankFaqs(["doi"], [{ id: 4, question: "😊" }], 3);
    assert.equal(ranked.length, 1);
    assert.equal(ranked[0]!.id, 4);
    assert.equal(ranked[0]!.score, 0);
  });

  it("R7: does not mutate input faqs order and preserves answer", () => {
    const input = [...sampleFaqs];
    const idsBefore = input.map((f) => f.id);
    const ranked = rankFaqs(["doi", "tra"], input, 3);
    assert.deepEqual(
      input.map((f) => f.id),
      idsBefore,
    );
    assert.equal(ranked.find((r) => r.id === 3)?.answer, "A3");
    assert.equal(ranked.find((r) => r.id === 1)?.answer, "A1");
    assert.equal(ranked.find((r) => r.id === 2)?.answer, "A2");
  });

  it("property: result is invariant to faqs order (reverse and rotations)", () => {
    const baseline = rankFaqs(["doi", "tra"], sampleFaqs, 3);

    const checkSame = (otherFaqs: readonly TestFaq[], label: string): void => {
      const actual = rankFaqs(["doi", "tra"], otherFaqs, 3);
      assert.equal(actual.length, baseline.length, `${label}: length mismatch`);
      for (let i = 0; i < baseline.length; i++) {
        assert.equal(actual[i]!.id, baseline[i]!.id, `${label}: id mismatch at ${i}`);
        assertClose(actual[i]!.score, baseline[i]!.score, `${label}: score mismatch at ${i}`);
      }
    };

    checkSame([...sampleFaqs].reverse(), "reverse");
    for (let shift = 1; shift < sampleFaqs.length; shift++) {
      const rotated = [...sampleFaqs.slice(shift), ...sampleFaqs.slice(0, shift)];
      checkSame(rotated, `rotation ${shift}`);
    }
  });
});
