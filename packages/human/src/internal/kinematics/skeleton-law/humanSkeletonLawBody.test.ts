import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanSide,
  AutoMovieVector3Tuple,
  IAutoMovieHumanBodySources,
  IAutoMovieHumanCalibrationBone,
  IAutoMovieHumanHandBones,
  IAutoMovieHumanLimbRest,
  IAutoMovieHumanSkeletonLaw,
} from "@automovie/interface";

import { M_AVERAGE } from "../../test/people/M_AVERAGE";
import { humanBodyAnatomySexOf } from "../../body-anatomy/body-anatomy/humanBodyAnatomySexOf";
import { humanBodyLawPrepareSources } from "../../body-anatomy/body-law/humanBodyLawPrepareSources";
import { humanSkeletonLawBody } from "./humanSkeletonLawBody";

const S: number = 1700;
const TOLERANCE: number = 1e-9;

describe("humanSkeletonLawBody", () => {
  const original: IAutoMovieHumanBodySources.IOriginal = humanBodyLawPrepareSources(M_AVERAGE.params);
  const limbs: IAutoMovieHumanLimbRest.IAdmittedOutput = {
    arm: (side) => ({ success: true, value: arm(side) }),
    leg,
  };
  const out: IAutoMovieHumanSkeletonLaw.IOutput = humanSkeletonLawBody(
    { stature: S },
    {
      arms: original.limbs.arms,
      feet: original.limbs.feet,
      legs: original.limbs.legs,
      sex: humanBodyAnatomySexOf(M_AVERAGE.params),
      // The column leans forward 1 mm per 100 mm of height.
      trunk: { axis: [[0, 10], [2000, 30]], crotch: 800, shoulder: [0, 1400, 180], glenohumeral: [0, 1380, 170] },
      neckBase: [24, 1450, 0],
      neckRadius: 60,
      limbs,
    },
  ).value;
  const bones: Map<string, IAutoMovieHumanCalibrationBone> = new Map(
    out.bones.map((b: IAutoMovieHumanCalibrationBone): [string, IAutoMovieHumanCalibrationBone] => [b.bone, b]),
  );

  test("lists the trunk, then each side's arm, hand, leg and foot, every parent first", () => {
    const seen: Set<string> = new Set();
    for (const bone of out.bones) {
      assert.ok(bone.parent === null ? seen.size === 0 : seen.has(bone.parent), bone.bone);
      seen.add(bone.bone);
    }
    // Per side: 5 arm bones, 3 thumb and 12 finger bones, 2 leg, 3 foot, 2 hallux and 12 lesser toe bones.
    assert.equal(out.bones.length, 3 + 2 * (5 + 3 + 12 + 2 + 3 + 2 + 12));
    assert.deepEqual(out.bones.slice(0, 4).map((b: IAutoMovieHumanCalibrationBone): string => b.bone), ["hips", "spine", "chest", "leftShoulder"]);
    assert.deepEqual(out.hands, { left: arm("left").hand, right: arm("right").hand });
  });

  test("runs the trunk column from the mid-hip through the omphalion and xiphion levels to the neck base", () => {
    // Over the hip at 0.518 S, the column's boundaries at 0.245 and 0.617 of 0.3425 S.
    const lumbar: number = 0.518 * S + 0.245 * 0.3425 * S;
    const thoracic: number = 0.518 * S + 0.617 * 0.3425 * S;
    expect("hips", [0, 880, 0], [10 + lumbar / 100, lumbar, 0]);
    expect("spine", [10 + lumbar / 100, lumbar, 0], [10 + thoracic / 100, thoracic, 0]);
    expect("chest", [10 + thoracic / 100, thoracic, 0], [24, 1450, 0]);
  });

  test("hangs each arm from the sternoclavicular joint through its shoulder, elbow and wrist", () => {
    for (const [side, s] of SIDES) {
      const a: IAutoMovieHumanLimbRest.IArm = arm(side);
      const [shoulder, elbow, wrist] = [a.bones.shoulder, a.bones.elbow, a.bones.wrist];
      // The clavicle starts on the column at the shoulder's height, half the neck's radius out.
      expect(`${side}Shoulder`, [10 + shoulder[1] / 100, shoulder[1], s * 30], shoulder);
      expect(`${side}Scapula`, shoulder, elbow);
      expect(`${side}UpperArm`, shoulder, elbow);
      expect(`${side}LowerArm`, elbow, wrist);
      expect(`${side}Hand`, wrist, [s, 900, s * 300]);
    }
  });

  test("joins each digit's centres in order, the last bone ending at its tip", () => {
    const [cmc, mcp, ip, tip] = digit(10, 20);
    expect("leftThumbMetacarpal", cmc, mcp);
    expect("leftThumbProximal", mcp, ip);
    expect("leftThumbDistal", ip, tip, tip);
    const [k, p, d, t] = digit(1, 0);
    expect("leftMiddleProximal", k, p);
    expect("leftMiddleIntermediate", p, d);
    expect("leftMiddleDistal", d, t, t);
    assert.equal(get("leftMiddleProximal").parent, "leftHand");
  });

  test("stands each leg on its hip, knee and ankle and moves the foot under the stance", () => {
    for (const [side, s] of SIDES) {
      const l: IAutoMovieHumanLimbRest.ILeg = leg(side);
      // The foot's centres move by the stance shift (5, 7 s) in x and z.
      const ball: AutoMovieVector3Tuple = [l.foot.ball[0] + 5, l.foot.ball[1], l.foot.ball[2] + 7 * s];
      const midfoot: AutoMovieVector3Tuple = [0.6 * l.ankle[0] + 0.4 * ball[0], 0.6 * l.ankle[1] + 0.4 * ball[1], 0.6 * l.ankle[2] + 0.4 * ball[2]];
      expect(`${side}UpperLeg`, l.hip, l.knee);
      expect(`${side}LowerLeg`, l.knee, l.ankle);
      expect(`${side}Foot`, l.ankle, ball);
      expect(`${side}Subtalar`, l.ankle, midfoot);
      expect(`${side}Midfoot`, midfoot, ball);
      const moved = (p: AutoMovieVector3Tuple | undefined): AutoMovieVector3Tuple =>
        p === undefined ? [NaN, NaN, NaN] : [p[0] + 5, p[1], p[2] + 7 * s];
      const [h0, h1, h2] = l.foot.toes[0] ?? [];
      expect(`${side}HalluxProximal`, moved(h0), moved(h1));
      expect(`${side}HalluxDistal`, moved(h1), moved(h2), moved(h2));
      const [t0, t1, t2, t3] = l.foot.toes[3] ?? [];
      expect(`${side}Toe4Proximal`, moved(t0), moved(t1));
      expect(`${side}Toe4Intermediate`, moved(t1), moved(t2));
      expect(`${side}Toe4Distal`, moved(t2), moved(t3), moved(t3));
      assert.equal(get(`${side}Toe4Proximal`).parent, `${side}Midfoot`);
    }
  });

  function get(name: string): IAutoMovieHumanCalibrationBone {
    const bone: IAutoMovieHumanCalibrationBone | undefined = bones.get(name);
    assert.ok(bone !== undefined, name);
    return bone;
  }

  function expect(name: string, position: AutoMovieVector3Tuple, toward: AutoMovieVector3Tuple, tip: AutoMovieVector3Tuple | null = null): void {
    const bone: IAutoMovieHumanCalibrationBone = get(name);
    near(bone.position, position, `${name} position`);
    near(bone.toward, toward, `${name} toward`);
    if (tip === null) assert.equal(bone.tip, null, name);
    else near(bone.tip ?? [], tip, `${name} tip`);
  }
});

