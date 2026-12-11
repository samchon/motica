import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieJointAxes,
  IAutoMovieJointConstraint,
  IAutoMovieJointRotationFrame,
  IAutoMoviePreparedJointRotationFrame,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { DEFAULT_HUMANOID_ROM } from "../../humanoid-rom/DEFAULT_HUMANOID_ROM";
import { prepareAxisAngle } from "../../rotation/quaternion/prepareAxisAngle";
import { rotateVector } from "../../rotation/quaternion/rotateVector";
import { humanoidSwingTwistRange } from "./humanoidSwingTwistRange";
import { prepareSwingTwistRange } from "./prepareSwingTwistRange";
import { swingTwistRangeOf } from "./swingTwistRangeOf";

describe("prepareSwingTwistRange", (): void => {
  const constraint: IAutoMovieJointConstraint = DEFAULT_HUMANOID_ROM.leftUpperArm!;
  const frame: IAutoMovieJointRotationFrame = swingTwistRangeOf("leftUpperArm")!;
  const canonical: IAutoMoviePreparedJointRotationFrame = humanoidSwingTwistRange("leftUpperArm", constraint)!;

  test("returns the canonical humanoid range for its own frame and constraint", (): void => {
    assert.equal(prepareSwingTwistRange("leftUpperArm", frame, constraint), canonical);
  });

  test("keeps the calibrated envelope for an independently reconstructed clinical basis", (): void => {
    const copied: IAutoMoviePreparedJointRotationFrame = prepareSwingTwistRange("leftUpperArm", {
      axes: structuredClone(frame.axes),
      frame: frame.frame,
    }, constraint);
    assert.notEqual(copied.axes, frame.axes);
    assert.deepEqual(copied.region.table, canonical.region.table);
  });

  test("admits an equivalent shoulder constraint and preserves an authored rotated range", (): void => {
    const copied: IAutoMovieJointConstraint = structuredClone(constraint);
    const retained: IAutoMoviePreparedJointRotationFrame = prepareSwingTwistRange("leftUpperArm", {
      axes: structuredClone(frame.axes),
      frame: frame.frame,
    }, copied);
    assert.equal(retained.region.constraint, copied);
    assert.deepEqual(retained.region.table, canonical.region.table);

    const quarter: IAutoMovieQuaternion = prepareAxisAngle({ x: 0, y: 1, z: 0 })(90);
    const axes: IAutoMovieJointAxes = {
      ...frame.axes,
      flexion: rotateVector(quarter, frame.axes.flexion),
      abduction: rotateVector(quarter, frame.axes.abduction),
      twist: rotateVector(quarter, frame.axes.twist),
    };
    const wider: IAutoMovieJointConstraint = {
      flexion: { min: -180, max: 180 },
      abduction: { min: -180, max: 180 },
      twist: { min: -180, max: 180 },
      swingDeg: 180,
      swingTwist: { twist: { min: -180, max: 180 }, reach: 160 },
    };
    const rig: IAutoMoviePreparedJointRotationFrame = prepareSwingTwistRange("leftUpperArm", { axes, frame: frame.frame }, wider);
    assert.equal(rig.region.constraint, wider);
    assert.equal(rig.region.greatest, 160);
  });

  test("reads the measured direction envelope on both calibrated shoulders", (): void => {
    const right: IAutoMoviePreparedJointRotationFrame = humanoidSwingTwistRange("rightUpperArm", DEFAULT_HUMANOID_ROM.rightUpperArm!)!;
    // Direct spherical-coordinate sums of Chen's equations 3.6.1 and 3.6.2
    // with the published sample mean and variance rows of Table 3.3.
    const expected: [number, number][] = [
      [0, 97.4566214], [45, 119.4608024], [90, 132.4305805],
      [135, 122.4147828], [180, 93.3903888], [225, 96.5941329],
      [270, 60.4497934], [315, 63.1054315],
    ];
    for (const [ray, radius] of expected)
      assert.ok(Math.abs(canonical.region.table[ray]! - radius) < 1e-5, `ray ${ray}`);
    assert.ok(canonical.region.greatest > 130 && canonical.region.greatest < 180);
    for (const [ray, radius] of canonical.region.table.entries())
      assert.ok(Math.abs(radius - right.region.table[(ray + 180) % 360]!) < 1e-5, `mirrored ray ${ray}`);
    assert.ok(canonical.region.table[180]! > 90 && right.region.table[0]! > 90, "hanging arms");
    assert.ok(canonical.region.table[90]! > 90 && right.region.table[270]! > 90, "forward arms");
  });

  test("prepares a separate region for a tighter reach on the same basis", (): void => {
    const narrowed: IAutoMovieJointConstraint = { ...constraint, swingTwist: { ...constraint.swingTwist!, reach: 60 } };
    const rig: IAutoMoviePreparedJointRotationFrame = prepareSwingTwistRange("leftUpperArm", frame, narrowed);
    assert.equal(rig.swing, canonical.swing);
    assert.equal(rig.region.constraint, narrowed);
    assert.ok(Math.max(...rig.region.table) <= 60);
    assert.ok(canonical.region.greatest > 60);
  });
});
