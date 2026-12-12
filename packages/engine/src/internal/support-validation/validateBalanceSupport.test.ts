import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieBalanceSupportWindow,
  IAutoMovieConstraintViolation,
  IAutoMovieKeyframe,
  IAutoMovieMotion,
  IAutoMovieSkeleton,
  IAutoMovieTransform,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { makeMotion } from "../test/engine/makeMotion";
import { validateBalanceSupport } from "./validateBalanceSupport";

function restAt(x: number, y: number, z: number): IAutoMovieTransform {
  return {
    translation: { x, y, z },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
}

function rig(id: string, center: AutoMovieHumanoidBone, centerAt: IAutoMovieTransform): IAutoMovieSkeleton {
  return {
    id,
    bones: [
      { bone: "hips", parent: null, rest: restAt(0, 1, 0), constraint: null },
      { bone: center, parent: "hips", rest: centerAt, constraint: null },
      { bone: "leftFoot", parent: "hips", rest: restAt(-0.2, -1, 0), constraint: null },
      { bone: "rightFoot", parent: "hips", rest: restAt(0.2, -1, 0), constraint: null },
      { bone: "leftToes", parent: "leftFoot", rest: restAt(0, 0, 0.4), constraint: null },
      { bone: "rightToes", parent: "rightFoot", rest: restAt(0, 0, 0.4), constraint: null },
    ],
  };
}

/** The spine sits at (x, 1.5, z) over feet at x = -0.2 and 0.2. */
function spineAt(x: number, z: number): IAutoMovieSkeleton {
  return rig(`balance-${x}-${z}`, "spine", restAt(x, 0.5, z));
}

function still(skeleton: IAutoMovieSkeleton): IAutoMovieMotion {
  const key = (time: number): IAutoMovieKeyframe => ({
    time,
    pose: { skeleton: skeleton.id, root: restAt(0, 0, 0), joints: [] },
    expression: null,
    easing: "linear",
    bezier: null,
  });
  return makeMotion([key(0), key(1)], 1);
}

function check(
  skeleton: IAutoMovieSkeleton,
  supports: IAutoMovieBalanceSupportWindow[],
  extra: { sampleRate?: number; path?: string; physicsIntent?: string } = {},
): IAutoMovieConstraintValidation {
  return validateBalanceSupport({ motion: still(skeleton), skeleton, supports, sampleRate: 1, ...extra });
}

function rows(validation: IAutoMovieConstraintValidation): [string, string][] {
  const list: IAutoMovieConstraintViolation[] =
    [...(validation.success ? [] : validation.errors), ...(validation.warnings ?? [])];
  return list.map(({ kind, path }) => [kind, path]);
}

const FEET: AutoMovieHumanoidBone[] = ["leftFoot", "rightFoot"];
const SOLES: AutoMovieHumanoidBone[] = ["leftFoot", "rightFoot", "rightToes", "leftToes"];

describe("validateBalanceSupport", (): void => {
  test("a center past the foot segment warns per sample with its overshoot", (): void => {
    const result = check(spineAt(0.5, 0), [{ centerBone: "spine", supportBones: FEET, start: 0, end: 1, margin: 0.05 }]);
    assert.equal(result.success, true);
    const warnings = result.success ? (result.warnings ?? []) : [];
    assert.deepEqual(
      warnings.map(({ kind, path }) => [kind, path]),
      [
        ["physics", "$input.supports[0].samples[0].centerOfMass.supportDistance"],
        ["physics", "$input.supports[0].samples[1].centerOfMass.supportDistance"],
      ],
    );
    assert.ok(Math.abs((warnings[0]?.overshoot ?? 0) - 0.25) < 1e-9);
  });

  test("a wide margin or a declared physics intent leaves the same lean clean", (): void => {
    assert.deepEqual(check(spineAt(0.5, 0), [{ centerBone: "spine", supportBones: FEET, start: 0, end: 1, margin: 0.3 }]), { success: true, value: null });
    assert.deepEqual(
      check(spineAt(0.5, 0), [{ centerBone: "spine", supportBones: FEET, start: 0, end: 1, margin: 0.05 }], { physicsIntent: "wire-fu" }),
      { success: true, value: null },
    );
  });

  test("a center on one support point, on a segment or inside a sole hull passes", (): void => {
    assert.deepEqual(check(spineAt(-0.2, 0), [{ centerBone: "spine", supportBones: ["leftFoot"], start: 0, end: 1, margin: 0 }]), { success: true, value: null });
    assert.deepEqual(check(spineAt(0, 0), [{ supportBones: FEET, start: 0, end: 1 }]), { success: true, value: null });
    for (const z of [0, 0.2])
      assert.deepEqual(check(spineAt(0, z), [{ centerBone: "spine", supportBones: SOLES, start: 0, end: 1, margin: 0 }]), { success: true, value: null });
    assert.deepEqual(
      check(spineAt(0, 0.2), [{ centerBone: "spine", supportBones: SOLES, start: 0, end: 0.75, margin: 0 }], { sampleRate: 2 }),
      { success: true, value: null },
    );
  });

  test("a center outside the sole hull warns under the caller's path", (): void => {
    assert.deepEqual(
      rows(check(spineAt(0.5, 0.2), [{ centerBone: "spine", supportBones: SOLES, start: 0, end: 1, margin: 0.05 }], { path: "$balance" }))[0],
      ["physics", "$balance.supports[0].samples[0].centerOfMass.supportDistance"],
    );
  });

  test("the mass-weighted default catches a forward trunk the hips alone miss", (): void => {
    const leaning: IAutoMovieSkeleton = rig("leaning", "chest", restAt(0, 0.5, 1));
    assert.deepEqual(
      rows(check(leaning, [{ supportBones: FEET, start: 0, end: 1, margin: 0.05 }]))[0],
      ["physics", "$input.supports[0].samples[0].centerOfMass.supportDistance"],
    );
    assert.deepEqual(check(leaning, [{ centerBone: "hips", supportBones: FEET, start: 0, end: 1, margin: 0.05 }]), { success: true, value: null });
  });

  test("bad bones, windows, margins and rates are refused before sampling", (): void => {
    const upright: IAutoMovieSkeleton = spineAt(0, 0);
    assert.deepEqual(
      rows(
        check(
          upright,
          [
            { centerBone: "rightHand", supportBones: [], start: 1, end: 0, margin: -1 },
            { centerBone: "spine", supportBones: ["leftFoot", "leftFoot", "rightHand"], start: 0, end: 1, margin: 0 },
            { centerBone: "spine", supportBones: ["rightHand"], start: 0, end: 1, margin: 0 },
          ],
          { sampleRate: 0, path: "$plan" },
        ),
      ).sort(),
      [
        ["range", "$plan.sampleRate"],
        ["range", "$plan.supports[0].margin"],
        ["temporal", "$plan.supports[0]"],
        ["type", "$plan.supports[0].centerBone"],
        ["type", "$plan.supports[0].supportBones"],
        ["type", "$plan.supports[1].supportBones"],
        ["type", "$plan.supports[2].supportBones"],
      ],
    );
    for (const [window, row] of [
      [{ centerBone: "rightHand", supportBones: ["leftFoot"], start: 0, end: 1 }, ["type", "$p.supports[0].centerBone"]],
      [{ centerBone: "spine", supportBones: [], start: 0, end: 1 }, ["type", "$p.supports[0].supportBones"]],
      [{ centerBone: "spine", supportBones: ["rightHand"], start: 0, end: 1 }, ["type", "$p.supports[0].supportBones"]],
      [{ centerBone: "spine", supportBones: ["leftFoot"], start: 0, end: 1, margin: -1 }, ["range", "$p.supports[0].margin"]],
    ] as const)
      assert.deepEqual(rows(check(upright, [{ ...window, supportBones: [...window.supportBones] }], { path: "$p" })), [row]);
    for (const sampleRate of [0, Infinity, -Infinity])
      assert.deepEqual(rows(check(upright, [{ supportBones: ["leftFoot"], start: 0, end: 1 }], { sampleRate, path: "$r" })), [["range", "$r.sampleRate"]]);
  });

  test("each reversed or empty window has only its own temporal finding", (): void => {
    assert.deepEqual(
      rows(
        check(
          spineAt(0, 0),
          [
            { supportBones: ["leftFoot"], start: 1, end: 0 },
            { supportBones: ["leftFoot"], start: 1, end: 1 },
          ],
          { sampleRate: 2, path: "$clock" },
        ),
      ),
      [
        ["temporal", "$clock.supports[0]"],
        ["temporal", "$clock.supports[1]"],
      ],
    );
  });
});
