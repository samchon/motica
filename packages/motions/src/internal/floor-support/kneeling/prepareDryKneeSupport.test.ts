import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieSkeletonPoseResolution,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanMaterialContactFloorBones } from "../../material-contact/geometry/prepareHumanMaterialContactFloorBones";
import { prepareDryKneeSupport } from "./prepareDryKneeSupport";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("prepareDryKneeSupport", () => {
  test("locates a missing shin support at its first bearing second", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { offset: 2 });
    const result: ReturnType<typeof prepareDryKneeSupport> = prepareDryKneeSupport(context, {
      end: 2,
      events: [],
      contacts: [{
        kind: "bear",
        part: "leftLowerLeg",
        start: 0.25,
        end: 1,
        support: { kind: "prop", subject: "pad", point: "top" },
      }],
      posture: (): IAutoMovieMotionHumanPosture => context.entry.posture,
    });
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(finding.axis, "prop");
    assert.equal(finding.value, "pad");
    assert.equal(finding.location?.filmTime, 2.5);
  });
  test("projects only each bearing side's knee and ankle to classify its windows", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { observed, demands, reads } = observe(body);
    const standing = (y: number): IAutoMovieMotionHumanPosture => ({
      root: { x: 0, y, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {},
      limbs: {},
    });
    // Lower the upright body until its left shin's lowest anchor meets the
    // floor, so every bearing window holds a displayed support.
    const shin = preparePoseBones(body, ["leftLowerLeg"]);
    const floor = prepareHumanMaterialContactFloorBones(body, ["leftLowerLeg"]);
    const raised = floor(
      shin(prepareResolveHumanPosture(body)(standing(0)).pose),
      0,
    )!.clearance;
    const posture: IAutoMovieMotionHumanPosture = standing(-raised);
    const bear = (start: number, end: number): IAutoMovieMotionHumanContactWindow => ({
      kind: "bear",
      part: "leftLowerLeg",
      start,
      end,
      support: { kind: "ground" },
    } as IAutoMovieMotionHumanContactWindow);
    const plan: IAutoMovieMotionHumanActionPlan = {
      end: 2,
      contacts: [bear(0.1, 0.3), bear(0.6, 0.8)],
      posture: (): IAutoMovieMotionHumanPosture => posture,
    } as unknown as IAutoMovieMotionHumanActionPlan;

    const prepared: IAutoMovieMotionHumanActionPlan = requireMotionValue(prepareDryKneeSupport(
      { body: observed, prop: unreachable, offset: 0 },
      plan,
    ));

    // The classification projects only the knee and ankle of its side, bound
    // once for both windows, and never resolves the complete skeleton.
    const classification: number = demands.filter(
      (names) => names.join() === "leftLowerLeg,leftFoot",
    ).length;
    assert.equal(classification, 1);
    // Windows apart in time never bind the bilateral demand.
    assert.equal(
      demands.filter((names) => names.join() === "leftLowerLeg,rightLowerLeg")
        .length,
      0,
    );
    assert.equal(reads.full, 0);
    assert.equal(prepared.contacts.length, 2);
    for (const window of prepared.contacts) {
      assert.equal(window.kind, "bear");
      assert.ok(window.region === "shinLeft" || window.region === "kneeLeft");
      assert.ok(window.material !== undefined);
    }

    // Sampling the corrected posture prepares nothing further, in any order.
    const prepareCount: number = demands.length;
    for (const t of [1.4, 0.2, 1.4, 0.05, 1.9, 0.2])
      prepared.posture(t, undefined as never, undefined as never);
    assert.equal(demands.length, prepareCount);
    assert.equal(reads.full, 0);
  });

  test("binds both shins once at prepare when windows overlap, and nothing while sampling", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { observed, demands, reads } = observe(body);
    const standing = (y: number): IAutoMovieMotionHumanPosture => ({
      root: { x: 0, y, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {},
      limbs: {},
    });
    const shin = preparePoseBones(body, ["leftLowerLeg"]);
    const floor = prepareHumanMaterialContactFloorBones(body, ["leftLowerLeg"]);
    const raised = floor(
      shin(prepareResolveHumanPosture(body)(standing(0)).pose),
      0,
    )!.clearance;
    const posture: IAutoMovieMotionHumanPosture = standing(-raised);
    const bear = (
      part: "leftLowerLeg" | "rightLowerLeg",
      start: number,
      end: number,
    ): IAutoMovieMotionHumanContactWindow => ({
      kind: "bear",
      part,
      start,
      end,
      support: { kind: "ground" },
    } as IAutoMovieMotionHumanContactWindow);
    const plan: IAutoMovieMotionHumanActionPlan = {
      end: 2,
      contacts: [bear("leftLowerLeg", 0.1, 0.6), bear("rightLowerLeg", 0.4, 0.8)],
      posture: (): IAutoMovieMotionHumanPosture => posture,
    } as unknown as IAutoMovieMotionHumanActionPlan;

    const prepared: IAutoMovieMotionHumanActionPlan = requireMotionValue(prepareDryKneeSupport(
      { body: observed, prop: unreachable, offset: 0 },
      plan,
    ));
    const count = (joined: string): number =>
      demands.filter((names) => names.join() === joined).length;
    assert.equal(count("leftLowerLeg,rightLowerLeg"), 1);
    assert.equal(count("leftLowerLeg,leftFoot"), 1);
    assert.equal(count("rightLowerLeg,rightFoot"), 1);
    assert.equal(reads.full, 0);
    const regions = prepared.contacts.map((window) => window.region);
    assert.ok(regions.some((region) => region === "shinLeft" || region === "kneeLeft"));
    assert.ok(regions.some((region) => region === "shinRight" || region === "kneeRight"));

    const prepareCount: number = demands.length;
    for (const t of [1.0, 0.5, 0.15, 1.0, 1.7, 0.5])
      prepared.posture(t, undefined as never, undefined as never);
    assert.equal(demands.length, prepareCount);
    assert.equal(reads.full, 0);
  });

  test("returns the plan unchanged without a shin bearing window", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { observed, demands } = observe(body);
    const plan: IAutoMovieMotionHumanActionPlan = {
      end: 1,
      contacts: [
        {
          kind: "bear",
          part: "leftFoot",
          start: 0,
          end: 1,
          support: { kind: "ground" },
        },
      ],
      posture: unreachable,
    } as unknown as IAutoMovieMotionHumanActionPlan;
    assert.equal(
      requireMotionValue(prepareDryKneeSupport({ body: observed, prop: unreachable, offset: 0 }, plan)),
      plan,
    );
    assert.deepEqual(demands, []);
  });
});

/** Count the bone demands and complete resolutions a body's rig serves. */
function observe(body: IAutoMovieMotionHumanBody): {
  observed: IAutoMovieMotionHumanBody;
  demands: AutoMovieHumanoidBone[][];
  reads: { full: number };
} {
  const rig: IAutoMovieSkeletonPoseResolution.IRig = body.poseResolution;
  const demands: AutoMovieHumanoidBone[][] = [];
  const reads: { full: number } = { full: 0 };
  return {
    demands,
    reads,
    observed: {
      ...body,
      poseResolution: {
        ...rig,
        resolveMap(pose: IAutoMoviePose): IAutoMovieResolvedBones {
          ++reads.full;
          return rig.resolveMap(pose);
        },
        prepareBones(
          names: readonly AutoMovieHumanoidBone[],
        ): IAutoMovieSkeletonPoseResolution.IBoneDemand {
          demands.push([...names]);
          return rig.prepareBones(names);
        },
      },
    },
  };
}

/** A reader the case must never call. */
function unreachable(): never {
  throw new Error("unexpected read");
}
