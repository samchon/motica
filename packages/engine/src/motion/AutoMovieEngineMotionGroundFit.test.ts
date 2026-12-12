import { nclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  AutoMovieEngineMotionGroundFit,
  AutoMovieEngineQuaternion,
} from "../index";
import {
  type IAutoMovieMotionGround,
  type IAutoMovieMotionGroundFit,
  type IAutoMovieTransform,
  type IAutoMovieVector3,
} from "@automovie/interface";

describe("AutoMovieEngineMotionGroundFit", (): void => {
  /** A level placement whose height the fit replaces. */
  function placement(x: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y: 7, z },
      rotation: AutoMovieEngineQuaternion.identity(),
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  /** Unwrap a successful ground fit. */
  function value<Value>(
    result: IAutoMovieMotionGroundFit.IResult<Value>,
  ): Value {
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  /**
   * Fit a height plane and place ordered wheel patches against world ground.
   *
   * Scenarios:
   *
   * 1. A raised corner gives the least-squares plane of a square.
   * 2. Collinear patches fix only the slope along their line. Coincident plan
   *    positions give the mean height. Empty contacts refuse both operations.
   * 3. Nonuniform scale and an off-centre axle midpoint preserve the world
   *    plan position of the midpoint when the chassis inclines on a side slope.
   * 4. One raised wheel patch gives signed residuals in wheel order.
   * 5. The world frame aligns its up axis to a nonunit normal and keeps heading.
   * 6. The placement reader samples only the level contacts and keeps its live
   *    ground during a nested read with another field.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the plane ranks, signed wheel travel, scaled placement and heading.
   * @evidence contracts/development/testing.md#behavioral-verification Uses the public plane, full fit, placement and orientation with synthetic supports and counted height reads.
   * @evidence contracts/development/testing.md#independent-expectations The square uses orthogonal columns in the normal equations. The side slope uses the 3-4-5 triangle. Signed residuals use the closed-form fitted plane and placed wheel coordinates.
   */
  test("fits a ground plane under contacts and places a chassis on it", (): void => {
    const wheels: readonly IAutoMovieVector3[] = [
      { x: -1, y: 0, z: -1 },
      { x: 1, y: 0, z: -1 },
      { x: -1, y: 0, z: 1 },
      { x: 1, y: 0, z: 1 },
    ];
    const raised: IAutoMovieMotionGround = {
      height: (x: number, z: number): number => (x > 0 && z > 0 ? 0.04 : 0),
    };
    const square: IAutoMovieMotionGroundFit.IPlane = value(
      AutoMovieEngineMotionGroundFit.plane(
        wheels.map((p) => ({ ...p, y: raised.height(p.x, p.z) })),
      ),
    );
    assert.ok(
      vclose(square.point, { x: 0, y: 0.01, z: 0 }, 1e-15) &&
        nclose(square.slope.x, 0.01, 1e-15) &&
        nclose(square.slope.z, 0.01, 1e-15),
      "the mean and both slopes are one quarter of the raised corner",
    );
    const diagonal: IAutoMovieMotionGroundFit.IPlane = value(
      AutoMovieEngineMotionGroundFit.plane([
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 0.2, z: 1 },
        { x: 2, y: 0.4, z: 2 },
      ]),
    );
    assert.ok(
      nclose(diagonal.slope.x, 0.1, 1e-12) &&
        nclose(diagonal.slope.z, 0.1, 1e-12),
      "a diagonal supports a slope along its length and zero across it",
    );
    const vertical: IAutoMovieMotionGroundFit.IPlane = value(
      AutoMovieEngineMotionGroundFit.plane([
        { x: 1, y: 0.25, z: 2 },
        { x: 1, y: 0.75, z: 2 },
      ]),
    );
    assert.ok(
      vclose(vertical.point, { x: 1, y: 0.5, z: 2 }, 1e-15) &&
        vclose(vertical.normal, { x: 0, y: 1, z: 0 }, 1e-15),
      "coincident plan positions give a level plane through the mean",
    );
    for (const [index, result] of [
      AutoMovieEngineMotionGroundFit.plane([]),
      AutoMovieEngineMotionGroundFit.prepareFit({ contacts: [] })(
        placement(0, 0),
      ),
      AutoMovieEngineMotionGroundFit.preparePlacement({ contacts: [] })(
        placement(0, 0),
      ),
    ].entries()) {
      if (result.success) assert.fail("empty support refuses the plane");
      assert.deepEqual(
        result.errors.map(({ domain, kind, path, value, reason }) => [domain, kind, path, value, reason]),
        [["constraint", "range", index === 0 ? "$input" : "$input.contacts", 0, "no support point carries the plane"]],
        "empty support refuses the plane",
      );
    }

    const scaled: IAutoMovieTransform = {
      ...placement(1, 2),
      scale: { x: 2, y: 3, z: 4 },
    };
    const contacts: IAutoMovieVector3[] = wheels.map((wheel) => ({
      x: wheel.x + 1,
      y: -0.5,
      z: wheel.z,
    }));
    const fit = AutoMovieEngineMotionGroundFit.prepareFit({
      contacts,
      ground: { height: (x: number): number => 0.75 * x },
    });
    for (const x of [1, -3, 1]) {
      const result: IAutoMovieMotionGroundFit.IFit = value(
        fit({ ...scaled, translation: { ...scaled.translation, x } }),
      );
      // The scaled centroid (2, -1.5, 0) rotates to (2.5, 0, 0).
      assert.ok(
        vclose(
            result.plane.point,
            { x: x + 2, y: 0.75 * (x + 2), z: 2 },
            1e-12,
          ) &&
            vclose(
              result.placement.translation,
              { x: x - 0.5, y: 0.75 * (x + 2), z: 2 },
              1e-12,
            ) &&
            vclose(result.placement.scale, scaled.scale, 1e-12) &&
            result.residuals.every((r: number): boolean => nclose(r, 0, 1e-12)),
        `the wheel midpoint sits on the slope at world x = ${x + 2}`,
      );
    }
    const level: IAutoMovieMotionGroundFit.IFit = value(
      AutoMovieEngineMotionGroundFit.prepareFit({ contacts })(scaled),
    );
    assert.ok(
      vclose(level.placement.translation, { x: 1, y: 1.5, z: 2 }, 1e-12),
      "missing ground means y = 0",
    );
    const readPlacement = AutoMovieEngineMotionGroundFit.preparePlacement({
      contacts,
    });
    let heightReads: number = 0;
    const outer = value(
      readPlacement(scaled, {
        height: (): number => {
          if (++heightReads === 1) {
            const inner = value(
              readPlacement(scaled, { height: (): number => 7 }),
            );
            assert.ok(
              vclose(inner.placement.translation, { x: 1, y: 8.5, z: 2 }, 1e-12),
              "the nested read uses its own live ground",
            );
          }
          return 3;
        },
      }),
    );
    const replay = value(readPlacement(scaled));
    assert.equal(heightReads, 4, "the placement reads each level contact once");
    assert.ok(
      vclose(outer.placement.translation, { x: 1, y: 4.5, z: 2 }, 1e-12) &&
        vclose(replay.placement.translation, { x: 1, y: 1.5, z: 2 }, 1e-12),
      "nested and live reads preserve the outer and default ground",
    );

    const bump: IAutoMovieMotionGroundFit.IFit = value(
      AutoMovieEngineMotionGroundFit.prepareFit({
        contacts: wheels,
        ground: raised,
      })(placement(0, 0)),
    );
    const normalLength: number = Math.hypot(0.01, 1, 0.01);
    const forwardLength: number = Math.hypot(0.01, 1);
    assert.ok(
      wheels.every(({ x, z }, i): boolean => {
        // At zero heading, up is (-.01, 1, -.01) / |n|, forward is
        // (0, .01, 1) / |f|, and the left axis is their cross product.
        const placedY: number =
          0.01 +
          (0.01 * x) / (normalLength * forwardLength) +
          (0.01 * z) / forwardLength;
        return nclose(bump.residuals[i]!, raised.height(x, z) - placedY, 1e-12);
      }),
      "residuals are signed ground-minus-wheel heights in wheel order",
    );
    const rotation = AutoMovieEngineMotionGroundFit.orientation(30, {
      x: -3,
      y: 4,
      z: 0,
    });
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      {
        x: 0,
        y: 1,
        z: 0,
      },
    );
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      { x: 0, y: 0, z: 1 },
    );
    assert.ok(
      vclose(up, { x: -0.6, y: 0.8, z: 0 }, 1e-12) &&
        nclose(Math.atan2(forward.x, forward.z), Math.PI / 6, 1e-12),
      "the normal and forward projection give the world up and heading",
    );
    assert.ok(
      throwsError( () =>
        AutoMovieEngineMotionGroundFit.orientation(30, { x: 1, y: 0, z: 0 })),
      "a horizontal normal has no upward component",
    );
  });
});

