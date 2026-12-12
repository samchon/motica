import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanVariation,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanWeapon } from "../../authoring/AutoMovieMotionHumanWeapon";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** A lead straight punch's peak fist speed, novice to elite (Liu et al. 2022). */
const PEAK: IAutoMovieMotionHumanVariation.IRange = {
  key: "test.punch.peak",
  novice: 6.317,
  elite: 7.162,
  unit: "m/s",
  axis: "speed",
  source: {
    type: "cited",
    citation: "Liu et al. 2022, Frontiers in Physiology 13, 1015154",
  },
};

describe("weaponStrike", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const phases: IAutoMovieMotionHumanPhases<string> =
    requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "windup", length: 0.1, fixed: true },
        { name: "delivery", length: 0.25, fixed: true },
        { name: "impact", length: 0.5, fixed: true },
      ],
    }));
  const shoulder: IAutoMovieVector3 = body.poseResolution
    .prepareBones(["rightUpperArm"])
    .map(context.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
  // A point ahead of the right shoulder whose +Y faces the performer.
  const target: IAutoMovieMotionFrameTarget = {
    type: "world",
    transform: {
      position: { x: shoulder.x - 0.12, y: shoulder.y - 0.16, z: shoulder.z + 0.37 },
      rotation: { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
    },
  };

  test("a feint offers its limb from the delivery to the shown point, carrying no record", () => {
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanWeapon.strike(
      context,
      {
        phases,
        limb: "rightArm",
        effector: { type: "hand", side: "right", surface: "fist" },
        target,
        outcome: { type: "feint", share: 0.4 },
        peak: PEAK,
        start: "delivery",
        time: "impact",
        end: "end",
      },
    ));
    const tail: number = AutoMovieMotionHumanDefaults.number(context, {
      key: "weapon.tail",
    }).value;
    assert.ok(part.events.some((event) => event.name === "shown"));
    assert.equal(part.weapons.length, 3);
    for (const weapon of part.weapons) {
      assert.ok(Math.abs(weapon.start - phases.time("delivery")) < 1e-9);
      assert.ok(Math.abs(weapon.end - (phases.time("impact") + tail)) < 1e-9);
      assert.equal(weapon.record, undefined);
    }
  });

  test("an extension offers its limb with the record of the point it planned", () => {
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanWeapon.strike(
      context,
      {
        phases,
        limb: "rightArm",
        effector: { type: "hand", side: "right", surface: "fist" },
        target,
        outcome: { type: "extend" },
        peak: PEAK,
        start: "delivery",
        time: "impact",
        end: "end",
      },
    ));
    assert.ok(part.events.some((event) => event.name === "extended"));
    assert.ok(part.weapons.length > 0, "the limb's capsules are offered");
    // A limb offers one record, on its first capsule.
    const records = part.weapons.flatMap((weapon) => (weapon.record === undefined ? [] : [weapon.record()]));
    assert.equal(records.length, 1, "the limb records its strike once");
    assert.equal(records[0]!.status, "reached", "the planned point is reached");
    assert.equal(records[0]!.stop(phases.end), undefined, "nothing in its line stops it");
  });

  test("a limb strike with no peak speed refuses on `peak`", () => {
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanWeapon.strike(context, {
          phases,
          limb: "rightArm",
          effector: { type: "hand", side: "right", surface: "fist" },
          target,
          outcome: { type: "land" },
          start: "delivery",
          time: "impact",
          end: "end",
    }));
    assert.deepEqual([finding?.kind, finding?.axis], ["parameter", "peak"]);
  });

  test("a landing whose laid wrist lies past the arm refuses on `target` with the distance", () => {
    const far: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: {
        position: { x: shoulder.x, y: shoulder.y, z: shoulder.z + 1.2 },
        rotation: { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 },
      },
    };
    const arm: number = context.body.measure.upperArm + context.body.measure.forearm;
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanWeapon.strike(context, {
          phases,
          limb: "rightArm",
          effector: { type: "hand", side: "right", surface: "fist" },
          target: far,
          outcome: { type: "land" },
          peak: PEAK,
          start: "delivery",
          time: "impact",
          end: "end",
    }));
    assert.ok(
      finding?.kind === "reach" && finding.axis === "target" &&
      typeof finding.value === "number" && finding.value > arm,
    );
  });
});
