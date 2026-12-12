import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import { check } from "./check";

/*
 * One target, `film`, measures the number in `chair.json` against two
 * criteria: `clear` passes at 1 m and `high` needs 2 m. The `ship` stage
 * requires `high`.
 */
const MODULE: string = `
import { readFile } from "node:fs/promises";
import { join } from "node:path";
const measure = async (root) => Number(await readFile(join(root, "chair.json"), "utf8"));
const base = { kind: "measure", scope: "chair", inputs: ["chair.json"], unit: "m", measure };
export default [{
  id: "film",
  required: { ship: ["high"] },
  checks: [
    { ...base, id: "clear", title: "The chair stands", minimum: 1 },
    { ...base, id: "high", title: "The chair is tall", minimum: 2 },
  ],
}];
`;

describe("check", () => {
  test("reports that a production without the default module selects nothing", async () => {
    await withProduction(async (root: string): Promise<void> => {
      const out: string[] = [];
      assert.equal(await check({ root, args: [], env: {}, write: (text) => out.push(text) }), 0);
      assert.deepEqual(out, ["No production checks selected. Edit src/executable/check.ts.\n"]);
    });
  });

  test("loads a named module even when it is absent", async () => {
    await withProduction(async (root: string): Promise<void> => {
      // Node names the missing entry; its code depends on the loader's module system.
      await assert.rejects(check({ root, args: ["--module", "src/absent.mjs"], env: {}, write: () => {} }), {
        message: /absent\.mjs/u,
      });
    });
  });

  test("prints unpassed checks first, each with its message and evidence", async () => {
    await withProduction(async (root: string): Promise<void> => {
      // A process measures a module's bytes once, so each read names its own copy.
      await fs.writeFile(path.join(root, "src", "status.mjs"), MODULE);
      await fs.writeFile(path.join(root, "src", "run.mjs"), MODULE);
      const out: string[] = [];
      assert.equal(
        await check({ root, args: ["--module", "src/status.mjs"], env: {}, write: (text) => out.push(text) }),
        0,
      );
      assert.deepEqual(out, [
        "not-run film/clear: The chair stands (chair)\n  Run this measurement with check --run.\n" +
          "not-run film/high: The chair is tall (chair)\n  Run this measurement with check --run.\n",
      ]);

      out.length = 0;
      assert.equal(
        await check({ root, args: ["--module", "src/run.mjs", "--run"], env: {}, write: (text) => out.push(text) }),
        0,
      );
      assert.deepEqual(out, [
        `failed film/high: The chair is tall (chair)\n  1 m. Required 2 through ∞ m. [${receipt("high")}]\n` +
          `passed film/clear: The chair stands (chair)\n  1 m. Required 1 through ∞ m. [${receipt("clear")}]\n`,
      ]);
    });
  });

  test("writes the whole report as JSON and returns 1 for an unsatisfied required stage", async () => {
    await withProduction(async (root: string): Promise<void> => {
      await fs.writeFile(path.join(root, "src", "check.mjs"), MODULE);
      const out: string[] = [];
      const status: number = await check({
        root,
        args: ["--module", "src/check.mjs", "--require", "ship", "--only", "high", "--json"],
        env: {},
        write: (text) => out.push(text),
      });
      assert.equal(status, 1);
      // One write: the whole report and its closing newline.
      assert.deepEqual(out.map((text) => text.endsWith("\n")), [true]);
      assert.deepEqual(JSON.parse(out.join("")), {
        targets: ["film"],
        requiredStage: "ship",
        items: [
          {
            target: "film",
            id: "high",
            title: "The chair is tall",
            scope: "chair",
            required: true,
            state: "not-run",
            message: "Run this measurement with check --run.",
          },
        ],
        blocked: true,
      });
    });
  });
});

/** The production-relative receipt of one `film` check. */
function receipt(id: string): string {
  const digest: string = createHash("sha256").update(JSON.stringify(["film", id])).digest("hex");
  return path.join(".cache", "automovie", "check", `${digest}.json`);
}

async function withProduction(run: (root: string) => Promise<void>): Promise<void> {
  const root: string = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "automovie-check-")));
  try {
    await fs.writeFile(path.join(root, "package.json"), '{"name":"film","type":"module"}');
    await fs.writeFile(path.join(root, "chair.json"), "1");
    await fs.mkdir(path.join(root, "src"));
    await run(root);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}
