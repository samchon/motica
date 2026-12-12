import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineSkinning } from "@automovie/engine";
import { nclose } from "@automovie/config";
import type {
  AutoMovieQuaternionTuple,
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieHumanTonguePose,
  IAutoMovieHumanTongueRest,
} from "@automovie/interface";

import { humanTongueSections } from "../head/mouth-construction/humanTongueSections";
import { readHumanTongueSection } from "../head/mouth-construction/readHumanTongueSection";
import { humanTonguePosePrepare } from "../head/tongue-pose/humanTonguePosePrepare";
import { humanSkeletonMathFromAxisAngle } from "../kinematics/skeleton-math/humanSkeletonMathFromAxisAngle";
import { humanSkeletonMathMultiply } from "../kinematics/skeleton-math/humanSkeletonMathMultiply";
import { humanSkeletonMathRotate } from "../kinematics/skeleton-math/humanSkeletonMathRotate";
import type { IHumanTongueRig } from "./IHumanTongueRig";
import { HUMAN_TONGUE_METAHUMAN } from "./HUMAN_TONGUE_METAHUMAN";
import { deriveHumanTongueRig } from "./deriveHumanTongueRig";
import { swapSkinJointSide } from "./swapSkinJointSide";
import { truncateAndNormalizeWeights } from "./truncateAndNormalizeWeights";

/** A tongue 50 mm long and 22 mm high inside a lower arch, scaled by `k`. */
function rest(k: number = 1): IAutoMovieHumanTongueRest {
  return {
    tip: 60 * k,
    back: 10 * k,
    tipTop: 8 * k,
    dorsum: 22 * k,
    floor: 0,
    margin: [
      [15 * k, 18 * k],
      [30 * k, 17 * k],
      [45 * k, 13 * k],
      [58 * k, 6 * k],
    ],
    molars: 30 * k,
  };
}

interface IFrame {
  position: AutoMovieVector3Tuple;
  rotation: AutoMovieQuaternionTuple;
}

const JAW: IFrame = {
  position: [-0.03, 0.02, 0],
  rotation: [0, 0, 0, 1],
};

/** Each helper's world frame under a jaw frame, posed by `helpers`. */
function place(
  rig: IHumanTongueRig,
  jaw: IFrame,
  helpers: readonly IAutoMovieHelperPose[] = [],
): Map<AutoMovieSkinJoint, IFrame> {
  const locals = AutoMovieEngineSkinning.prepareHelperLocals(rig.helpers)({
    helpers: [...helpers],
  });
  const frames: Map<AutoMovieSkinJoint, IFrame> = new Map([["jaw", jaw]]);
  rig.helpers.forEach((helper: IAutoMovieHelperBone, i: number): void => {
    const parent: IFrame = frames.get(helper.parent)!;
    const { translation: t, rotation: r } = locals[i]!;
    const offset: AutoMovieVector3Tuple = humanSkeletonMathRotate(
      parent.rotation,
      [t.x, t.y, t.z],
    );
    frames.set(helper.bone, {
      position: [
        parent.position[0] + offset[0],
        parent.position[1] + offset[1],
        parent.position[2] + offset[2],
      ],
      rotation: humanSkeletonMathMultiply(parent.rotation, [r.x, r.y, r.z, r.w]),
    });
  });
  return frames;
}

/** The tip's world place under a tongue pose, mm. */
function tipAt(
  rig: IHumanTongueRig,
  tongue: IAutoMovieHumanTonguePose,
): AutoMovieVector3Tuple {
  const read = humanTonguePosePrepare({
    skeleton: { id: "tongue", bones: [], helpers: rig.helpers },
    tongueMotions: rig.motions,
  });
  const p = place(rig, JAW, read(tongue)).get("tongueTip")!.position;
  return [p[0] * 1000, p[1] * 1000, p[2] * 1000];
}

