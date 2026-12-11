import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanBendForearmLevel } from "./prepareHumanBendForearmLevel";
import { prepareHumanBendLevel } from "./prepareHumanBendLevel";
import { prepareHumanBendSolve } from "./prepareHumanBendSolve";
import { prepareHumanBendSolveAt } from "./prepareHumanBendSolveAt";
import { prepareHumanBendSolveKeys } from "./prepareHumanBendSolveKeys";

const preparePreset: typeof AutoMovieMotionHumanBend.prepareArm = AutoMovieMotionHumanBend.prepareArm;

test("places a live elbow on its wrist circle under translation and reflection", async (): Promise<void> => {
  const fixture = await bendFixture();
  const { body, posture, point } = fixture;
  const solve = prepareHumanBendSolve({ body, side: "left" }, preparePreset);
  const elbow: IAutoMovieVector3 = accepted(solve({ posture, point }));
  assertOnWristCircle(fixture, point, elbow);

  const shift: IAutoMovieVector3 = { x: 0.4, y: -0.2, z: 0.56 };
  const translated: IAutoMovieVector3 = accepted(solve({
    posture: { ...posture, root: shift },
    point: AutoMovieEngineVector3.add(point, shift),
  }));
  assert.ok(vclose(translated, AutoMovieEngineVector3.add(elbow, shift), 1e-6));

  const right = prepareHumanBendSolveAt({ body, side: "right" }, preparePreset)(
    { posture },
  );
  assert.ok(vclose(accepted(right({ point: mirror(point) })), mirror(elbow), 1e-4));
});

test("moves elbow height toward the correct level objective while keeping both segment lengths", async (): Promise<void> => {
  const fixture = await bendFixture();
  const { body, posture, shoulder, point } = fixture;
  const fixed = { body, side: "left" } as const;
  const goal = { posture, point };
  const neutral: IAutoMovieVector3 =
    accepted(prepareHumanBendSolve(fixed, preparePreset)(goal));
  const upper: IAutoMovieVector3 =
    accepted(prepareHumanBendLevel(fixed, preparePreset)(goal));
  const forearm: IAutoMovieVector3 =
    accepted(prepareHumanBendForearmLevel(fixed, preparePreset)(goal));

  assertOnWristCircle(fixture, point, upper);
  assertOnWristCircle(fixture, point, forearm);
  assert.ok(Math.abs(upper.y - shoulder.y) <= Math.abs(neutral.y - shoulder.y) + 0.001);
  assert.ok(Math.abs(forearm.y - point.y) <= Math.abs(neutral.y - point.y) + 0.001);
});

test("refuses geometric reach beyond elbow flexion at sampling or eager key preparation", async (): Promise<void> => {
  const fixture = await bendFixture();
  const { body, posture, shoulder, upper, forearm } = fixture;
  const flexion = AutoMovieEngineKinematics.getConstraint(
    "leftLowerArm",
    body.bones[AutoMovieEngineBoneIndex.leftLowerArm]!.constraint,
  )!.flexion!.max + 1;
  // The law of cosines gives a wrist inside the limb span but past its ROM.
  const distance: number = Math.sqrt(
    upper ** 2 +
      forearm ** 2 +
      2 * upper * forearm * Math.cos((flexion * Math.PI) / 180),
  );
  assert.ok(distance > Math.abs(upper - forearm) && distance < upper + forearm);
  const point: IAutoMovieVector3 = { ...shoulder, z: shoulder.z + distance };
  const fixed = { body, side: "left" } as const;
  const sample = prepareHumanBendSolveAt(fixed, preparePreset)({ posture });
  const failed: ReturnType<typeof sample> = sample({ point });
  assert.ok(!failed.success);
  assert.equal(failed.value, null);
  assert.equal(failed.errors[0]!.axis, "elbow");
  assert.equal(failed.errors[0]!.kind, "reach");
  const mixed: ReturnType<typeof prepareHumanBendSolveKeys> =
    prepareHumanBendSolveKeys(fixed, [
      { time: 0.25, posture, point },
      { time: 0.5, posture, point: fixture.point },
    ], preparePreset);
  assert.ok(!mixed.success);
  assert.equal(mixed.errors[0]!.axis, "elbow");
  assert.equal(mixed.errors[0]!.kind, "reach");
  assert.equal(mixed.errors[0]!.path, "keys[0].elbow");
  assert.ok(mixed.value !== null);
  assert.equal(mixed.value(0.25), undefined);
  assertOnWristCircle(fixture, fixture.point, mixed.value(0.5)!);
  const declined: ReturnType<typeof prepareHumanBendSolveKeys> =
    prepareHumanBendSolveKeys(fixed, [{ time: 0.25, posture, point }], preparePreset);
  assert.ok(!declined.success);
  assert.equal(declined.value, null);
  assert.equal(declined.errors[0]!.axis, "elbow");
  assert.equal(declined.errors[0]!.kind, "reach");

  const fallback = { ...fixed, fallback: "tucked" } as const;
  const expected: IAutoMovieVector3 = preparePreset(body, "left", "tucked")(posture);
  const read = prepareHumanBendSolveAt(fallback, preparePreset)({ posture });
  const keyed: (t: number) => IAutoMovieVector3 | undefined = accepted(prepareHumanBendSolveKeys(fallback, [{ time: 0.25, posture, point }], preparePreset));
  assert.ok(vclose(accepted(read({ point })), expected, 1e-9));
  assert.ok(vclose(keyed(0.25)!, expected, 1e-9));
});