describe("AutoMovieEngineMotionGroundFit.prepareFit", (): void => {
  /**
   * Keep the support midpoint when local coordinates and live scale have opposite magnitudes.
   *
   * Scenarios:
   *
   * 1. Two positive then two negative extreme X coordinates form a rectangle on a side slope.
   * 2. Three equal maximum local heights become an ordinary world height.
   * 3. One subnormal local height contributes to the mean after scaling it up.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names overflow, the maximum mean and subnormal contributions.
   * @evidence contracts/development/testing.md#behavioral-verification Reads prepared fits at reciprocal local and live scales.
   * @evidence contracts/development/testing.md#independent-expectations Symmetry fixes the plan midpoint, the side slope gives a 3-4-5 triangle, and flat ground gives the negated mean height and signed offsets.
   */
  test("keeps extreme and subnormal coordinates representable", (): void => {
    const relative: number = 1e-12;
    const level: IAutoMovieTransform = {
      translation: { x: 0, y: 7, z: 0 },
      rotation: AutoMovieEngineQuaternion.identity(),
      scale: { x: 1, y: 1, z: 1 },
    };
    const rectangle = AutoMovieEngineMotionGroundFit.prepareFit({
      contacts: [
        { x: 1e308, y: -0.5, z: -1 },
        { x: 1e308, y: -0.5, z: 1 },
        { x: -1e308, y: -0.5, z: -1 },
        { x: -1e308, y: -0.5, z: 1 },
      ],
      ground: { height: (x: number): number => 0.75 * x },
    });
    for (const xScale of [1e-308, 2e-308]) {
      const fit = rectangle({ ...level, scale: { x: xScale, y: 3, z: 1 } });
      assert.ok(fit.success);
      const result = fit.value;
      const halfWidth: number = 1e308 * xScale;
      // The scaled midpoint is (0, -1.5, 0). Its tilt gives (0.9, -1.2, 0).
      assert.ok(
        nclose(result.plane.slope.x, 0.75, 0.75 * relative) &&
          vclose(result.plane.point, { x: 0, y: 0, z: 0 }, halfWidth * relative) &&
          vclose(
            result.placement.translation,
            { x: -0.9, y: 1.2, z: 0 },
            1.5 * relative,
          ) &&
          result.residuals.every((r: number): boolean =>
            nclose(r, 0, halfWidth * relative),
          ),
        `an extreme rectangle fits the side slope at half-width ${halfWidth}`,
      );
    }

    const maximum: number = Number.MAX_VALUE;
    const reducedHeight: number = maximum * 1e-308;
    const highFit = AutoMovieEngineMotionGroundFit.prepareFit({
      contacts: [
        { x: -1, y: maximum, z: -1 },
        { x: 1, y: maximum, z: -1 },
        { x: 0, y: maximum, z: 2 },
      ],
    })({ ...level, scale: { x: 1, y: 1e-308, z: 1 } });
    assert.ok(highFit.success);
    const high = highFit.value;
    assert.ok(
      nclose(
        high.placement.translation.y,
        -reducedHeight,
        reducedHeight * relative,
      ) &&
        high.residuals.every((r: number): boolean =>
          nclose(r, 0, reducedHeight * relative),
        ),
      "three maximum local heights have the same scaled mean height",
    );

    const tinyFit = AutoMovieEngineMotionGroundFit.prepareFit({
      contacts: [
        { x: -1, y: -Number.MIN_VALUE, z: -1 },
        { x: 1, y: 0, z: -1 },
        { x: -1, y: 0, z: 1 },
        { x: 1, y: 0, z: 1 },
      ],
    })({ ...level, scale: { x: 1, y: 1e308, z: 1 } });
    assert.ok(tinyFit.success);
    const tiny = tinyFit.value;
    const rise: number = (Number.MIN_VALUE * 1e308) / 4;
    assert.ok(
      nclose(tiny.placement.translation.y, rise, rise * relative) &&
        [3, -1, -1, -1].every((offset: number, i: number): boolean =>
          nclose(tiny.residuals[i]!, offset * rise, rise * relative),
        ),
      "an enlarged subnormal support contributes to the midpoint height",
    );
  });
});
