import { AutoMovieEngineVector3 } from "@automovie/engine";
import * as contract from "@automovie/interface";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

/**
 * A production's ESM test and CommonJS consumers see one instance of the SDK.
 * The installed engine computes the distance between the ends of a 3-4-5 triangle.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Reads the same public modules through an installed test's imports and Node's require entry.
 * @evidence contracts/development/testing.md#independent-expectations Checks export identity across the two loaders and an independently known vector length.
 */
export function test_sdk_module_identity(): void {
  const load: NodeJS.Require = createRequire(path.resolve("package.json"));
  const engine: typeof import("@automovie/engine") = load("@automovie/engine");
  assert.equal(engine.AutoMovieEngineVector3, AutoMovieEngineVector3);
  assert.equal(load("@automovie/interface"), contract);
  assert.equal(
    AutoMovieEngineVector3.distance({ x: 0, y: 1, z: 0 }, { x: 3, y: 1, z: 4 }),
    5,
  );
}
