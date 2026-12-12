import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieHumanPostureRotation,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFlight,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { HUMAN_MOTION_AUDIT_LIMITS } from "../human-motion-verdict/HUMAN_MOTION_AUDIT_LIMITS";
import type { IJumpAirborneTurningTurning } from "./IJumpAirborneTurningTurning";
import type { IJumpLandingLanding } from "./IJumpLandingLanding";
import { prepareJumpAirborneTurning } from "./prepareJumpAirborneTurning";
import { prepareJumpLanding } from "./prepareJumpLanding";
import { prepareJumpTouchdownRotation } from "./prepareJumpTouchdownRotation";

function aboutX(radians: number): IAutoMovieQuaternion {
  return { x: Math.sin(radians / 2), y: 0, z: 0, w: Math.cos(radians / 2) };
}

interface ITouchdownFixture {
  body: IAutoMovieMotionHumanBody;
  centre: IAutoMovieVector3;
  touchdown: IAutoMovieMotionHumanFlight.ITouchdown;
}

async function prepared(headingChange: number): Promise<ITouchdownFixture> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const landed: IJumpLandingLanding =
    prepareJumpLanding(body, { x: 0, y: 0, z: 2 }, 0, 0, 0.05, false)(0.1);
  const centre: IAutoMovieVector3 = { ...landed.touched, y: landed.touched.y + 0.1 };
  return { body, centre, touchdown: prepareJumpTouchdownRotation(body, landed, centre, headingChange, "tia", 3.2) };
}

test("bounds the turn so the farthest landing point moves no more than the jump limit", async (): Promise<void> => {
  const { centre, touchdown }: ITouchdownFixture = await prepared(0);
  const limit: number = HUMAN_MOTION_AUDIT_LIMITS.jump;
  assert.equal(touchdown.turnedLanding, false);
  // tolerance = 2·asin(limit / 4r) / √3; the radius reaches at least the touchdown root.
  const radius: number = limit / (4 * Math.sin((touchdown.angularTolerance * Math.sqrt(3)) / 2));
  assert.ok(radius >= 0.1 - 1e-12);
  // A turn about the centre moves a point at the radius by 2r·sin(θ/2).
  const edge: number = 2 * Math.asin(limit / (2 * radius));
  const inside: IAutoMovieHumanPostureRotation = { about: centre, turn: aboutX(edge * 0.99) };
  assert.equal(requireMotionValue(touchdown.check(inside)), inside);
  const outside: IAutoMovieResult<IAutoMovieHumanPostureRotation, IAutoMovieMotionError, null> =
    touchdown.check({ about: centre, turn: aboutX(edge * 1.01) });
  const finding: IAutoMovieMotionError = readMotionFinding(outside);
  assert.equal(outside.value, null);
  assert.equal(finding.kind, "reach");
  assert.equal(finding.axis, "turns");
  assert.ok(typeof finding.value === "number" && finding.value > limit);
});

test("admits a moved pivot without a turn and refuses a pivot that drifts under one", async (): Promise<void> => {
  const { centre, touchdown }: ITouchdownFixture = await prepared(0);
  const limit: number = HUMAN_MOTION_AUDIT_LIMITS.jump;
  const radius: number = limit / (4 * Math.sin((touchdown.angularTolerance * Math.sqrt(3)) / 2));
  // Half the admitted turn about the centre moves the farthest point about half the limit.
  const half: IAutoMovieQuaternion = aboutX(Math.asin(limit / (2 * radius)));
  assert.equal(touchdown.check({ about: centre, turn: half }).success, true);
  // Off the turn's axis, a pivot three radii away swings the centre by three times that.
  const moved: IAutoMovieVector3 = { x: centre.x, y: centre.y, z: centre.z + 3 * radius };
  assert.equal(
    touchdown.check({ about: moved, turn: { x: 0, y: 0, z: 0, w: 1 } }).success,
    true,
  );
  assert.equal(readMotionFinding(touchdown.check({ about: moved, turn: half })).axis, "turns");
});

test("reports a turned landing and expects the heading's turn", async (): Promise<void> => {
  const { body, centre, touchdown }: ITouchdownFixture = await prepared(90);
  assert.equal(touchdown.turnedLanding, true);
  // No turn at all is a quarter turn short of the expected heading.
  const upright: IAutoMovieHumanPostureRotation = {
    about: centre,
    turn: { x: 0, y: 0, z: 0, w: 1 },
  };
  const finding: IAutoMovieMotionError = readMotionFinding(touchdown.check(upright));
  assert.equal(finding.performer, "tia");
  assert.equal(finding.act, "jump");
  assert.equal(finding.axis, "turns");
  assert.equal(finding.location?.filmTime, 3.2);
  const turning: IJumpAirborneTurningTurning =
    prepareJumpAirborneTurning(body, { twist: 0.25 }, 0.5, 1.2, 2, 1.6, touchdown);
  const rejected: ReturnType<IJumpAirborneTurningTurning["turned"]> =
    turning.turned((): IAutoMovieHumanPostureRotation => upright);
  assert.equal(rejected.value, null);
  assert.deepEqual(readMotionFinding(rejected), finding);
  const aligned: ReturnType<IJumpAirborneTurningTurning["turned"]> = turning.turned(
    (): IAutoMovieHumanPostureRotation => ({
      about: centre,
      turn: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
    }),
  );
  assert.ok(aligned.success);
});

test("checks the returned rotation when the feet keep the original heading", async (): Promise<void> => {
  const { body, centre, touchdown }: ITouchdownFixture = await prepared(0);
  const turning: IJumpAirborneTurningTurning = prepareJumpAirborneTurning(
    body,
    { somersault: 1 },
    0.5,
    1.2,
    2,
    1.6,
    touchdown,
  );
  const asked: number[] = [];
  const result: ReturnType<IJumpAirborneTurningTurning["turned"]> =
    turning.turned((t: number): IAutoMovieHumanPostureRotation => {
      asked.push(t);
      return { about: centre, turn: aboutX(Math.PI) };
    });
  assert.deepEqual(asked, [1.2]);
  assert.equal(result.value, null);
  assert.equal(readMotionFinding(result).path, "turns");
});
