import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanAuditMotion,
  IAutoMovieMotionHumanAuditPartner,
  IAutoMovieMotionHumanBody,
  IAutoMovieResolvedBones,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { AutoMovieMotionHumanVerdicts } from "../../audit/AutoMovieMotionHumanVerdicts";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";

describe("AutoMovieMotionHumanVerdicts.partner", () => {
  let body: IAutoMovieMotionHumanBody;
  let still: IAutoMovieResolvedBones;
  let a: IAutoMovieMotionHumanAuditPartner.IPerson;
  let b: IAutoMovieMotionHumanAuditPartner.IPerson;
  beforeAll(async () => {
    body = await humanFixtureBody("m-average");
    still = preparePoseBones(body)(
      prepareResolveHumanPosture(body)(prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0)).pose,
    );
    a = { subject: "a", body };
    b = { subject: "b", body };
  });

  /** A second of `a` standing still and `b` standing `x(t)` metres along +X, recording each read. */
  function motion(x: (t: number) => number): {
    motion: IAutoMovieMotionHumanAuditMotion;
    readers: string[];
    reads: Record<string, number[]>;
  } {
    const readers: string[] = [];
    const reads: Record<string, number[]> = { a: [], b: [] };
    return {
      readers,
      reads,
      motion: {
        end: 1,
        segments: () => [],
        bones: (subject: string) => {
          readers.push(subject);
          return (t: number): IAutoMovieResolvedBones => {
            reads[subject]!.push(t);
            if (subject === "a") return still;
            const by = { x: x(t), y: 0, z: 0 };
            return still.map((bone) =>
              bone === undefined
                ? undefined
                : { ...bone, worldPosition: AutoMovieEngineVector3.add(bone.worldPosition, by) },
            );
          };
        },
      },
    };
  }

  test("reads no contact between people two metres apart", () => {
    assert.deepEqual(AutoMovieMotionHumanVerdicts.partner(motion(() => 2).motion, a, b, 4), {
      success: true,
      value: { worst: { value: 0, time: 0, where: "none" }, pairs: [] },
    });
  });

  test("reads the deepest pass late in an approach to one place, deepest pair first", () => {
    const result: ReturnType<typeof AutoMovieMotionHumanVerdicts.partner> = AutoMovieMotionHumanVerdicts.partner(
      motion((t: number): number => 1 - t).motion,
      a,
      b,
      4,
    );
    assert.ok(result.success);
    const met: IAutoMovieMotionHumanAuditPartner.IResult = result.value;
    // Standing in one place, a trunk's surface probe lies inside the other's
    // trunk by at least half its half-depth.
    assert.ok(met.worst.value > body.measure.chestDepth / 4);
    assert.ok(met.worst.time >= 0.75);
    assert.equal(met.pairs[0]!.depth, met.worst.value);
  });

  test("asks each person's bones once and reads them once at each grid instant", () => {
    const { motion: moving, readers, reads } = motion((t: number): number => 1 - t);
    AutoMovieMotionHumanVerdicts.partner(moving, a, b, 4);
    assert.deepEqual(readers, ["a", "b"]);
    assert.deepEqual(reads.a, [0, 0.25, 0.5, 0.75, 1]);
    assert.deepEqual(reads.b, [0, 0.25, 0.5, 0.75, 1]);
  });
});
