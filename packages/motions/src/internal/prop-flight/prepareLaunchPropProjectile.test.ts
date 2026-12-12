import type {
  IAutoMovieMotionPropLaunch,
  IAutoMovieProjectile,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { prepareLaunchPropProjectile } from "./prepareLaunchPropProjectile";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareLaunchPropProjectile", () => {
  test("flies an unaimed ball by its rotated sphere centre at the published velocity", () => {
    const fly: ReturnType<typeof readRelease> = readRelease(RELEASE, undefined);
    const projectile: IAutoMovieProjectile = fly(ORIGIN, QUARTER_YAW);
    assert.deepStrictEqual(projectile.velocity, RELEASE.velocity);
    assert.ok(Math.abs(projectile.origin.x - (ORIGIN.x - 0.05)) < 1e-12);
    assert.equal(projectile.origin.y, ORIGIN.y);
    assert.ok(Math.abs(projectile.origin.z - ORIGIN.z) < 1e-12);
    assert.deepStrictEqual(projectile.attitude, { kind: "fixed", rotation: QUARTER_YAW });
    assert.equal(projectile.drag, undefined);
  });

  test("aims a timed release through its point from the displayed centre", () => {
    const point: IAutoMovieVector3 = { x: 0.25, y: 1.3, z: 0 };
    const fly: ReturnType<typeof readRelease> = readRelease(
      { ...RELEASE, sphere: undefined, aim: { point, duration: 0.8 } },
      undefined,
    );
    const { origin, velocity, gravity }: IAutoMovieProjectile = fly(ORIGIN, IDENTITY);
    const at = (axis: "x" | "y" | "z"): number =>
      origin[axis] + velocity[axis] * 0.8 + 0.5 * gravity[axis] * 0.8 ** 2;
    for (const axis of ["x", "y", "z"] as const)
      assert.ok(Math.abs(at(axis) - point[axis]) < 1e-12, axis);
  });

  test("refuses a zero-duration aim while preparing, reading the aim once", () => {
    let reads: number = 0;
    const launch: IAutoMovieMotionPropLaunch = {
      ...RELEASE,
      get aim(): IAutoMovieMotionPropLaunch["aim"] {
        ++reads;
        return { point: ORIGIN, duration: 0 };
      },
    };
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(prepareLaunchPropProjectile(launch, undefined));
    assert.deepEqual([finding.kind, finding.axis], ["parameter", "aim"]);
    assert.equal(reads, 1);
  });

  test("keeps a velocity attitude and gives a spin the displayed turn", () => {
    const along: IAutoMovieProjectile = readRelease(
      { ...PLAIN, attitude: { kind: "velocity" } },
      undefined,
    )(ORIGIN, QUARTER_YAW);
    assert.deepStrictEqual(along.attitude, { kind: "velocity" });
    const spun: IAutoMovieProjectile = readRelease(
      { ...PLAIN, attitude: { kind: "spin", axis: { x: 0, y: 1, z: 0 }, rate: 3 } },
      undefined,
    )(ORIGIN, QUARTER_YAW);
    assert.deepStrictEqual(spun.attitude, {
      kind: "spin",
      axis: { x: 0, y: 1, z: 0 },
      rate: 3,
      rotation: QUARTER_YAW,
    });
  });

  test("carries a dragged prop's drag and its solved flight", () => {
    const projectile: IAutoMovieProjectile = readRelease(
      PLAIN,
      DRAG,
    )(ORIGIN, IDENTITY);
    assert.equal(projectile.drag, DRAG);
    assert.notEqual(projectile.flight, undefined);
  });

  test("refuses a sphere of no radius, negative friction or a turning attitude, and admits zero friction", () => {
    for (const launch of [
      { ...PLAIN, sphere: { radius: 0, centre: ORIGIN } },
      { ...PLAIN, sphere: { radius: 0.1, centre: ORIGIN, tangentialFriction: -1 } },
      {
        ...PLAIN,
        sphere: { radius: 0.1, centre: ORIGIN },
        attitude: { kind: "velocity" as const },
      },
    ])
      assert.equal(readMotionFinding(prepareLaunchPropProjectile(launch, undefined)).axis, "sphere");
    assert.ok(
      prepareLaunchPropProjectile(
        { ...PLAIN, sphere: { radius: 0.1, centre: ORIGIN, tangentialFriction: 0 } },
        undefined,
      ).success,
    );
  });

  test("refuses an aim on a dragged prop", () => {
    assert.equal(
      readMotionFinding(prepareLaunchPropProjectile(
          { ...PLAIN, aim: { point: ORIGIN, duration: 1 } },
          DRAG,
        )).axis,
      "aim",
    );
  });
});

function readRelease(
  launch: IAutoMovieMotionPropLaunch,
  drag: IAutoMovieProjectile.IDrag | undefined,
): (origin: IAutoMovieVector3, rotation: IAutoMovieQuaternion) => IAutoMovieProjectile {
  const place: NonNullable<ReturnType<typeof prepareLaunchPropProjectile>["value"]> =
    requireMotionValue(prepareLaunchPropProjectile(launch, drag));
  return (origin: IAutoMovieVector3, rotation: IAutoMovieQuaternion): IAutoMovieProjectile => requireMotionValue(place(origin, rotation));
}

const PLAIN: IAutoMovieMotionPropLaunch = {
  prop: "ball",
  time: 1,
  point: { x: 0, y: 1, z: 0 },
  velocity: { x: 1, y: 2, z: 3 },
};
const DRAG: IAutoMovieProjectile.IDrag = {
  coefficient: 0.47,
  area: 0.0038,
  mass: 0.057,
};

const ORIGIN: IAutoMovieVector3 = { x: 0.25, y: 1.3, z: 8 };
const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const QUARTER_YAW: IAutoMovieQuaternion = {
  x: 0,
  y: Math.SQRT1_2,
  z: 0,
  w: Math.SQRT1_2,
};
const RELEASE: IAutoMovieMotionPropLaunch = {
  prop: "ball",
  time: 0,
  point: ORIGIN,
  velocity: { x: 0, y: 3.92266, z: -10 },
  sphere: { radius: 0.12, centre: { x: 0, y: 0, z: -0.05 } },
};
