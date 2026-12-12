import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { describe, test } from "vitest";
import type {
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieTransform,
} from "@automovie/interface";

import { prepareResolvePose } from "../pose-resolution/prepareResolvePose";
import { prepareSplitSwingTwist } from "../rotation/prepareSplitSwingTwist";
import { angle, identity, prepareSlerp } from "../rotation/quaternion";
import { HELPER_DRIVER_TEST_SKELETON } from "../test/helper-joints/HELPER_DRIVER_TEST_SKELETON";
import { prepareHelperLocals } from "./prepareHelperLocals";

const resolve = prepareResolvePose(HELPER_DRIVER_TEST_SKELETON);
const REST: IAutoMovieResolvedBone[] = resolve({
  skeleton: HELPER_DRIVER_TEST_SKELETON.id,
  root: null,
  joints: [],
});
const locals = prepareHelperLocals(HELPER_DRIVER_TEST_SKELETON.helpers!, REST);
const split = prepareSplitSwingTwist({ x: 0, y: 1, z: 0 });

function posed(flexion: number, abduction: number, twist: number): IAutoMovieResolvedBone[] {
  return resolve({
    skeleton: HELPER_DRIVER_TEST_SKELETON.id,
    root: null,
    joints: [{ bone: "leftUpperArm", flexion, abduction, twist }],
  });
}

function arm(bones: readonly IAutoMovieResolvedBone[]): IAutoMovieQuaternion {
  return bones.find((bone: IAutoMovieResolvedBone): boolean => bone.bone === "leftUpperArm")!.localRotation;
}

describe("prepareHelperLocals with twist-swing helpers", (): void => {
  test("turns a twist helper by its share of the source's twist at any swing", (): void => {
    for (const [flexion, abduction] of [[0, 0], [45, 0], [0, 80], [60, -30], [110, 40]] as const)
      for (const twist of [-70, 25, 90]) {
        const bones: IAutoMovieResolvedBone[] = posed(flexion, abduction, twist);
        const frame: Pick<IAutoMovieTransform, "rotation"> = locals({}, bones)[0]!;
        const expected: IAutoMovieQuaternion = prepareSlerp(identity(), split(arm(bones)).twist)(-0.5);
        assert.ok(nclose(angle(frame.rotation, expected), 0, 1e-9));
        // A swing about one axis leaves the clinical twist whole: the helper unwinds half of it.
        if (flexion === 0 || abduction === 0)
          assert.ok(nclose(angle(frame.rotation, identity()), (Math.abs(twist) * Math.PI) / 360, 1e-9));
      }
  });

  test("turns a corrective root on the source's parent by its share of the swing alone", (): void => {
    // Half of a quarter-turn swing, however the arm twists, and nothing of a twist.
    assert.ok(nclose(angle(locals({}, posed(0, 90, 0))[1]!.rotation, identity()), Math.PI / 4, 1e-9));
    assert.ok(nclose(angle(locals({}, posed(0, 90, 60))[1]!.rotation, identity()), Math.PI / 4, 1e-9));
    assert.ok(nclose(angle(locals({}, posed(0, 0, 60))[1]!.rotation, identity()), 0, 1e-9));
  });

  test("replaces a twist-swing helper's clinical angles and rests without posed bones", (): void => {
    const pose = { helpers: [{ bone: "leftUpperArmTwist" as const, flexion: 30, abduction: null, twist: null }] };
    assert.ok(nclose(angle(locals(pose)[0]!.rotation, identity()), 0, 1e-12));
    assert.ok(nclose(angle(locals(pose, posed(0, 0, 40))[0]!.rotation, identity()), (20 * Math.PI) / 180, 1e-9));
  });

  test("carries the pose's scale and rests a helper the pose does not list at one", (): void => {
    const frames = locals({ helpers: [{ bone: "leftLowerArmTwist", flexion: null, abduction: null, twist: null, scale: { x: 1.3, y: 1, z: 0.9 } }] });
    assert.deepEqual(frames[2]!.scale, { x: 1.3, y: 1, z: 0.9 });
    assert.deepEqual(locals({})[2]!.scale, { x: 1, y: 1, z: 1 });
  });

  test("needs the rest bones for a twist-swing helper", (): void => {
    assert.throws(() => prepareHelperLocals(HELPER_DRIVER_TEST_SKELETON.helpers!), /need the skeleton's rest bones/);
  });
});