const SIDES: readonly (readonly [AutoMovieHumanSide, number])[] = [
  ["left", 1],
  ["right", -1],
];

/** Hip at 880 mm, 90 mm to each side, the knee and ankle below it. */
function leg(side: AutoMovieHumanSide): IAutoMovieHumanLimbRest.ILeg {
  const s: number = side === "left" ? 1 : -1;
  const toe = (i: number, joints: number): AutoMovieVector3Tuple[] =>
    Array.from({ length: joints }, (_: unknown, j: number): AutoMovieVector3Tuple => [150 + 15 * j, 20, s * (100 + 10 * i)]);
  return {
    hip: [0, 880, s * 90],
    knee: [10, 470, s * 95],
    ankle: [-5, 80, s * 100],
    shift: [5, 7 * s],
    foot: {
      ankle: [-5, 80, s * 100],
      malleoli: { lateral: [-5, 80, s * 130], medial: [-5, 90, s * 70] },
      heads: [],
      ball: [140, 20, s * 105],
      toes: [toe(0, 3), toe(1, 4), toe(2, 4), toe(3, 4), toe(4, 4)],
    },
  };
}

/** Shoulder, elbow and wrist down the side, a hand whose digits are distinct straight rows. */
function arm(side: AutoMovieHumanSide): IAutoMovieHumanLimbRest.IArm {
  const s: number = side === "left" ? 1 : -1;
  const row = (x: number, z: number): IAutoMovieHumanHandBones.IDigit => ({ centres: digit(x, z).map(sided(s)), dorsal: [0, 0, s] });
  return {
    bones: { shoulder: [0, 1380, s * 170], elbow: [0, 1100, s * 200], wrist: [0, 860, s * 250] },
    hand: {
      frame: { along: [0, -1, 0], across: [0, 0, s], palmar: [-1, 0, 0] },
      radialCenter: 0,
      fingers: { Index: row(2, 10), Middle: row(1, 0), Ring: row(0, -10), Little: row(-1, -20) },
      thumb: row(10, 20),
      knuckle: [0, 830, s * 260],
      crease: [0, 840, s * 260],
    },
    projection: 0,
  };
}

/** A digit's four centres straight down from 900 mm, left side. */
function digit(x: number, z: number): AutoMovieVector3Tuple[] {
  return [0, 1, 2, 3].map((k: number): AutoMovieVector3Tuple => [x, 900 - 20 * k, 300 + z]);
}

function sided(s: number): (p: AutoMovieVector3Tuple) => AutoMovieVector3Tuple {
  return (p: AutoMovieVector3Tuple): AutoMovieVector3Tuple => [s * p[0], p[1], s * p[2]];
}

function near(actual: readonly number[], expected: readonly number[], label: string): void {
  assert.equal(actual.length, expected.length, label);
  actual.forEach((value: number, k: number): void =>
    assert.ok(Math.abs(value - (expected[k] ?? NaN)) <= TOLERANCE, `${label}: ${actual} vs ${expected}`),
  );
}
