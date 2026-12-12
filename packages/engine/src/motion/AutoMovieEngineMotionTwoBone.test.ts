import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  AutoMovieEngineMotionTwoBone,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "../index";
import {
  type IAutoMovieQuaternion,
  type IAutoMovieVector3,
} from "@automovie/interface";

describe("AutoMovieEngineMotionTwoBone.prepare", (): void => {
  /* Independent forward placement of the resulting local rotations. */
  function tip(
    job: AutoMovieEngineMotionTwoBone.IJob,
    parent: AutoMovieEngineMotionTwoBone.ITarget["parent"],
    posed: AutoMovieEngineMotionTwoBone.IPlaced,
  ): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      parent.position,
      AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.multiply(parent.rotation, posed.root),
        AutoMovieEngineVector3.add(
          job.mid,
          AutoMovieEngineQuaternion.rotateVector(posed.mid, job.end),
        ),
      ),
    );
  }

  /**
   * Place a two-bone limb with the ozz bend, pole, twist and blend conventions.
   *
   * Scenarios:
   * 1. The ozz right-angle limb places its tip at and beside the pole axis.
   * 2. A quarter-turn twist changes the bend plane around a fixed tip.
   * 3. A weight ramp blends the shortest joint corrections and reports the miss.
   * 4. Full extension, soft extension and a coincident target retain finite poses.
   * 5. A moved parent and a non-identity base express the same rest reach.
   * 6. An oblique hinge stays on its own axis and lands its tip.
   * 7. Zero lengths and a hinge unable to change the span are refused.
   *
   * The planar cases use ozz-animation 744eb9d, `ik_two_bone_job_tests.cc`.
   */
  test("places a two-bone limb toward its target and pole", (): void => {
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const half: number = Math.SQRT1_2;
    const job: AutoMovieEngineMotionTwoBone.IJob = {
      mid: up,
      end: up,
      hinge: { x: 0, y: 0, z: 1 },
      base: { root: identity, mid: { x: 0, y: 0, z: -half, w: half } },
    };
    const parent: AutoMovieEngineMotionTwoBone.ITarget["parent"] = {
      position: zero,
      rotation: identity,
    };
    const fixed: Pick<AutoMovieEngineMotionTwoBone.ITarget, "parent" | "pole"> = {
      parent,
      pole: up,
    };
    const built: ReturnType<typeof AutoMovieEngineMotionTwoBone.prepare> =
      AutoMovieEngineMotionTwoBone.prepare(job);
    if (!built.success) throw new Error(built.errors.map(({ fix }) => fix).join(" "));
    assert.ok(built.value);
    const { at }: AutoMovieEngineMotionTwoBone.IPrepared = built.value;
    const precision: number = 1e-9;

    const aligned: AutoMovieEngineMotionTwoBone.IPlaced = at({
      ...fixed,
      target: { x: 0, y: Math.SQRT2, z: 0 },
    });
    assert.ok(
      aligned.reached &&
        qclose(aligned.mid, job.base.mid, precision) &&
        nclose(aligned.residual, 0, precision),
      "parallel pole retains a finite bend",
    );
    const beside: IAutoMovieVector3 = { x: 0.001, y: Math.SQRT2, z: 0 };
    const definite: AutoMovieEngineMotionTwoBone.IPlaced = at({
      ...fixed,
      target: beside,
    });
    const eighthTurn: IAutoMovieQuaternion = {
      x: 0,
      y: 0,
      z: Math.sin(Math.PI / 8),
      w: Math.cos(Math.PI / 8),
    };
    assert.ok(
      definite.reached &&
        qclose(definite.root, eighthTurn, 2e-6) &&
        qclose(definite.mid, job.base.mid, 2e-6) &&
        vclose(tip(job, parent, definite), beside, precision),
      "near-parallel pole chooses the published start turn",
    );

    const restTip: IAutoMovieVector3 = { x: 1, y: 1, z: 0 };
    const twisted: AutoMovieEngineMotionTwoBone.IPlaced = at({
      ...fixed,
      target: restTip,
      twist: 90,
    });
    assert.ok(
      twisted.reached &&
        qclose(twisted.root, { x: 0.5, y: 0.5, z: 0, w: half }, precision) &&
        qclose(twisted.mid, job.base.mid, precision) &&
        vclose(tip(job, parent, twisted), restTip, precision),
      "90 degree twist about the diagonal leaves the tip fixed",
    );

    const straight: AutoMovieEngineMotionTwoBone.ITarget = {
      ...fixed,
      target: { x: 2, y: 0, z: 0 },
    };
    const full: AutoMovieEngineMotionTwoBone.IPlaced = at(straight);
    const noWeight: AutoMovieEngineMotionTwoBone.IPlaced = at({
      ...straight,
      weight: 0,
    });
    const quarter: AutoMovieEngineMotionTwoBone.IPlaced = at({
      ...straight,
      weight: 0.25,
    });
    assert.ok(
      full.reached &&
        qclose(full.root, job.base.mid, precision) &&
        qclose(full.mid, identity, precision) &&
        vclose(tip(job, parent, full), straight.target, precision) &&
        nclose(full.residual, 0, precision),
      "full weight reaches the extension limit",
    );
    assert.ok(
      !noWeight.reached &&
        qclose(noWeight.root, identity, precision) &&
        qclose(noWeight.mid, job.base.mid, precision) &&
        nclose(noWeight.residual, Math.SQRT2, precision),
      "zero weight preserves the right-angle base pose",
    );

    // Opposite quarter turns about Z have the same w and opposite z.
    // Multiply each quarter-weight chord by four before normalizing it.
    const chord: number = Math.hypot(half, 3 + half);
    const sine: number = half / chord;
    const cosine: number = (3 + half) / chord;
    assert.ok(
      !quarter.reached &&
        nclose(quarter.root.z, -sine, precision) &&
        nclose(quarter.root.w, cosine, precision) &&
        nclose(quarter.mid.z, half * (sine - cosine), precision) &&
        nclose(quarter.mid.w, half * (cosine + sine), precision),
      "quarter weight normalizes both correction chords",
    );
    // The corrections cancel on the lower link, which still points along +X.
    const upperX: number = 2 * sine * cosine;
    const upperY: number = cosine * cosine - sine * sine;
    assert.ok(
      vclose(
        tip(job, parent, quarter),
        { x: 1 + upperX, y: upperY, z: 0 },
        precision,
      ) && nclose(quarter.residual, Math.hypot(1 - upperX, upperY), precision),
      "quarter weight places the tip and reports its remaining distance",
    );

    const farther: AutoMovieEngineMotionTwoBone.IPlaced = at({
      ...fixed,
      target: { x: 3, y: 0, z: 0 },
    });
    const eased: AutoMovieEngineMotionTwoBone.IPlaced = at({
      ...fixed,
      target: { x: 1.5, y: 0, z: 0 },
      soften: 0.5,
    });
    const folded: AutoMovieEngineMotionTwoBone.IPlaced = at({
      ...fixed,
      target: zero,
    });
    const easedLength: number = 2 - 1296 / 2401;
    assert.ok(
      !farther.reached &&
        nclose(farther.residual, 1, precision) &&
        !eased.reached &&
        nclose(eased.residual, 1.5 - easedLength, precision) &&
        vclose(tip(job, parent, eased), { x: easedLength, y: 0, z: 0 }, precision) &&
        !folded.reached &&
        nclose(folded.residual, 0, precision) &&
        qclose(folded.mid, { x: 0, y: 0, z: -1, w: 0 }, precision),
      "unreachable, softened and fully folded targets",
    );

    const movedJob: AutoMovieEngineMotionTwoBone.IJob = {
      ...job,
      base: { ...job.base, root: { x: half, y: 0, z: 0, w: half } },
    };
    const moved: ReturnType<typeof AutoMovieEngineMotionTwoBone.prepare> =
      AutoMovieEngineMotionTwoBone.prepare(movedJob);
    if (!moved.success) throw new Error(moved.errors.map(({ fix }) => fix).join(" "));
    assert.ok(moved.value);
    const result: AutoMovieEngineMotionTwoBone.IPlaced = moved.value.at({
      parent: {
        position: { x: 3, y: 4, z: 5 },
        rotation: { x: 0, y: half, z: 0, w: half },
      },
      target: { x: 4, y: 4, z: 4 },
      pole: { x: 1, y: 0, z: 0 },
    });
    assert.ok(
      result.reached &&
        qclose(result.root, movedJob.base.root, precision) &&
        qclose(result.mid, movedJob.base.mid, precision) &&
        nclose(result.residual, 0, precision),
      "rigid parent covariance preserves the local pose",
    );

    const skewJob: AutoMovieEngineMotionTwoBone.IJob = {
      ...job,
      hinge: { x: 0, y: half, z: half },
      base: { root: identity, mid: identity },
    };
    const skew: ReturnType<typeof AutoMovieEngineMotionTwoBone.prepare> =
      AutoMovieEngineMotionTwoBone.prepare(skewJob);
    if (!skew.success) throw new Error(skew.errors.map(({ fix }) => fix).join(" "));
    assert.ok(skew.value);
    const skewTarget: IAutoMovieVector3 = { x: Math.sqrt(3), y: 0, z: 0 };
    const skewed: AutoMovieEngineMotionTwoBone.IPlaced = skew.value.at({
      ...fixed,
      target: skewTarget,
    });
    assert.ok(
      skewed.reached &&
        qclose(skewed.mid, { x: 0, y: -0.5, z: -0.5, w: half }, precision) &&
        vclose(tip(skewJob, parent, skewed), skewTarget, precision),
      "the oblique hinge has reach squared 3 + cos(angle)",
    );

    for (const axis of ["mid", "end", "hinge"] as const) {
      const failed: ReturnType<typeof AutoMovieEngineMotionTwoBone.prepare> =
        AutoMovieEngineMotionTwoBone.prepare({
          ...job,
          [axis]: axis === "hinge" ? up : zero,
        });
      assert.ok(
        !failed.success &&
          failed.errors[0]!.axis === axis &&
          failed.errors[0]!.cause === (axis === "hinge" ? "hinge" : "length"),
        `${axis} refusal`,
      );
    }
  });
});
