import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IGlideSlope } from "./IGlideSlope";
import { prepareGlideSlope } from "./prepareGlideSlope";

/** A fixed deck at the origin with one 1 m by 3 m top face, or none. */
function context(tilt?: IAutoMovieQuaternion): Parameters<typeof prepareGlideSlope>[0] {
  const frame: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: AutoMovieEngineQuaternion.identity(),
  };
  const affordances: IAutoMovieAffordance[] =
    tilt === undefined
      ? []
      : [
          {
            id: "top",
            kind: "surface",
            frame: { translation: frame.position, rotation: tilt, scale: { x: 1, y: 1, z: 1 } },
            extent: null,
            width: 1,
            depth: 3,
          },
        ];
  return {
    offset: 0,
    prop: (): IAutoMovieMotionHumanPropReader => ({
      prop: { subject: "deck", fixed: true, frame, points: {}, affordances },
      frame: (): IAutoMovieRigidTransform => frame,
    }),
  };
}

describe("prepareGlideSlope", () => {
  // A 10 degree descent: pitch about +X.
  const grade: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(10);
  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  test("orients travel on the deck's own plane, dropping sin(10 degrees) per metre", () => {
    const deck: IGlideSlope = requireMotionValue(prepareGlideSlope(context(grade), "deck", grade));
    for (const x of [0.11, -0.11]) {
      const down: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(deck.rotation, { x, y: 0, z: 1 });
      assert.ok(Math.abs(down.y + Math.sin(Math.PI / 18)) < 1e-12);
    }
    assert.equal(deck.point, "top");
  });

  test("settles an entering sole onto the plane within the site tolerance and refuses one beyond it", () => {
    const deck: IGlideSlope = requireMotionValue(prepareGlideSlope(context(grade), "deck", grade));
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(grade, { x: 0, y: 1, z: 0 });
    const near: number = AutoMovieEngineFilmTolerance.SITE / 2;
    const settled: IAutoMovieVector3 = requireMotionValue(
      deck.enter({ x: normal.x * near, y: normal.y * near, z: normal.z * near }),
    );
    assert.ok(Math.abs(settled.x) < 1e-15 && Math.abs(settled.y) < 1e-15 && Math.abs(settled.z) < 1e-15);
    const far: number = 2 * AutoMovieEngineFilmTolerance.SITE;
    assert.equal(readMotionFinding(deck.enter({ x: normal.x * far, y: normal.y * far, z: normal.z * far })).axis, "slope");
  });

  test("admits straight travel within the 3 m deck and refuses travel past its ends or sides", () => {
    const deck: IGlideSlope = requireMotionValue(prepareGlideSlope(context(grade), "deck", grade));
    assert.ok(deck.travel(origin, origin, 1, 0).success);
    // From the centre the deck ends 1.5 m ahead.
    assert.equal(readMotionFinding(deck.travel(origin, origin, 2, 0)).axis, "slope");
    // A tight turn of radius 0.5 m sweeps past the 0.5 m half width.
    assert.equal(readMotionFinding(deck.travel(origin, origin, 1.5, 2)).axis, "slope");
  });

  test("refuses a deck whose grade differs from the authored one, or a missing face", () => {
    assert.equal(readMotionFinding(prepareGlideSlope(context(AutoMovieEngineQuaternion.identity()), "deck", grade)).axis, "slope");
    assert.equal(readMotionFinding(prepareGlideSlope(context(), "deck", grade)).axis, "slope");
  });
});