test("fits translated and mirrored key postures eagerly and replays only exact seconds", async (): Promise<void> => {
  const { body, posture, point } = await bendFixture();
  const shift: IAutoMovieVector3 = { x: 0.4, y: -0.2, z: 0.56 };
  let wristReads = 0;
  const read: (t: number) => IAutoMovieVector3 | undefined = accepted(prepareHumanBendSolveKeys(
    { body, side: "left" },
    [
      {
        time: 0.25,
        posture,
        get point(): IAutoMovieVector3 {
          ++wristReads;
          return point;
        },
      },
      {
        time: 0.75,
        posture: { ...posture, root: shift },
        get point(): IAutoMovieVector3 {
          ++wristReads;
          return AutoMovieEngineVector3.add(point, shift));
        },
      },
    ],
    preparePreset,
  );
  const mirrorRead: (t: number) => IAutoMovieVector3 | undefined = accepted(prepareHumanBendSolveKeys(
    { body, side: "right" },
    [{ time: 0.25, posture, point: mirror(point) }],
    preparePreset,
  ));
  assert.equal(wristReads, 2);
  const reference: IAutoMovieVector3 = read(0.25)!;
  assert.ok(vclose(mirrorRead(0.25)!, mirror(reference), 1e-4));
  for (const time of [0.75, 0.25, 0.25, 0.75, 0.25]) {
    const expected: IAutoMovieVector3 = time === 0.25
      ? reference
      : AutoMovieEngineVector3.add(reference, shift);
    assert.ok(vclose(read(time)!, expected, 1e-6));
  }
  assert.equal(read(0.5), undefined);
  assert.equal(wristReads, 2);
});

test("shares placed clearance for several wrist circles and returns owned fallback hints", async (): Promise<void> => {
  const fixture = await bendFixture();
  const { body, posture, point, shoulder, upper, forearm } = fixture;
  const second: IAutoMovieVector3 = { ...point, z: point.z + 0.001 };
  const beyond: IAutoMovieVector3 = {
    ...shoulder,
    x: shoulder.x + upper + forearm + 0.001,
  };
  let placements = 0;
  let profileReads = 0;
  const counted: IAutoMovieMotionHumanBody = {
    ...body,
    get tangle(): IAutoMovieMotionHumanBody["tangle"] {
      ++profileReads;
      return body.tangle;
    },
    poseResolution: {
      ...body.poseResolution,
      resolveMap(pose: IAutoMoviePose): IAutoMovieResolvedBones {
        ++placements;
        return body.poseResolution.resolveMap(pose);
      },
    },
  };
  const read = prepareHumanBendSolveAt(
    { body: counted, side: "left", fallback: "hang" },
    preparePreset,
  )({ posture });
  const preparedProfiles: number = profileReads;
  assert.equal(placements, 1);
  assert.ok(preparedProfiles > 0);

  const firstElbow: IAutoMovieVector3 = accepted(read({ point }));
  const secondElbow: IAutoMovieVector3 = accepted(read({ point: second }));
  assertOnWristCircle(fixture, point, firstElbow);
  assertOnWristCircle(fixture, second, secondElbow);
  const fallback: IAutoMovieVector3 = accepted(read({ point: beyond }));
  assert.ok(vclose(fallback, preparePreset(body, "left", "hang")(posture), 1e-9));

  const elbowCopy: IAutoMovieVector3 = { ...firstElbow };
  const fallbackCopy: IAutoMovieVector3 = { ...fallback };
  firstElbow.x += 1;
  fallback.x += 1;
  assert.ok(vclose(accepted(read({ point })), elbowCopy, 1e-9));
  assert.ok(vclose(accepted(read({ point: beyond })), fallbackCopy, 1e-9));
  assert.equal(placements, 1);
  assert.equal(profileReads, preparedProfiles);
});

/** Independent world-space arm geometry from the stored rest joints. */
interface IBendFixture {
  body: IAutoMovieMotionHumanBody;
  posture: IAutoMovieMotionHumanPosture;
  shoulder: IAutoMovieVector3;
  point: IAutoMovieVector3;
  upper: number;
  forearm: number;
}

/** Build the upright body and a wrist below and forward of the left shoulder. */
async function bendFixture(): Promise<IBendFixture> {
  const body = await humanFixtureBody("m-average");
  const shoulder: IAutoMovieVector3 =
    body.rest[AutoMovieEngineBoneIndex.leftUpperArm]!;
  const elbow: IAutoMovieVector3 =
    body.rest[AutoMovieEngineBoneIndex.leftLowerArm]!;
  const wrist: IAutoMovieVector3 = body.rest[AutoMovieEngineBoneIndex.leftHand]!;
  return {
    body,
    posture: {
      root: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {},
      limbs: {},
    },
    shoulder,
    point: { x: shoulder.x + 0.2, y: shoulder.y - 0.3, z: shoulder.z + 0.25 },
    upper: AutoMovieEngineVector3.distance(shoulder, elbow),
    forearm: AutoMovieEngineVector3.distance(elbow, wrist),
  };
}

/** Compare a chosen elbow with the two lengths measured from the rest rig. */
function assertOnWristCircle(
  fixture: IBendFixture,
  wrist: IAutoMovieVector3,
  elbow: IAutoMovieVector3,
): void {
  assert.ok(nclose(AutoMovieEngineVector3.distance(fixture.shoulder, elbow), fixture.upper, 1e-6));
  assert.ok(nclose(AutoMovieEngineVector3.distance(elbow, wrist), fixture.forearm, 1e-6));
}

/** Require a complete bend solution before checking its geometry. */
function accepted<T, Fallback>(result: IAutoMovieResult<T, IAutoMovieMotionError, Fallback>): T {
  assert.ok(result.success);
  return result.value;
}

/** Reflect a world point across the performer's median plane. */
function mirror(point: IAutoMovieVector3): IAutoMovieVector3 {
  return { ...point, x: -point.x };
}
