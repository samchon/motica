import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { motionHumanBody } from "../../test/human/motionHumanBody";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { prepareStandPosture } from "../../locomotion/prepareStandPosture";
import { prepareHumanArmCarriage } from "./prepareHumanArmCarriage";
import { prepareHumanArmSwingClearance } from "./prepareHumanArmSwingClearance";

interface ICountedBody {
  readonly body: IAutoMovieMotionHumanBody;
  readonly counts: {
    resolveMap: number;
    preparePose: number;
  };
}

function createCountedBody(source: IAutoMovieMotionHumanBody): ICountedBody {
  const counts: { resolveMap: number; preparePose: number } = {
    resolveMap: 0,
    preparePose: 0,
  };
  const rig: IAutoMovieMotionHumanBody["poseResolution"] =
    source.poseResolution;
  const poseResolution: IAutoMovieMotionHumanBody["poseResolution"] =
    Object.create(rig);
  poseResolution.resolveMap = (
    pose: IAutoMoviePose,
  ): IAutoMovieResolvedBones => {
    ++counts.resolveMap;
    return rig.resolveMap(pose);
  };
  poseResolution.preparePose = (
    pose: IAutoMoviePose,
    requested,
  ) => {
    ++counts.preparePose;
    return rig.preparePose(pose, requested);
  };
  return { body: { ...source, poseResolution }, counts };
}

describe("prepareHumanArmSwingClearance", () => {
  test("shares the standing pose across caps only inside one arm preparation", (): void => {
    const base: IAutoMovieMotionHumanBody = motionHumanBody("m-average");
    const { body, counts }: ICountedBody = createCountedBody(base);

    const bind: ReturnType<typeof prepareHumanArmSwingClearance> = prepareHumanArmSwingClearance(body);
    assert.equal(counts.resolveMap, 0);
    const prepared: ReturnType<typeof bind> = bind(["left", "right"]);
    prepared();
    const firstResolveMaps: number = counts.resolveMap;
    assert.ok(firstResolveMaps > 0);

    prepared(30, ["right", "left"]);
    assert.equal(counts.resolveMap, firstResolveMaps);
    prepareHumanArmSwingClearance(body)(["left", "right"]);
    assert.equal(counts.resolveMap, 2 * firstResolveMaps);
    const replacement: ICountedBody = createCountedBody(base);
    prepareHumanArmSwingClearance(replacement.body)(["left", "right"]);
    assert.equal(replacement.counts.resolveMap, firstResolveMaps);
    assert.equal(counts.resolveMap, 2 * firstResolveMaps);
  });

  test("skips preparePose and reuses posed bones on clear postures while preserving -0 and tangled clearance", () => {
    const base: IAutoMovieMotionHumanBody = motionHumanBody("m-average");
    const { body, counts }: ICountedBody = createCountedBody(base);
    const bind: ReturnType<typeof prepareHumanArmSwingClearance> = prepareHumanArmSwingClearance(body);
    const prepared: ReturnType<typeof bind> = bind(["left", "right"]);
    const cleared: ReturnType<typeof prepared> = prepared();
    const stand: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
      { x: 0, y: 0, z: 0 },
      0,
    );

    counts.resolveMap = 0;
    counts.preparePose = 0;
    const clearResult: IAutoMovieMotionHumanPosture = requireMotionValue(cleared.write(stand));
    // Clear standing pose runs zero preparePose calls and reuses bones across both arms.
    assert.equal(counts.preparePose, 0);
    assert.equal(counts.resolveMap, 1);
    assert.deepEqual(clearResult.joints.leftUpperArm, stand.joints.leftUpperArm);
    assert.deepEqual(clearResult.joints.rightUpperArm, stand.joints.rightUpperArm);

    // Negative zero abduction takes the guarded fallback and matches positive zero.
    const posZeroPosture: IAutoMovieMotionHumanPosture = {
      ...stand,
      joints: {
        ...stand.joints,
        leftUpperArm: [0, 0, 0],
      },
    };
    const negZeroPosture: IAutoMovieMotionHumanPosture = {
      ...stand,
      joints: {
        ...stand.joints,
        leftUpperArm: [0, -0, 0],
      },
    };
    const posZeroResult: IAutoMovieMotionHumanPosture =
      requireMotionValue(cleared.write(posZeroPosture));
    const negZeroResult: IAutoMovieMotionHumanPosture =
      requireMotionValue(cleared.write(negZeroPosture));
    assert.ok(
      Object.is(
        negZeroResult.joints.leftUpperArm![0],
        posZeroResult.joints.leftUpperArm![0],
      ) &&
        Object.is(
          negZeroResult.joints.leftUpperArm![1],
          posZeroResult.joints.leftUpperArm![1],
        ) &&
        Object.is(
          negZeroResult.joints.leftUpperArm![2],
          posZeroResult.joints.leftUpperArm![2],
        ),
    );

    // A tangled arm adducted into the trunk triggers room search and lifts abduction.
    const tangledPosture: IAutoMovieMotionHumanPosture = {
      ...stand,
      joints: {
        ...stand.joints,
        leftUpperArm: [25, -45, 0],
      },
    };
    counts.preparePose = 0;
    const lifted: IAutoMovieMotionHumanPosture = requireMotionValue(cleared.write(tangledPosture));
    assert.ok(counts.preparePose > 0);
    assert.ok(lifted.joints.leftUpperArm![1] > tangledPosture.joints.leftUpperArm![1]);

    const blocked: ReturnType<typeof cleared.write> = prepared(0, ["left"]).write(
      tangledPosture, undefined, undefined, undefined, undefined, undefined, 1.25,
    );
    assert.equal(blocked.success, false);
    assert.equal(blocked.value, null);
    assert.equal(blocked.errors[0]!.axis, "clearance.armSwing");
    assert.equal(blocked.errors[0]!.kind, "reach");
    assert.match(blocked.errors[0]!.reason, /1\.250 s/);

    const checked: ReturnType<ReturnType<typeof prepareHumanArmCarriage>> = prepareHumanArmCarriage(
      body,
      ["left"],
      undefined,
      {
        value: 0,
        use: {
          key: "clearance.armSwing",
          unit: "degrees",
          value: 0,
          source: { type: "provisional", missing: "the largest permitted swing" },
          overridden: true,
        },
      },
      (t: number): number => 3 + t / 2,
    )([1.25], (): IAutoMovieMotionHumanPosture => tangledPosture);
    assert.equal(checked.success, false);
    assert.equal(checked.value, null);
    assert.equal(checked.errors[0]!.axis, "clearance.armSwing");
    assert.equal(checked.errors[0]!.location?.filmTime, 3.625);

    // prepareHumanArmCarriage finds the exact same added abduction over multiple phases.
    const carriage: Record<AutoMovieHumanSide, number> = requireMotionValue(prepareHumanArmCarriage(body, ["left", "right"])(
      [0, 0.5],
      (t: number): IAutoMovieMotionHumanPosture =>
        t === 0 ? stand : tangledPosture,
    ));
    assert.ok(
      Object.is(
        carriage.left,
        lifted.joints.leftUpperArm![1] - tangledPosture.joints.leftUpperArm![1],
      ),
    );
    assert.ok(Object.is(carriage.right, 0));
  });
});
