import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import os from "node:os";
import { describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const configUrl = pathToFileURL(fileURLToPath(new URL("./config.ts", import.meta.url))).href;
const evalCode = `const { config } = await import(${JSON.stringify(configUrl)}); process.stdout.write(String(config.searchThreshold));`;

function runConfig(searchThreshold?: string) {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: "postgresql://u:p@localhost:5433/x",
  };
  delete env.SEARCH_THRESHOLD;
  delete env.FORCE_COLOR;
  delete env.NO_COLOR;
  if (searchThreshold !== undefined) {
    env.SEARCH_THRESHOLD = searchThreshold;
  }

  return spawnSync(process.execPath, ["--input-type=module", "-e", evalCode], {
    cwd: os.tmpdir(),
    env,
    encoding: "utf8",
  });
}

describe("config SEARCH_THRESHOLD", () => {
  it("defaults to 0.6 when unset", () => {
    const result = runConfig(undefined);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), "0.6");
  });

  for (const tc of [
    { raw: "0", expected: "0" },
    { raw: "1", expected: "1" },
    { raw: "0.75", expected: "0.75" },
    { raw: " 0.7 ", expected: "0.7" },
  ]) {
    it(`accepts valid threshold ${JSON.stringify(tc.raw)}`, () => {
      const result = runConfig(tc.raw);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout.trim(), tc.expected);
    });
  }

  for (const bad of ["abc", "1.5", "-0.1", "", ".5", "1e-1", "NaN"]) {
    it(`rejects invalid threshold ${JSON.stringify(bad)} with exit code 1`, () => {
      const result = runConfig(bad);
      assert.equal(result.status, 1);
      assert.ok(
        result.stderr.includes("SEARCH_THRESHOLD"),
        `expected stderr to mention SEARCH_THRESHOLD, got: ${result.stderr}`,
      );
    });
  }
});
