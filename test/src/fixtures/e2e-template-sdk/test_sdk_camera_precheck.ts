import type {
  IAutoMovieCameraError,
  IAutoMovieProductionCheck,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import * as path from "node:path";

/**
 * An installed production checks a delivery camera from its authored module.
 * The post blocks the first two samples and the third is clear. The failed
 * stage retains the measured blocker, time window and subject projection.
 *
 * @evidence contracts/development/testing.md#behavioral-verification A fresh process runs the installed CLI bin with an unavailable Chromium executable.
 * @evidence contracts/development/testing.md#independent-expectations The centered metre box starts 4.5 metres from a 90-degree camera, so each projected bound has magnitude 1/9. The 2 Hz samples before the post disappears are 0 and 0.5 seconds.
 */
export function test_sdk_camera_precheck(): void {
  const root: string = process.cwd();
  const entry: string = path.join(
    "test", "features", "sdk", "internal", "cameraPrecheckTargets.ts",
  );
  const manifest: string = createRequire(path.join(root, "package.json")).resolve(
    "automovie/package.json",
  );
  const { bin }: { bin: { automovie: string } } = JSON.parse(
    readFileSync(manifest, "utf8"),
  );
  const result: SpawnSyncReturns<string> = spawnSync(
    process.execPath,
    [
      path.resolve(path.dirname(manifest), bin.automovie),
      "check",
      "--module",
      entry,
      "--subject",
      "court",
      "--only",
      "camera",
      "--run",
      "--require",
      "staging",
      "--json",
    ],
    {
      cwd: root,
      env: {
        ...process.env,
        NODE_OPTIONS: undefined,
        CHROME_PATH: path.join(root, path.dirname(entry), "unavailable-chromium"),
      },
      encoding: "utf8",
      timeout: 20_000,
      windowsHide: true,
    },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stderr);
  const report: IAutoMovieProductionCheck.IReport = JSON.parse(result.stdout);
  assert.equal(report.blocked, true);
  assert.equal(report.items.length, 1);
  const item: IAutoMovieProductionCheck.IResult = report.items[0]!;
  assert.equal(item.state, "failed");
  assert.match(
    item.message,
    /actor\.hero.*hoop\.post.*from 0 to 0\.5 s.*projected bounds/u,
  );
  assert.ok(item.validation?.success === false);
  assert.equal(item.validation.errors.length, 1);
  const error: IAutoMovieCameraError =
    item.validation.errors[0] as IAutoMovieCameraError;
  assert.equal(error.domain, "camera");
  assert.equal(error.kind, "occlusion");
  assert.equal(error.shot, "wide");
  assert.equal(error.blocker, "hoop.post");
  assert.equal(error.occludedShare, 1);
  assert.deepEqual(error.span, { start: 0, end: 0.5 });
  assert.ok(error.screenBox !== undefined);
  assert.ok(Math.abs(error.screenBox.minX + 1 / 9) < 1e-12);
  assert.ok(Math.abs(error.screenBox.minY + 1 / 9) < 1e-12);
  assert.ok(Math.abs(error.screenBox.maxX - 1 / 9) < 1e-12);
  assert.ok(Math.abs(error.screenBox.maxY - 1 / 9) < 1e-12);
}
