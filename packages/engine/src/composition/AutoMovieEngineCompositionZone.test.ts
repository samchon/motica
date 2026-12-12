import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import type { IAutoMovieVector3, IAutoMovieZone } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieEngineCompositionZone } from "./AutoMovieEngineCompositionZone";

function point(result: ReturnType<typeof AutoMovieEngineCompositionZone.resolve>): IAutoMovieVector3 {
  assert.ok(result.success);
  return result.value;
}

describe("AutoMovieEngineCompositionZone.resolve", (): void => {
  /**
   * `resolveZone` gives the world point a move goes to inside a zone.
   *
   * Zone: centre (10, 0, 20), radius 4, landmark `door` at (12, 0, 21).
   *
   * Scenarios:
   *
   * 1. No target gives a copy of the centre.
   * 2. A landmark name gives its world coordinates.
   * 3. Bearing 0 at share 0.5 moves 2 along +Z: (10, 0, 22); bearing pi / 2 at share
   *    1 moves 4 along +X: (14, 0, 20).
   * 4. An unknown zone, an unknown landmark and a share of 2 are refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies centre, landmark and bearing targets and unknown names and share refusal, including the centre copy check.
   * @evidence contracts/development/testing.md#behavioral-verification Calls CompositionZone.resolve with a single authored zone and its landmark, then checks the coordinates, centre identity and malformed lookups.
   * @evidence contracts/development/testing.md#independent-expectations Midradius along +Z adds 2 m to z = 20, and full radius along +X adds 4 m to x = 10. These axis-aligned cases distinguish the bearing convention, and the literal landmark pin fixes its world coordinates.
   */
  test("resolveZone gives the world point a move goes to inside a zone", (): void => {
    const zones: IAutoMovieZone[] = [
      {
        id: "yard",
        center: { x: 10, y: 0, z: 20 },
        radius: 4,
        landmarks: { door: { x: 12, y: 0, z: 21 } },
      },
    ];
    const centre: IAutoMovieVector3 = point(AutoMovieEngineCompositionZone.resolve(
      zones,
      "yard",
    ));
    assert.deepEqual(centre, { x: 10, y: 0, z: 20 }, "centre");
    assert.ok(centre !== zones[0]!.center, "copy");
    assert.deepEqual(point(AutoMovieEngineCompositionZone.resolve(zones, "yard", "door")), { x: 12, y: 0, z: 21 }, "landmark");
    const ahead: IAutoMovieVector3 = point(AutoMovieEngineCompositionZone.resolve(
      zones,
      "yard",
      {
        bearing: 0,
        share: 0.5,
      },
    ));
    assert.ok(nclose(ahead.x, 10, 1e-12) && nclose(ahead.z, 22, 1e-12), "ahead");
    const side: IAutoMovieVector3 = point(AutoMovieEngineCompositionZone.resolve(
      zones,
      "yard",
      {
        bearing: Math.PI / 2,
        share: 1,
      },
    ));
    assert.ok(nclose(side.x, 14, 1e-12) && nclose(side.z, 20, 1e-12), "side");
    for (const [result, path, value] of [
      [AutoMovieEngineCompositionZone.resolve(zones, "roof"), "$input.id", "roof"],
      [AutoMovieEngineCompositionZone.resolve(zones, "yard", "gate"), "$input.where", "gate"],
      [AutoMovieEngineCompositionZone.resolve(zones, "yard", "toString"), "$input.where", "toString"],
      [AutoMovieEngineCompositionZone.resolve(zones, "yard", { bearing: 0, share: 2 }), "$input.where.share", 2],
    ] as const) {
      assert.ok(!result.success);
      assert.deepEqual([result.errors[0]!.path, result.errors[0]!.value, result.value], [path, value, null]);
    }
  });
});
