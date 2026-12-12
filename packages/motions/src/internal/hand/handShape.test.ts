import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedMotion } from "../test/motions/preparedMotion";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { handShape } from "./handShape";

/** Rounding of a blend at weight 1, degrees. */
const EPSILON: number = 1e-6;

type Joints = IAutoMovieMotionHumanPosture["joints"];

/** Whether every joint of the expected table reads its three angles. */
function same(actual: Joints, expected: Joints): boolean {
  return (Object.keys(expected) as AutoMovieHumanoidBone[]).every(
    (bone: AutoMovieHumanoidBone): boolean =>
      [0, 1, 2].every((axis: number): boolean =>
        nclose(actual[bone]?.[axis] ?? 0, expected[bone]![axis]!, EPSILON),
      ),
  );
}

describe("handShape", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
    approach: 0.6,
    hold: 0.5,
    release: 0.4,
  }));
  const fist: Joints = HumanHandShape("right", "fist");
  const bones: readonly AutoMovieHumanoidBone[] = Object.keys(fist) as AutoMovieHumanoidBone[];
  const peak: number = phases.time("contact");

  /** The posture the part alone writes over the entry at a second. */
  function read(part: IAutoMovieMotionHumanPreparedPart): (time: number) => IAutoMovieMotionHumanPosture {
    const sample: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      })),
    );
    return (time: number): IAutoMovieMotionHumanPosture => sample(time, [], undefined, entry);
  }

  test("blends a shape in over its window, holds it and blends it out", (): void => {
    const windowed: IAutoMovieMotionHumanPreparedPart = requireMotionValue(handShape(context, {
      phases,
      side: "right",
      shape: "fist",
      start: "start",
      end: "end",
    }));
    // Exactly the hand's digit tracks over the window, and nothing else.
    assert.equal(windowed.tracks.length, bones.length);
    assert.equal(windowed.modifiers?.length ?? 0, 0);
    assert.deepEqual([windowed.events, windowed.claims, windowed.defaults], [[], [], []]);
    for (const bone of bones)
      assert.ok(
        windowed.tracks.some(
          (track: IAutoMovieMotionHumanPreparedTrack): boolean =>
            track.type === "joint" &&
            track.bone === bone &&
            nclose(track.start, phases.time("start")) &&
            nclose(track.end, phases.time("end")),
        ),
        bone,
      );

    const before: Joints = {};
    for (const bone of bones) before[bone] = entry.joints[bone] ?? [0, 0, 0];
    const write: ReturnType<typeof read> = read(windowed);
    // The influence is 0 outside its window and 1 on its plateau.
    assert.ok(same(write(phases.time("start")).joints, before));
    assert.ok(same(write(phases.end).joints, before));
    const plateau: IAutoMovieMotionHumanPosture = write(peak);
    assert.ok(same(plateau.joints, fist));
    assert.ok(same(write(peak).joints, plateau.joints));
  });

  test("holds a shape with no closing instant to the action's end", (): void => {
    const held: IAutoMovieMotionHumanPreparedPart = requireMotionValue(handShape(context, {
      phases,
      side: "right",
      shape: "fist",
      start: "start",
    }));
    for (const track of held.tracks) assert.ok(nclose(track.end, phases.end));
    assert.ok(same(read(held)(phases.end - 1e-6).joints, fist));
  });

  test("curls the four fingers and leaves the thumb and the shape's table", (): void => {
    const table: string = JSON.stringify(HumanHandShape("right", "relaxed"));
    const curled: IAutoMovieMotionHumanPosture = read(
      requireMotionValue(handShape(context, {
        phases,
        side: "right",
        shape: "relaxed",
        curl: 20,
        start: "start",
        end: "end",
      })),
    )(peak);
    const relaxed: Joints = HumanHandShape("right", "relaxed");
    for (const bone of Object.keys(relaxed) as AutoMovieHumanoidBone[]) {
      const [flexion, abduction, twist]: NonNullable<Joints[AutoMovieHumanoidBone]> = relaxed[bone]!;
      // A curl past the joint's range ends at its clamp.
      const want: IAutoMovieJointPose = body.projection.values(
        bone,
        flexion + (bone.includes("Thumb") ? 0 : 20),
        abduction,
        twist,
      );
      assert.ok(nclose(curled.joints[bone]![0], want.flexion ?? 0, EPSILON), bone);
    }
    assert.equal(JSON.stringify(HumanHandShape("right", "relaxed")), table);
  });

  test("gives the left hand the right one's shape, joint for joint", (): void => {
    const left: IAutoMovieMotionHumanPosture = read(
      requireMotionValue(handShape(context, {
        phases,
        side: "left",
        shape: "fist",
        start: "start",
        end: "end",
      })),
    )(peak);
    for (const bone of bones) {
      const mirror: AutoMovieHumanoidBone = bone.replace(/^right/, "left") as AutoMovieHumanoidBone;
      for (const axis of [0, 1, 2])
        assert.ok(nclose(left.joints[mirror]![axis]!, fist[bone]![axis]!, EPSILON), mirror);
    }
  });
});
