import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieQuaternionTuple,
  AutoMovieVector3Tuple,
  IAutoMovieHumanToothPlacement,
} from "@automovie/interface";

import { humanSkeletonMathFromAxisAngle } from "../kinematics/skeleton-math/humanSkeletonMathFromAxisAngle";
import { humanSkeletonMathMultiply } from "../kinematics/skeleton-math/humanSkeletonMathMultiply";
import { humanSkeletonMathRotate } from "../kinematics/skeleton-math/humanSkeletonMathRotate";
import { HUMAN_JAW_METAHUMAN } from "./HUMAN_JAW_METAHUMAN";
import type { IHumanJawMetaHuman } from "./IHumanJawMetaHuman";
import type { IHumanJawRig } from "./IHumanJawRig";
import { deriveHumanJawRig } from "./deriveHumanJawRig";

/** A lower central incisor whose edge stands at `edge`, 9 mm above its neck. */
function central(
  edge: readonly [number, number],
  side: 1 | -1,
): IAutoMovieHumanToothPlacement {
  return {
    name: `lower.${side > 0 ? "right" : "left"}.central`,
    crown: {
      name: "central",
      width: 5.4,
      depth: 5.7,
      height: 9,
      neck: 3.5,
      kind: "incisor",
    },
    jaw: "lower",
    neck: [edge[0], edge[1] - 9, side * 2.7],
    axis: [0, 1, 0],
    along: [0, 0, side],
    out: [1, 0, 0],
  };
}

/** A head whose eyes' midpoint and incisors' edge stand at the given places, mm. */
function head(
  eye: readonly [number, number],
  incisor: readonly [number, number],
): IHumanJawRig {
  return deriveHumanJawRig([eye[0], eye[1], 31], {
    teeth: [central(incisor, 1), central(incisor, -1)],
  });
}

function close(
  actual: readonly number[],
  expected: readonly number[],
  tolerance: number,
  label: string,
): void {
  actual.forEach((value: number, k: number): void =>
    assert.ok(
      Math.abs(value - expected[k]!) <= tolerance,
      `${label}[${k}]: ${value} vs ${expected[k]}`,
    ),
  );
}

/**
 * @evidence contracts/development/testing.md#independent-expectations Each channel's motion is rebuilt by turning MetaHuman's head about its own `FACIAL_C_Jaw` and sliding it, as the rig moves the joint, and compared with the rig's turn about its pivot plus residual; the clinical angles are recomposed in the engine's order and compared with the channel's turn.
 */
