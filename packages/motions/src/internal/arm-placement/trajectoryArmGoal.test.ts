import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { syntheticHumanPlan } from "../test/motions/synthetic/syntheticHumanPlan";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { trajectoryArmGoal } from "./trajectoryArmGoal";

// Legacy test_motions_compose_arm_certificate 1-2: a fixed-clock arm route
// stops at its laid certificate.
describe("trajectoryArmGoal", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const standing: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: body.measure.hipHeight, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: { rightUpperArm: [0, 30, 0], rightLowerArm: [30, 0, 0] },
    limbs: {},
  };
  const resolve = prepareResolveHumanPosture(body);
  const bones = preparePoseBones(body, ["rightLowerArm", "rightHand"]);
  const pose: IAutoMoviePose = resolve(standing).pose;
  const wrist: IAutoMovieVector3 = bones(pose)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
  const elbow: IAutoMovieVector3 = bones(pose)[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition;
  const join: number = 0.25;
  const end: number = 0.5;
  function handAt(posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
    return bones(resolve(posture).pose)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
  }
  function trace(turn: number, findings: IAutoMovieMotionError[]): IAutoMovieMotionHumanActionPlan {
    return trajectoryArmGoal({
      context: { body, entry: { pose }, notice: (error) => findings.push(error) },
      side: "right",
      plan: {
        ...syntheticHumanPlan({ duration: end, posture: standing }),
        posture: (t: number): IAutoMovieMotionHumanPosture => {
          const flexion: number = (turn * Math.max(0, t - join)) / (end - join);
          const point: IAutoMovieVector3 =
            flexion === 0
              ? wrist
              : handAt({
                  ...standing,
                  joints: { ...standing.joints, rightLowerArm: [30 + flexion, 0, 0] },
                });
          return { ...standing, limbs: { rightArm: { point, bend: elbow } } };
        },
      },
      span: { start: 0, ready: 0, relax: join, end: join },
      transports: [{ start: join, ready: join, relax: end, end }],
      certificateOnly: true,
      pace: (): number => 0.02,
    });
  }

  test("holds a fixed wrist site across the join of two certified spans, in any read order", () => {
    const findings: IAutoMovieMotionError[] = [];
    const held: IAutoMovieMotionHumanActionPlan = trace(0, findings);
    const prepared: IAutoMovieMotionHumanActionPlan = requireMotionValue(readPreparedHumanPlan(held));
    assert.deepEqual(findings, []);
    for (const t of [0.4, 0, join, 0.125]) {
      const at: IAutoMovieVector3 = handAt(prepared.posture(t));
      assert.ok(Math.hypot(at.x - wrist.x, at.y - wrist.y, at.z - wrist.z) <= 1e-3);
    }
  });

  test("refuses the second span's clock where its site outruns the declared pace", () => {
    // Ten degrees of elbow flexion moves the wrist along the forearm's arc in
    // 0.25 s, beyond 20 mm/s.
    const findings: IAutoMovieMotionError[] = [];
    const moving: IAutoMovieMotionHumanActionPlan = trace(10, findings);
    const prepared: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(moving);
    assert.equal(prepared.success, false);
    findings.push(...prepared.errors);
    const refusal: IAutoMovieMotionError | undefined = findings.find(
      (error: IAutoMovieMotionError): boolean => error.severity === "error",
    );
    assert.deepEqual(
      [refusal?.kind, refusal?.axis, refusal?.value, refusal?.feasible],
      ["reach", "duration", end - join, null],
    );
    assert.ok(refusal!.reason.includes("m/s"));
  });
});
