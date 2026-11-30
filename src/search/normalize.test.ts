import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalize, tokenize } from "./normalize.ts";

interface TestCase {
  readonly id: number;
  readonly label: string;
  readonly input: string;
  readonly expectedNormalized: string;
  readonly expectedTokens: readonly string[];
}

const cases: readonly TestCase[] = [
  { id: 1, label: "NFC e-acute (\\u00e9)", input: "\u00e9", expectedNormalized: "e", expectedTokens: ["e"] },
  { id: 2, label: "NFD e + combining acute (e\\u0301)", input: "e\u0301", expectedNormalized: "e", expectedTokens: ["e"] },
  { id: 3, label: "Đổi  size", input: "Đổi  size", expectedNormalized: "doi size", expectedTokens: ["doi", "size"] },
  { id: 4, label: "ĐỔI TRẢ", input: "ĐỔI TRẢ", expectedNormalized: "doi tra", expectedTokens: ["doi", "tra"] },
  { id: 5, label: "extra whitespace địa chỉ", input: "  địa    chỉ ", expectedNormalized: "dia chi", expectedTokens: ["dia", "chi"] },
  { id: 6, label: "slash separator", input: "đổi/trả", expectedNormalized: "doi tra", expectedTokens: ["doi", "tra"] },
  { id: 7, label: "hyphen separator", input: "e-mail", expectedNormalized: "e mail", expectedTokens: ["e", "mail"] },
  { id: 8, label: "apostrophe separator", input: "don't", expectedNormalized: "don t", expectedTokens: ["don", "t"] },
  { id: 9, label: "percent attached to digits", input: "giảm 50%", expectedNormalized: "giam 50%", expectedTokens: ["giam", "50%"] },
  { id: 10, label: "text with emoji", input: "thanh toán 😊", expectedNormalized: "thanh toan", expectedTokens: ["thanh", "toan"] },
  { id: 11, label: "emoji only", input: "😊", expectedNormalized: "", expectedTokens: [] },
  { id: 12, label: "percent signs only", input: "%%%", expectedNormalized: "%%%", expectedTokens: [] },
  { id: 13, label: "spaces only", input: "   ", expectedNormalized: "", expectedTokens: [] },
  { id: 14, label: "empty string", input: "", expectedNormalized: "", expectedTokens: [] },
  { id: 15, label: "non-Latin CJK", input: "退款", expectedNormalized: "", expectedTokens: [] },
  { id: 16, label: "Another word", input: "Ăn Ấm Ê Ô Ơ Ư", expectedNormalized: "an am e o o u", expectedTokens: ["an", "am", "e", "o", "o", "u"] },
];

describe("normalize and tokenize", () => {
  for (const tc of cases) {
    it(`case ${tc.id}: ${tc.label}`, () => {
      assert.equal(normalize(tc.input), tc.expectedNormalized);
      assert.deepEqual(tokenize(tc.input), tc.expectedTokens);
    });
  }

  it("property: normalize is idempotent for all test inputs", () => {
    for (const tc of cases) {
      const once = normalize(tc.input);
      assert.equal(normalize(once), once, `idempotency failed for case ${tc.id}`);
    }
  });
});