describe("deriveHumanTongueRig", (): void => {
  const rig: IHumanTongueRig = deriveHumanTongueRig(rest(), 0, JAW);

  /**
   * @evidence contracts/development/testing.md#independent-expectations The tongue controls scale translations by length and keep joint angles. At fixed length, adding dorsal soft tissue around a chain that still fits cannot change its lever arms.
   * @evidence contracts/development/testing.md#behavioral-verification Raise the dorsum without moving the tip, root or jaw. Compare the actual tip excursions under the engine's helper composition for both protrusion and retraction.
   */
  test("dorsal thickness alone does not change the chain's reach", (): void => {
    const thicker: IHumanTongueRig = deriveHumanTongueRig({ ...rest(), dorsum: 24 }, 0, JAW);
    const neutral: AutoMovieVector3Tuple = tipAt(rig, {});
    const other: AutoMovieVector3Tuple = tipAt(thicker, {});
    for (const protrusion of [-1, 1]) {
      const a: AutoMovieVector3Tuple = tipAt(rig, { protrusion });
      const b: AutoMovieVector3Tuple = tipAt(thicker, { protrusion });
      for (let k: number = 0; k < 3; ++k) {
        const error: number = (a[k]! - neutral[k]!) - (b[k]! - other[k]!);
        assert.ok(Math.abs(error) < 1e-9, `tip excursion changed by ${error} mm on axis ${k}`);
      }
    }
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification At either end a tongue section collapses to one point. The same helper slide must move all approaches to this point together.
   * @evidence contracts/development/testing.md#independent-expectations Sample the upper and lower centre lines one micrometre short of the end and again a tenth as far away. For a continuous field with a finite derivative their weight difference decreases at least linearly near the end. Allow twice that leading-order change for curvature and packing.
   */
  test("the two sides of a closing section share one limiting motion", (): void => {
    const tongue: IAutoMovieHumanTongueRest = rest();
    const sections: ReturnType<typeof humanTongueSections> = humanTongueSections(tongue);
    for (const end of [0, 1]) {
      function difference(distance: number): number {
        const x: number = end ? tongue.tip - distance : tongue.back + distance;
        const section: ReturnType<typeof readHumanTongueSection> = readHumanTongueSection(
          sections, (x - tongue.back) / (tongue.tip - tongue.back),
        );
        const scores: Map<AutoMovieSkinJoint, number> = new Map();
        for (const sign of [-1, 1]) {
          const y: number = section.centre + (sign === 1 ? section.up : -section.down);
          const binding: ReturnType<typeof truncateAndNormalizeWeights> = truncateAndNormalizeWeights(
            rig.weigh([x / 1000, y / 1000, 0]), "jaw", swapSkinJointSide,
          );
          binding.joints.forEach((joint: AutoMovieSkinJoint, i: number): void => {
            scores.set(joint, (scores.get(joint) ?? 0) + sign * binding.weights[i]!);
          });
        }
        return Math.max(...Array.from(scores.values(), Math.abs));
      }
      const far: number = difference(0.001);
      const near: number = difference(0.0001);
      assert.ok(near <= far / 5 + 1e-12, `end ${end} helper difference ${near} vs ${far}`);
    }
  });

  /**
   * @evidence contracts/development/testing.md#independent-expectations Five identical nonzero shares projected onto four slots must split equally among the retained helpers. No jaw weight was supplied.
   * @evidence contracts/development/testing.md#behavioral-verification A flat section with equally strong helpers must follow a common tongue translation even when the packing limit breaks a tie.
   */
  test("a tie across every slot preserves common tongue motion", (): void => {
    const helpers: AutoMovieSkinJoint[] = [
      "tongueRoot", "tongueBody", "tongueBodyDorsum", "tongueBladeDorsum", "tongueTip",
    ];
    const flat: IHumanTongueRig = deriveHumanTongueRig(rest(), 0, JAW, {
      ...HUMAN_TONGUE_METAHUMAN,
      weights: helpers.map((joint: AutoMovieSkinJoint) => ({
        joint,
        left: false,
        mean: 0.2,
        station: Array<number>(10).fill(0.2),
        phase: Array<number>(8).fill(0.2),
      })),
    });
    const binding = truncateAndNormalizeWeights(
      flat.weigh([0.04, 0.021, 0]), "jaw", swapSkinJointSide,
    );
    assert.ok(binding.joints.every((joint) => helpers.includes(joint)));
    // Equal quarters are exact in binary. Allow one rounding step in packing.
    for (const weight of binding.weights)
      assert.ok(nclose(weight, 0.25, Number.EPSILON));
  });

  /**
   * @evidence contracts/development/testing.md#independent-expectations A smooth bilateral field has a horizontal tangent at the centre. Halving the distance then quarters the departure to leading order. Allow a third for higher terms, which still excludes a cusp's half.
   * @evidence contracts/development/testing.md#behavioral-verification Sample the central helper's dorsal share beside the midline, where a V in the weights cuts a longitudinal groove when the tongue curls.
   */
  test("a symmetric slide has no crease at the dorsal midline", (): void => {
    const dorsal = (z: number): number => {
      const binding = truncateAndNormalizeWeights(
        rig.weigh([0.04, 0.021, z]), "jaw", swapSkinJointSide,
      );
      return binding.weights[binding.joints.indexOf("tongueBladeDorsum")]!;
    };
    const centre: number = dorsal(0);
    const near: number = Math.abs(dorsal(0.00005) - centre);
    const far: number = Math.abs(dorsal(0.0001) - centre);
    assert.ok(near <= far / 3 + 1e-12, `dorsal change ${near} vs ${far}`);
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Follow the four retained influences across the dorsum where the margin overtakes the jaw or root. A discontinuity moves a whole strip when either helper turns.
   * @evidence contracts/development/testing.md#independent-expectations On a 50 mm tongue a 0.001 mm step should transfer less than 0.1 mm of a 50 mm slide, even with one moving helper. A finite jump violates continuity as the step tends to zero.
   */
  test("the fourth influence leaves the dorsum continuously", (): void => {
    for (const x of [32, 40]) {
      let previous: Map<AutoMovieSkinJoint, number> = new Map();
      let jump: number = 0;
      for (let i: number = 0; i <= 3000; ++i) {
        const binding = truncateAndNormalizeWeights(
          rig.weigh([x / 1000, 0.021, i / 1e6]), "jaw", swapSkinJointSide,
        );
        const next: Map<AutoMovieSkinJoint, number> = new Map();
        binding.joints.forEach((joint: AutoMovieSkinJoint, k: number): void => {
          next.set(joint, (next.get(joint) ?? 0) + binding.weights[k]!);
        });
        if (i > 0)
          for (const [joint, weight] of previous)
            jump = Math.max(jump, Math.abs(weight - (next.get(joint) ?? 0)));
        previous = next;
      }
      assert.ok(jump * 50 < 0.1, `step at ${x} mm could jump ${jump * 50} mm`);
    }
  });

  test("hangs eleven bilateral helpers under the jaw, each after its parent, inside the tongue", (): void => {
    assert.equal(rig.helpers.length, 11);
    const seen: Set<AutoMovieSkinJoint> = new Set(["jaw"]);
    for (const helper of rig.helpers) {
      assert.ok(seen.has(helper.parent), `${helper.bone} before ${helper.parent}`);
      seen.add(helper.bone);
    }
    const frames = place(rig, JAW);
    for (const [left, right] of [
      ["leftTongueBodyMargin", "rightTongueBodyMargin"],
      ["leftTongueBladeMargin", "rightTongueBladeMargin"],
    ] as const) {
      const l = frames.get(left)!.position;
      const r = frames.get(right)!.position;
      assert.ok(l[2] < 0, `${left} lies on the person's left`);
      assert.ok(Math.abs(l[0] - r[0]) < 1e-12 && Math.abs(l[1] - r[1]) < 1e-12);
      assert.ok(Math.abs(l[2] + r[2]) < 1e-12);
    }
    const { tip, back, floor, dorsum } = rest();
    for (const [bone, frame] of frames) {
      if (bone === "jaw") continue;
      const [x, y] = [frame.position[0] * 1000, frame.position[1] * 1000];
      assert.ok(x > back && x < tip, `${bone} along the tongue at ${x}`);
      assert.ok(y >= floor && y <= dorsum + 1e-9, `${bone} within its height at ${y}`);
    }
    // The chain runs from the root back to the tip forward.
    const chain = ["tongueRoot", "tongueBody", "tongueBlade", "tongueTip"].map(
      (bone: string): number => frames.get(bone as AutoMovieSkinJoint)!.position[0],
    );
    assert.ok(chain.every((x: number, i: number): boolean => i === 0 || x > chain[i - 1]!));
  });

  test("rests where its tongue does whatever the jaw's frame and the head's turn", (): void => {
    const turned: IFrame = {
      position: [0.01, -0.04, 0],
      rotation: humanSkeletonMathFromAxisAngle([0, 0, 1], 12),
    };
    const a = place(rig, JAW);
    const b = place(deriveHumanTongueRig(rest(), 7, turned), turned);
    for (const [bone, frame] of a) {
      if (bone === "jaw") continue;
      const other = b.get(bone)!;
      for (let k: number = 0; k < 3; ++k)
        assert.ok(Math.abs(frame.position[k]! - other.position[k]!) < 1e-12, `${bone} place`);
    }
  });

  test("moves the tip as each MetaHuman tongue control does", (): void => {
    const still = tipAt(rig, {});
    const shift = (tongue: IAutoMovieHumanTonguePose): AutoMovieVector3Tuple => {
      const p = tipAt(rig, tongue);
      return [p[0] - still[0], p[1] - still[1], p[2] - still[2]];
    };
    assert.ok(shift({ protrusion: 1 })[0] > 10, "tongueOut slides the tip forward");
    assert.ok(shift({ protrusion: -1 })[0] < 0, "tongueIn draws it back");
    assert.ok(shift({ height: 1 })[1] > 5, "tongueUp raises it");
    assert.ok(shift({ tipElevation: 1 })[1] > 3, "tongueTipUp raises it");
    assert.ok(shift({ tipElevation: -1 })[1] < -3, "tongueTipDown lowers it");
    assert.ok(shift({ curl: 1 })[1] > 3, "tongueBendUp curls it up");
    assert.ok(shift({ press: 1 })[1] > 3, "tonguePress raises it");
    for (const field of ["lateral", "tipLateral"] as const) {
      const left = shift({ [field]: 1 });
      const right = shift({ [field]: -1 });
      assert.ok(left[2] < -3, `${field} 1 turns it to the person's left`);
      assert.ok(Math.abs(left[2] + right[2]) < 1e-9, `${field} mirrors`);
      assert.ok(Math.abs(left[0] - right[0]) < 1e-9 && Math.abs(left[1] - right[1]) < 1e-9);
    }
  });

  test("rolls the dorsum toward the person's left at roll 1", (): void => {
    const read = humanTonguePosePrepare({
      skeleton: { id: "tongue", bones: [], helpers: rig.helpers },
      tongueMotions: rig.motions,
    });
    const up = (tongue: IAutoMovieHumanTonguePose): AutoMovieVector3Tuple =>
      humanSkeletonMathRotate(
        place(rig, JAW, read(tongue)).get("tongueBlade")!.rotation,
        [0, 1, 0],
      );
    assert.ok(up({ roll: 1 })[2] < -0.3);
    assert.ok(Math.abs(up({ roll: 1 })[2] + up({ roll: -1 })[2]) < 1e-9);
  });

  test("scales slides with the tongue's length and keeps the angles", (): void => {
    const long: IHumanTongueRig = deriveHumanTongueRig(rest(2), 0, JAW);
    assert.equal(long.motions.length, rig.motions.length);
    rig.motions.forEach((m, i: number): void => {
      const n = long.motions[i]!;
      assert.equal(n.joint, m.joint);
      assert.equal(n.flexion, m.flexion);
      for (const key of ["x", "y", "z"] as const)
        assert.ok(Math.abs(n.translation![key] - 2 * m.translation![key]) < 1e-15);
    });
  });

  test("ranges each helper over every field's full motion", (): void => {
    for (const m of rig.motions) {
      const helper = rig.helpers.find((h: IAutoMovieHelperBone): boolean => h.bone === m.joint)!;
      for (const key of ["flexion", "abduction", "twist"] as const) {
        const range = helper.constraint[key];
        if (m[key] === 0) continue;
        assert.ok(range !== null && m[key] >= range.min && m[key] <= range.max, `${m.joint} ${key}`);
      }
      for (const key of ["x", "y", "z"] as const) {
        const v: number = m.translation![key];
        assert.ok(v >= helper.slide!.min[key] && v <= helper.slide!.max[key], `${m.joint} slide ${key}`);
      }
    }
  });

  test("binds ARKit tongueOut to the tongue helpers, sliding the tip out", (): void => {
    assert.ok(rig.expressionJoints.length > 0);
    assert.ok(rig.expressionJoints.every((j) => j.channel === "tongueOut"));
    const helpers = rig.expressionJoints.map((j) => ({
      bone: j.joint as IAutoMovieHelperPose["bone"],
      flexion: j.flexion,
      abduction: j.abduction,
      twist: j.twist,
      translation: j.translation ?? null,
    }));
    const tip = place(rig, JAW, helpers).get("tongueTip")!.position;
    const still = place(rig, JAW).get("tongueTip")!.position;
    assert.ok(tip[0] - still[0] > 0.01);
    assert.ok(Math.abs(tip[2] - still[2]) < 1e-12, "tongueOut stays on the midline");
  });

  test("weighs every tongue point bilaterally, the tip to the tip and the root to the root", (): void => {
    const { back, tip, dorsum } = rest();
    const sample = (share: number, y: number, z: number): Map<AutoMovieSkinJoint, number> =>
      rig.weigh([(back + share * (tip - back)) / 1000, y / 1000, z / 1000]);
    const top = (weights: Map<AutoMovieSkinJoint, number>): AutoMovieSkinJoint =>
      [...weights].sort((a, b) => b[1] - a[1])[0]![0];
    for (const share of [0.05, 0.3, 0.5, 0.7, 0.95])
      for (const [y, z] of [
        [dorsum * 0.5, 4],
        [dorsum * 0.8, 1],
        [dorsum * 0.3, 7],
      ] as const) {
        const left = sample(share, y, -z);
        const right = sample(share, y, z);
        assert.ok([...left.values()].some((w: number): boolean => w > 0));
        for (const [joint, w] of left) {
          const mirror = joint.startsWith("left")
            ? (joint.replace(/^left/, "right") as AutoMovieSkinJoint)
            : joint.startsWith("right")
              ? (joint.replace(/^right/, "left") as AutoMovieSkinJoint)
              : joint;
          assert.ok(Math.abs((right.get(mirror) ?? 0) - w) < 1e-12, `${joint} mirrors at ${share}`);
        }
      }
    assert.equal(top(sample(0.97, dorsum * 0.3, 0.5)), "tongueTip");
    assert.ok(["jaw", "tongueRoot"].includes(top(sample(0.02, dorsum * 0.4, 1))));
  });
});