describe("deriveHumanJawRig", (): void => {
  const eye: [number, number] = [90, 1594];
  const incisor: [number, number] = [
    eye[0] + HUMAN_JAW_METAHUMAN.incisor[0],
    eye[1] + HUMAN_JAW_METAHUMAN.incisor[1],
  ];
  const rig: IHumanJawRig = head(eye, incisor);

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Count source reads as the hinge and all corrective slides are prepared.
   * @evidence contracts/development/testing.md#independent-expectations Solving for the pivot and carrying jawOpen both use the same physical slide. Each channel supplies only one slide.
   */
  test("the pivot and channel residuals share each measured slide", (): void => {
    let reads: number = 0;
    type Row = IHumanJawMetaHuman["channels"][number];
    const channels: Row[] = HUMAN_JAW_METAHUMAN.channels.map(
      (row: Row): Row => ({
        ...row,
        get slide(): Row["slide"] {
          ++reads;
          return row.slide;
        },
      }),
    );
    const measured: IHumanJawRig = deriveHumanJawRig(
      eye,
      { teeth: [central(incisor, 1), central(incisor, -1)] },
      { ...HUMAN_JAW_METAHUMAN, channels },
    );
    assert.deepEqual(measured, rig);
    assert.equal(reads, channels.length);
  });

  test("carries MetaHuman's joint onto its own head unchanged", (): void => {
    close(
      rig.facialJaw.map((x: number): number => x * 1000),
      [
        eye[0] + HUMAN_JAW_METAHUMAN.joint[0],
        eye[1] + HUMAN_JAW_METAHUMAN.joint[1],
        0,
      ],
      1e-9,
      "facialJaw",
    );
  });

  test("moves the incisors as MetaHuman's turn and slide of FACIAL_C_Jaw", (): void => {
    for (const row of HUMAN_JAW_METAHUMAN.channels) {
      const channel: IHumanJawRig.IChannel = rig.channels.find(
        (c: IHumanJawRig.IChannel): boolean => c.channel === row.channel,
      )!;
      const n: number = Math.hypot(...row.axis);
      const q: AutoMovieQuaternionTuple = humanSkeletonMathFromAxisAngle(
        [row.axis[0] / n, row.axis[1] / n, row.axis[2] / n],
        row.degrees,
      );
      const f: number[] = rig.facialJaw.map((x: number): number => x * 1000);
      const arm: AutoMovieVector3Tuple = humanSkeletonMathRotate(q, [
        incisor[0] - f[0]!,
        incisor[1] - f[1]!,
        0 - f[2]!,
      ]);
      const expected: number[] = [0, 1, 2].map(
        (k: number): number =>
          arm[k]! + f[k]! + row.slide[k]! - [...incisor, 0][k]!,
      );
      close(
        channel.incisorShift.map((x: number): number => x * 1000),
        expected,
        1e-9,
        row.channel,
      );
    }
  });

  test("turns jawOpen about its fixed point, leaving no slide", (): void => {
    const open: IHumanJawRig.IChannel = rig.channels.find(
      (c: IHumanJawRig.IChannel): boolean => c.channel === "jawOpen",
    )!;
    close(open.residual, [0, 0, 0], 1e-12, "residual");
  });

  test("splits each turn into the jaw's angles in the engine's order", (): void => {
    for (const channel of rig.channels) {
      const q: AutoMovieQuaternionTuple = humanSkeletonMathMultiply(
        humanSkeletonMathMultiply(
          humanSkeletonMathFromAxisAngle([1, 0, 0], channel.twist),
          humanSkeletonMathFromAxisAngle([0, -1, 0], channel.abduction),
        ),
        humanSkeletonMathFromAxisAngle([0, 0, -1], channel.flexion),
      );
      const sign: number =
        q[3] * channel.rotation[3] < 0 ? -1 : 1;
      close(
        q.map((x: number): number => sign * x),
        channel.rotation,
        1e-12,
        channel.channel,
      );
    }
  });

  test("opens the incisors 52.9 mm at its flexion limit", (): void => {
    const chord: number =
      2 * rig.reach * 1000 * Math.sin((rig.flexionLimit * Math.PI) / 360);
    assert.ok(Math.abs(chord - 52.9) < 1e-9, `${chord}`);
  });

  test("scales slides and reach with the head and keeps its angles", (): void => {
    const big: IHumanJawRig = head(eye, [
      eye[0] + 2 * HUMAN_JAW_METAHUMAN.incisor[0],
      eye[1] + 2 * HUMAN_JAW_METAHUMAN.incisor[1],
    ]);
    assert.ok(Math.abs(big.reach - 2 * rig.reach) < 1e-12);
    big.channels.forEach((channel: IHumanJawRig.IChannel, i: number): void => {
      const small: IHumanJawRig.IChannel = rig.channels[i]!;
      close(
        [channel.flexion, channel.abduction, channel.twist],
        [small.flexion, small.abduction, small.twist],
        1e-9,
        channel.channel,
      );
      close(
        channel.residual,
        small.residual.map((x: number): number => 2 * x),
        1e-12,
        channel.channel,
      );
    });
  });

  test("mirrors jawRight's angles and lateral shift from jawLeft's", (): void => {
    const left: IHumanJawRig.IChannel = rig.channels.find(
      (c: IHumanJawRig.IChannel): boolean => c.channel === "jawLeft",
    )!;
    const right: IHumanJawRig.IChannel = rig.channels.find(
      (c: IHumanJawRig.IChannel): boolean => c.channel === "jawRight",
    )!;
    close(
      [right.flexion, right.abduction, right.twist],
      [left.flexion, -left.abduction, -left.twist],
      1e-9,
      "angles",
    );
    close(
      right.incisorShift,
      [left.incisorShift[0], left.incisorShift[1], -left.incisorShift[2]],
      1e-12,
      "incisor",
    );
    assert.ok(left.incisorShift[2] < 0, "jawLeft moves the chin to the left");
  });
});
