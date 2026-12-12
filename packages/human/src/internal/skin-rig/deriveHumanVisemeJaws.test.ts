import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieQuaternionTuple,
  AutoMovieVector3Tuple,
} from "@automovie/interface";

import type { IHumanRigidMotion } from "../face-units/IHumanRigidMotion";
import { humanSkeletonMathFromAxisAngle } from "../kinematics/skeleton-math/humanSkeletonMathFromAxisAngle";
import { humanSkeletonMathMultiply } from "../kinematics/skeleton-math/humanSkeletonMathMultiply";
import { humanSkeletonMathRotate } from "../kinematics/skeleton-math/humanSkeletonMathRotate";
import type { IHumanJawRig } from "./IHumanJawRig";
import { deriveHumanVisemeJaws } from "./deriveHumanVisemeJaws";

const JAW: Pick<IHumanJawRig, "pivot" | "incisor"> = {
  pivot: [-0.01, 0.02, 0],
  incisor: [0.07, -0.015, 0],
};

/** `x -> R x + t` applied to a point. */
function apply(motion: IHumanRigidMotion, p: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  const r: AutoMovieVector3Tuple = humanSkeletonMathRotate(motion.rotation, p);
  return [
    r[0] + motion.translation[0],
    r[1] + motion.translation[1],
    r[2] + motion.translation[2],
  ];
}

/** A turn about a centre `c` followed by a slide `s`. */
function about(
  q: AutoMovieQuaternionTuple,
  c: AutoMovieVector3Tuple,
  s: AutoMovieVector3Tuple,
): IHumanRigidMotion {
  const turned: AutoMovieVector3Tuple = humanSkeletonMathRotate(q, c);
  return {
    rotation: q,
    translation: [
      c[0] - turned[0] + s[0],
      c[1] - turned[1] + s[1],
      c[2] - turned[2] + s[2],
    ],
  };
}

/** `Rx(twist) Ry(-abduction) Rz(-flexion)`, degrees. */
function compose(flexion: number, abduction: number, twist: number): AutoMovieQuaternionTuple {
  return humanSkeletonMathMultiply(
    humanSkeletonMathMultiply(
      humanSkeletonMathFromAxisAngle([1, 0, 0], twist),
      humanSkeletonMathFromAxisAngle([0, 1, 0], -abduction),
    ),
    humanSkeletonMathFromAxisAngle([0, 0, 1], -flexion),
  );
}

describe("deriveHumanVisemeJaws", (): void => {
  const turn: AutoMovieQuaternionTuple = compose(9, 2, -1.5);
  const targets: Map<string, IHumanRigidMotion> = new Map([
    ["viseme_aa", about(turn, [0.02, 0.05, 0.003], [0.001, -0.002, 0.0005])],
    ["viseme_PP", about([0, 0, 0, 1], [0, 0, 0], [0, 0, 0])],
    ["viseme_O", about(compose(5, 0, 0), JAW.pivot, [0, 0, 0])],
  ]);
  const jaws: IHumanJawRig.IMotion[] = deriveHumanVisemeJaws(
    JAW,
    (name: string): IHumanRigidMotion | null => targets.get(name) ?? null,
  );

  test("names each viseme with a target in Meta's order and skips the rest", (): void => {
    assert.deepEqual(
      jaws.map((j: IHumanJawRig.IMotion): string => j.channel),
      ["viseme_PP", "viseme_aa", "viseme_O"],
    );
  });

  test("turns the joint about its pivot and slides by the residual to the target's motion", (): void => {
    const aa: IHumanJawRig.IMotion = jaws[1]!;
    const split: IHumanRigidMotion = about(aa.rotation, JAW.pivot, aa.residual);
    const points: AutoMovieVector3Tuple[] = [
      [0, 0, 0],
      [0.07, -0.015, 0.01],
      [-0.03, 0.04, -0.02],
    ];
    for (const p of points) {
      const a: AutoMovieVector3Tuple = apply(split, p);
      const b: AutoMovieVector3Tuple = apply(targets.get("viseme_aa")!, p);
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-15);
    }
    // The incisors' edge moves as the target moves it.
    const edge: AutoMovieVector3Tuple = apply(targets.get("viseme_aa")!, JAW.incisor);
    for (let a: number = 0; a < 3; ++a)
      assert.ok(Math.abs(JAW.incisor[a]! + aa.incisorShift[a]! - edge[a]!) < 1e-15);
  });

  test("splits the turn into the clinical angles that compose it again", (): void => {
    const aa: IHumanJawRig.IMotion = jaws[1]!;
    assert.ok(Math.abs(aa.flexion - 9) < 1e-12);
    assert.ok(Math.abs(aa.abduction - 2) < 1e-12);
    assert.ok(Math.abs(aa.twist + 1.5) < 1e-12);
  });

  test("leaves no residual for a turn about the pivot or for rest, whatever the quaternion's sign", (): void => {
    const o: IHumanJawRig.IMotion = jaws[2]!;
    assert.ok(Math.hypot(...o.residual) < 1e-15);
    const pp: IHumanJawRig.IMotion = jaws[0]!;
    assert.equal(Math.abs(pp.flexion) + Math.abs(pp.abduction) + Math.abs(pp.twist), 0);
    assert.ok(Math.hypot(...pp.residual) === 0);
    const negated: IHumanJawRig.IMotion = deriveHumanVisemeJaws(JAW, (name: string) =>
      name === "viseme_O"
        ? {
            rotation: o.rotation.map((c: number): number => -c) as AutoMovieQuaternionTuple,
            translation: targets.get("viseme_O")!.translation,
          }
        : null,
    )[0]!;
    assert.ok(negated.rotation[3] >= 0);
    assert.ok(Math.abs(negated.flexion - 5) < 1e-12);
  });
});
