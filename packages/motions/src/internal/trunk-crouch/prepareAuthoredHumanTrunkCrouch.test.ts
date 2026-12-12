import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTrunk,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion } from "@automovie/engine";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareAuthoredHumanTrunkCrouch } from "./prepareAuthoredHumanTrunkCrouch";

type ICrouchProps = Omit<IAutoMovieMotionHumanTrunk.ICrouch<IAutoMovieMotionHumanPhases.Instant>, "phases" | "start" | "end">;

describe("prepareAuthoredHumanTrunkCrouch", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
    approach: 0.6,
    hold: 0.5,
    release: 0.4,
  }));
  function crouch(props: ICrouchProps): ReturnType<typeof prepareAuthoredHumanTrunkCrouch> {
    return prepareAuthoredHumanTrunkCrouch(context, { phases, start: "start", end: "end", ...props });
  }
  function refusal(props: ICrouchProps): ReturnType<typeof readMotionFinding> | null {
    const result: ReturnType<typeof crouch> = crouch(props);
    if (result.success) return null;
    assert.equal(result.value, null);
    return readMotionFinding(result);
  }

  test("refuses a negative metric depth or inclination and admits zero", () => {
    const depth: ReturnType<typeof refusal> = refusal({ depth: -0.01, pitch: 0 });
    assert.equal(depth?.axis, "depth");
    assert.equal(depth?.value, -0.01);
    const pitch: ReturnType<typeof refusal> = refusal({ depth: 0.1, pitch: -1 });
    assert.equal(pitch?.axis, "pitch");
    assert.equal(pitch?.value, -1);
    assert.equal(refusal({ depth: 0, pitch: 0 }), null);
  });

  test("refuses a knee depth with a travel back, which places the hips by the legs alone", () => {
    assert.equal(refusal({ depth: { type: "knee", degrees: 60 }, pitch: 0, back: 0.05 })?.axis, "back");
  });

  test("holds a metre-depth crouch after its rise on an entered standing base", (): void => {
    const rise: number = phases.time("contact");
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(
      crouch({ depth: 0.1, pitch: 7, rise, fall: 0 }),
    );
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(
        body,
        requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: AutoMovieMotionHumanBase.entered(context, { phases, standing: true }),
          parts: [part],
        })),
      );
    function hipHeight(seconds: number): number {
      const posture: ReturnType<typeof read> = read(seconds, [], undefined, context.entry.posture);
      const offset: ReturnType<typeof AutoMovieEngineQuaternion.rotateVector> =
        AutoMovieEngineQuaternion.rotateVector(
          humanPostureHeading(posture),
          body.rest[AutoMovieEngineBoneIndex.hips]!,
        );
      return posture.root.y + offset.y;
    }
    const descent: number = hipHeight(0) - hipHeight((rise + phases.end) / 2);
    assert.ok(Math.abs(descent - 0.1) <= 1e-9, `hip descent ${descent} m`);
  });

  test("keeps the leg tracks of the planted legs only", () => {
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(crouch({ depth: 0.15, pitch: 10, legs: ["left"] }));
    const limbs: readonly string[] = part.tracks.flatMap((track) => (track.type === "limb" ? [track.limb] : []));
    assert.ok(limbs.includes("leftLeg"));
    assert.ok(!limbs.includes("rightLeg"));
  });

  test("publishes a metric crouch's planted feet as ground plants over the influence window", () => {
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(crouch({ depth: 0.15, pitch: 0, legs: ["left"] }));
    const parts: readonly string[] = part.contacts.map((contact) => contact.part);
    // The default context plants both feet on the ground; only the crouch's leg is published.
    assert.deepEqual(parts, ["leftFoot"]);
    for (const contact of part.contacts) assert.ok(0 <= contact.start && contact.start < contact.end && contact.end <= 1);
  });

  test("publishes a knee depth's planted feet as plants over the influence window too", () => {
    // A knee depth writes both leg tracks, which release the stand's plants;
    // the crouch states them again, so the feet keep bearing (#4997).
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(crouch({ depth: { type: "knee", degrees: 60 }, pitch: 0 }));
    assert.deepEqual(part.contacts.map((contact) => contact.part).sort(), ["leftFoot", "rightFoot"]);
    for (const contact of part.contacts) assert.ok(0 <= contact.start && contact.start < contact.end && contact.end <= 1);
  });
});
