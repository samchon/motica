import { requireMotionValue } from "../../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepare } from "./prepare";
import type { IInstrumentDigit } from "./IInstrumentDigit";
import type { IInstrumentDigitFits } from "./IInstrumentDigitFits";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { readMotionFinding } from "../../test/motions/readMotionFinding";

const INDEX_TIP: IInstrumentDigit = { digit: "rightIndex", surface: "indexTip" };

async function stand(): Promise<IAutoMovieMotionHumanActionContext> {
  return motionActionContext(await humanFixtureBody("m-average"), {});
}

/** Where `surface` sits in the world at the entry, through the hand frame and its fitted offset. */
function sited(
  context: IAutoMovieMotionHumanActionContext,
  fits: IInstrumentDigitFits,
  pose: IAutoMoviePose,
  surface: IAutoMovieMotionHumanHand.DigitSurface,
): IAutoMovieVector3 {
  const hand: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "link", link: "rightHand" },
  })(0));
  return AutoMovieEngineVector3.add(
    hand.position,
    AutoMovieEngineQuaternion.rotateVector(hand.rotation, fits.offsets(pose).get(surface)!),
  );
}

test("reports the contact-point default, and the touch default once two digits must stay apart", async () => {
  const context: IAutoMovieMotionHumanActionContext = await stand();
  const keys = (digits: readonly IInstrumentDigit[]): string[] =>
    prepare(context, "right", digits).defaults.map(({ key }) => key);
  assert.deepEqual(keys([INDEX_TIP]), ["contact.point"]);
  // The tip and pad of one digit share its chain.
  assert.deepEqual(keys([INDEX_TIP, { digit: "rightIndex", surface: "indexPad" }]), ["contact.point"]);
  assert.deepEqual(keys([INDEX_TIP, { digit: "rightMiddle", surface: "middleTip" }]), ["contact.point", "contact.touch"]);
});

test("misses only a goal of the sensed surface farther than the contact point from it", async () => {
  const context: IAutoMovieMotionHumanActionContext = await stand();
  const fits: IInstrumentDigitFits = prepare(context, "right", [INDEX_TIP]);
  const pose: IAutoMoviePose = context.entry.pose;
  const tip: IAutoMovieVector3 = sited(context, fits, pose, "indexTip");
  const off = (dx: number): IAutoMovieVector3 => ({ ...tip, x: tip.x + dx });
  assert.deepEqual(fits.misses(pose, { rightIndex: { surface: "tip", point: tip } }), []);
  // Within the 1 mm contact point.
  assert.deepEqual(fits.misses(pose, { rightIndex: { surface: "tip", point: off(0.0005) } }), []);
  const [miss, ...rest] = fits.misses(pose, { rightIndex: { surface: "tip", point: off(0.05) } });
  assert.equal(rest.length, 0);
  assert.equal(miss?.digit, "rightIndex");
  assert.ok(Math.abs(miss!.distance - 0.05) < 1e-9 && Math.abs(miss!.delta.x - 0.05) < 1e-9);
  // A pad goal for a tip sensor, and a digit without a sensor, are not this fit's.
  assert.deepEqual(
    fits.misses(pose, { rightIndex: { surface: "pad", point: off(0.05) }, rightMiddle: { surface: "tip", point: off(0.05) } }),
    [],
  );
});

test("refuses a miss as a reach on the note's axis", async () => {
  const context: IAutoMovieMotionHumanActionContext = await stand();
  const fits: IInstrumentDigitFits = prepare(context, "right", [INDEX_TIP]);
  const pose: IAutoMoviePose = context.entry.pose;
  const tip: IAutoMovieVector3 = sited(context, fits, pose, "indexTip");
  assert.equal(fits.verify(pose, 1, { rightIndex: { surface: "tip", point: tip } }, (): string => "notes[3]").success, true);
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(fits.verify(
    pose, 1, { rightIndex: { surface: "tip", point: { ...tip, y: tip.y + 0.02 } } }, (): string => "notes[3]",
  ));
  assert.deepEqual([error.kind, error.axis], ["reach", "notes[3]"]);
});

test("fits a missed digit onto a goal its own curl reaches", async () => {
  const context: IAutoMovieMotionHumanActionContext = await stand();
  const fits: IInstrumentDigitFits = prepare(context, "right", [INDEX_TIP]);
  const pose: IAutoMoviePose = context.entry.pose;
  const curled: IAutoMoviePose = {
    ...pose,
    joints: pose.joints.map((joint) =>
      joint.bone === "rightIndexProximal" || joint.bone === "rightIndexIntermediate"
        ? { ...joint, flexion: (joint.flexion ?? 0) + 25 }
        : joint,
    ),
  };
  const goals = { rightIndex: { surface: "tip", point: sited(context, fits, curled, "indexTip") } } as const;
  const missed = fits.misses(pose, goals);
  assert.equal(missed.length, 1);
  assert.deepEqual(fits.misses(fits.preparePointFit()(pose, goals, missed), goals), []);
});
