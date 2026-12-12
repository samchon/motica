import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieMotionHumanTrunkTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { resolve as resolveHumanSkill } from "../striking-timing/human-skill/resolve";
import { prepareAuthoredHumanTrunkLean } from "./prepareAuthoredHumanTrunkLean";

type ILeanProps = Omit<IAutoMovieMotionHumanTrunk.ILean<IAutoMovieMotionHumanPhases.Instant>, "phases" | "start" | "end">;

describe("prepareAuthoredHumanTrunkLean", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  // A trained performer standing at the origin facing +Z, over a reach's
  // phases with the default ramps, read on the plateau at contact.
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
    approach: 0.6,
    hold: 0.5,
    release: 0.4,
  }));
  const contact: number = phases.time("contact");
  const part = (props: ILeanProps): ReturnType<typeof prepareAuthoredHumanTrunkLean> =>
    prepareAuthoredHumanTrunkLean(context, { phases, start: "start", end: "end", ...props });
  const lean = (props: ILeanProps): ((seconds: number) => IAutoMovieMotionHumanPosture) => {
    const read = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base: prepareHumanPart({}), parts: [requireMotionValue(part(props))] })),
    );
    return (seconds: number) => read(seconds, [], undefined, entry);
  };
  const heading = (azimuth: number): IAutoMovieMotionHumanTrunk.IToward => ({ type: "heading", azimuth });
  const flexion = (posture: IAutoMovieMotionHumanPosture, bone: "spine" | "chest"): number =>
    (posture.joints[bone]?.[0] ?? 0) - (entry.joints[bone]?.[0] ?? 0);
  const hips = (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
    AutoMovieEngineVector3.add(
      posture.root,
      AutoMovieEngineQuaternion.rotateVector(humanPostureHeading(posture), body.rest[AutoMovieEngineBoneIndex.hips]!),
    );

  test("tips the pelvis alone with the hips share, keeping the hips over the floor point", () => {
    const forward = lean({ toward: heading(0), angle: 10, share: "hips" })(contact);
    assert.ok(nclose(forward.pitch - entry.pitch, 10) && nclose(forward.roll - entry.roll, 0));
    assert.ok(nclose(flexion(forward, "spine"), 0) && nclose(flexion(forward, "chest"), 0));
    assert.ok(nclose(hips(forward).x, hips(entry).x) && nclose(hips(forward).z, hips(entry).z));
    // Sideways it rolls toward its side, mirrored on the other.
    for (const [azimuth, roll] of [[90, -10], [-90, 10]] as const) {
      const side = lean({ toward: heading(azimuth), angle: 10, share: "hips" })(contact);
      assert.ok(nclose(side.roll - entry.roll, roll) && nclose(side.pitch - entry.pitch, 0));
    }
  });

  test("shares by the lumbopelvic rhythm unless told, and a backward heading leans back", () => {
    // The shares themselves are prepareHumanTrunkSharedLean's.
    const rhythm = lean({ toward: heading(0), angle: 20 })(contact);
    assert.ok(nclose(rhythm.pitch - entry.pitch, 12.8));
    assert.ok(nclose(flexion(rhythm, "spine") + flexion(rhythm, "chest"), 7.2));
    const back = lean({ toward: heading(180), angle: 10 })(contact);
    assert.ok(nclose(back.pitch - entry.pitch, -10));
  });

  test("weighs the lean by its influence and reads any order alike", () => {
    const weighed = lean({ toward: heading(0), angle: 10, share: "hips" });
    assert.ok(nclose(weighed(0).pitch, entry.pitch, 1e-12));
    assert.ok(nclose(weighed((0.1 * phases.end) / 2).pitch - entry.pitch, 5));
    const ordered = lean({ toward: heading(30), angle: 12 });
    const seconds: readonly number[] = [0.05, contact, phases.end - 0.05];
    const forward = seconds.map(ordered);
    assert.deepEqual([...seconds].reverse().map(ordered).reverse(), forward);
  });

  test("carries the hips' floor point along the lean by its shift", () => {
    const shifted = lean({ toward: heading(0), angle: 4, share: "hips", shift: 0.05 })(contact);
    assert.ok(nclose(hips(shifted).z - hips(entry).z, 0.05) && nclose(hips(shifted).x - hips(entry).x, 0));
  });

  test("leans toward or away from a world target", () => {
    const target: IAutoMovieMotionHumanTrunkTarget = {
      type: "target",
      target: { type: "world", transform: { position: { x: 1, y: 1, z: hips(entry).z }, rotation: { x: 0, y: 0, z: 0, w: 1 } } },
    };
    assert.ok(nclose(lean({ toward: target, angle: 10, share: "hips" })(contact).roll - entry.roll, -10, 1e-3));
    assert.ok(nclose(lean({ toward: { ...target, away: true }, angle: 10, share: "hips" })(contact).roll - entry.roll, 10, 1e-3));
  });

  test("tips about the planted ankles, keeping the root's distance and sagittal plane", () => {
    const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(
        entry.limbs.leftLeg?.point ?? context.entry.feet.left.ankle,
        entry.limbs.rightLeg?.point ?? context.entry.feet.right.ankle,
      ),
      0.5,
    );
    const tipped = lean({ toward: heading(0), angle: 5, share: "ankles" })(contact);
    assert.ok(nclose(tipped.pitch - entry.pitch, 5, 1e-9));
    assert.ok(
      nclose(AutoMovieEngineVector3.distance(tipped.root, pivot), AutoMovieEngineVector3.distance(entry.root, pivot), 1e-9),
    );
    assert.ok(nclose(tipped.root.x, entry.root.x, 1e-9));
    // Both displayed feet stay planted.
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const feet = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    const [still, leaning] = [entry, tipped].map((posture) => feet.map(display(posture)));
    for (const foot of ["leftFoot", "rightFoot"] as const) {
      const index: number = AutoMovieEngineBoneIndex[foot];
      assert.ok(vclose(leaning![index]!.worldPosition, still![index]!.worldPosition, 1e-4));
    }
  });

  test("reports the spine's share defaults only when the spine takes part", () => {
    function keys(props: ILeanProps): string[] {
      return requireMotionValue(part(props)).defaults.map(
        (use: IAutoMovieMotionHumanDefault.IUse): string => use.key,
      );
    }
    assert.deepEqual(keys({ toward: heading(0), angle: 10 }), [
      "trunk.share.lumbar",
      "trunk.share.thoracic",
      "trunk.share.cervical",
    ]);
    assert.deepEqual(keys({ toward: heading(0), angle: 10, share: "hips" }), []);
  });

  test("opens its track by the led influence and reports the lead it read", () => {
    // How far the lead opens it is prepareHumanTrunkLedInfluence's.
    const waiting: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      delay: 0.8,
      approach: 0.6,
      hold: 0.5,
      release: 0.4,
    }));
    const approach: number = waiting.time("approach");
    const props = { phases: waiting, start: "approach", end: "end", toward: heading(0), angle: 10, share: "hips" } as const;
    const skilled: IAutoMovieMotionHumanActionContext = { ...context, skill: resolveHumanSkill({ type: "level", level: "novice" }, "unit") };
    const led: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareAuthoredHumanTrunkLean(skilled, { ...props, prepares: "approach" }));
    const lead: number = AutoMovieMotionHumanVariation.anticipation(skilled, {}).posture;
    assert.ok(nclose(led.tracks[0]!.start, approach - lead, 1e-12));
    assert.deepEqual(led.variations.map((v) => v.value), [lead]);
    const plain: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareAuthoredHumanTrunkLean(context, props));
    assert.deepEqual([plain.tracks[0]!.start, plain.variations], [approach, []]);
  });

  test("refuses a direction without an angle and a lean with neither nor goals", () => {
    assert.equal(readMotionFinding(part({ toward: heading(0) })).axis, "angle");
    assert.equal(readMotionFinding(part({ angle: 10 })).axis, "toward");
    assert.equal(readMotionFinding(part({})).axis, "toward");
  });
});
