import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { readHumanRegionTangent } from "./readHumanRegionTangent";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("readHumanRegionTangent", () => {
  test("lays a point beside a region on the body's surface, on its bone", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const own: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.regions.abdomen;
    assert.deepEqual(requireMotionValue(readHumanRegionTangent(body, "abdomen", undefined)), own);
    // No offset lays the point on the region's own point and normal.
    const zero: IAutoMovieHumanoidSurfaces.IFrame = requireMotionValue(readHumanRegionTangent(
      body,
      "abdomen",
      { up: 0, out: 0 },
    ))!;
    assert.equal(zero.bone, own.bone);
    assert.ok(AutoMovieEngineVector3.distance(zero.point, own.point) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(zero.normal, own.normal) <= 1e-9);
    const beside: IAutoMovieHumanoidSurfaces.IFrame = requireMotionValue(readHumanRegionTangent(
      body,
      "abdomen",
      { up: 0.03, out: 0.04 },
    ))!;
    assert.equal(beside.bone, own.bone);
    // On the curved surface the point stands about as far from the region's
    // point as the offset's length, never farther.
    const apart: number = AutoMovieEngineVector3.distance(beside.point, own.point);
    assert.ok(apart > 0.04 && apart <= 0.05 + 1e-9, `${apart}`);
    assert.ok(Math.abs(AutoMovieEngineVector3.length(beside.normal) - 1) < 1e-9);
  });

  test("refuses an offset across a region no ray places", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const refused: ReturnType<typeof readHumanRegionTangent> = readHumanRegionTangent(
      body, "palmRight", { up: 0.01, out: 0 },
    );
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]?.kind, "parameter");
    assert.equal(refused.errors[0]?.axis, "target.tangent");
  });
});
