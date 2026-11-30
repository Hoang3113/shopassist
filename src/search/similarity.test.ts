import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { levenshtein, similarity, scoreTokens } from "./similarity.ts";

const EPS = 1e-9;

function assertClose(actual: number, expected: number, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= EPS,
    msg ?? `expected ${expected} (+/- ${EPS}), got ${actual}`,
  );
}

interface StringPairCase {
  readonly id: number;
  readonly a: string;
  readonly b: string;
  readonly expected: number;
}

interface ScoreTokensCase {
  readonly id: number;
  readonly query: readonly string[];
  readonly faq: readonly string[];
  readonly expected: number;
}

const levenshteinCases: readonly StringPairCase[] = [
  { id: 1, a: "", b: "", expected: 0 },
  { id: 2, a: "abc", b: "abc", expected: 0 },
  { id: 3, a: "cat", b: "cut", expected: 1 },
  { id: 4, a: "hoan", b: "hoang", expected: 1 },
  { id: 5, a: "an", b: "ban", expected: 1 },
  { id: 6, a: "abc", b: "xyz", expected: 3 },
  { id: 7, a: "ab", b: "xyzw", expected: 4 },
  { id: 8, a: "tien", b: "tein", expected: 2 },
  { id: 9, a: "", b: "abc", expected: 3 },
  { id: 10, a: "abc", b: "", expected: 3 },
  { id: 11, a: "kitten", b: "sitting", expected: 3 },
];

const similarityCases: readonly StringPairCase[] = [
  { id: 12, a: "abc", b: "abc", expected: 1 },
  { id: 13, a: "cat", b: "cut", expected: 2 / 3 },
  { id: 14, a: "a", b: "b", expected: 0 },
  { id: 15, a: "tien", b: "tein", expected: 0.5 },
  { id: 16, a: "hoan", b: "hoang", expected: 0.8 },
  { id: 17, a: "", b: "", expected: 1 },
  { id: 18, a: "a", b: "abcdefgh", expected: 0.125 },
];

const scoreTokensCases: readonly ScoreTokensCase[] = [
  { id: 19, query: ["doi", "tra"], faq: ["chinh", "sach", "doi", "tra", "hang"], expected: 1 },
  { id: 20, query: ["doi", "tra"], faq: ["thanh", "toan", "khi", "nhan", "hang"], expected: (1 / 3 + 1 / 2) / 2 },
  { id: 21, query: ["hoan", "tein"], faq: ["chinh", "sach", "hoan", "tien", "nhu", "the", "nao"], expected: 0.75 },
  { id: 22, query: [], faq: ["doi"], expected: 0 },
  { id: 23, query: ["doi"], faq: [], expected: 0 },
  { id: 24, query: [], faq: [], expected: 0 },
  { id: 25, query: ["doi", "doi"], faq: ["doi"], expected: 1 },
  { id: 26, query: ["zzz"], faq: ["abc"], expected: 0 },
  { id: 27, query: ["a"], faq: ["an", "anh"], expected: 0.5 },
];

describe("levenshtein", () => {
  for (const tc of levenshteinCases) {
    it(`case ${tc.id}: ${JSON.stringify(tc.a)} vs ${JSON.stringify(tc.b)}`, () => {
      assert.equal(levenshtein(tc.a, tc.b), tc.expected);
    });
  }
});

describe("similarity", () => {
  for (const tc of similarityCases) {
    it(`case ${tc.id}: ${JSON.stringify(tc.a)} vs ${JSON.stringify(tc.b)}`, () => {
      assertClose(similarity(tc.a, tc.b), tc.expected);
    });
  }
});

describe("scoreTokens", () => {
  for (const tc of scoreTokensCases) {
    it(`case ${tc.id}: query=${JSON.stringify(tc.query)} faq=${JSON.stringify(tc.faq)}`, () => {
      assertClose(scoreTokens(tc.query, tc.faq), tc.expected);
    });
  }
});

describe("properties", () => {
  const propertyPairs: readonly (readonly [string, string])[] = [
    ...levenshteinCases.map((tc) => [tc.a, tc.b] as const),
    ...similarityCases.map((tc) => [tc.a, tc.b] as const),
    ["", "x"],
    ["aaaa", "aa"],
    ["abcdef", "fedcba"],
    ["hoang", "hoan"],
  ];

  it("levenshtein is symmetric", () => {
    for (const [a, b] of propertyPairs) {
      assert.equal(
        levenshtein(a, b),
        levenshtein(b, a),
        `symmetry failed for ${JSON.stringify(a)} and ${JSON.stringify(b)}`,
      );
    }
  });

  it("similarity is always finite and within [0, 1]", () => {
    for (const [a, b] of propertyPairs) {
      for (const [x, y] of [
        [a, b],
        [b, a],
      ] as const) {
        const s = similarity(x, y);
        assert.ok(
          Number.isFinite(s) && s >= 0 && s <= 1,
          `similarity out of range [0, 1] for ${JSON.stringify(x)}, ${JSON.stringify(y)}: ${s}`,
        );
      }
    }
  });

  it("scoreTokens is invariant to faqTokens order", () => {
    for (const tc of scoreTokensCases) {
      if (tc.faq.length === 0) {
        continue;
      }
      const baseline = scoreTokens(tc.query, tc.faq);

      const reversed = [...tc.faq].reverse();
      assertClose(
        scoreTokens(tc.query, reversed),
        baseline,
        `reversed faq failed for case ${tc.id}`,
      );

      for (let shift = 1; shift < tc.faq.length; shift++) {
        const rotated = [...tc.faq.slice(shift), ...tc.faq.slice(0, shift)];
        assertClose(
          scoreTokens(tc.query, rotated),
          baseline,
          `rotation ${shift} failed for case ${tc.id}`,
        );
      }

      if (tc.faq.length >= 3) {
        const oddFirst: string[] = [];
        const evenRest: string[] = [];
        for (let i = 0; i < tc.faq.length; i++) {
          if (i % 2 === 1) {
            oddFirst.push(tc.faq[i]!);
          } else {
            evenRest.push(tc.faq[i]!);
          }
        }
        const permuted = [...oddFirst, ...evenRest];
        assertClose(
          scoreTokens(tc.query, permuted),
          baseline,
          `permutation failed for case ${tc.id}`,
        );
      }
    }
  });
});
