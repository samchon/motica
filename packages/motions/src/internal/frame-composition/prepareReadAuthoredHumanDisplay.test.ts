import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPhases,
} from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { preparedCurve } from "../test/motions/preparedCurve";
import { preparedMotion } from "../test/motions/preparedMotion";
import { HumanPerformanceState } from "../performance-state/HumanPerformanceState";
import { prepareReadHumanBones } from "./prepareReadHumanBones";
import { prepareReadHumanFrame } from "./prepareReadHumanFrame";
import { prepareReadSettledHumanPose } from "./prepareReadSettledHumanPose";

describe("prepareReadAuthoredHumanDisplay", () => {
  test("prepares a still action's held pose once and runs zero evaluations during playback", async () => {
    const body = await humanFixtureBody("m-average");
    const stand: IAutoMovieMotionHumanPlaying = {
      name: "stand",
      params: { sway: 0 },
      template(context: IAutoMovieMotionHumanActionContext) {
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "held", length: 2, fixed: true, event: false }],
        }));
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: AutoMovieMotionHumanBase.entered(context, { phases }),
          parts: [],
        }));
      },
    };
    const state = new HumanPerformanceState({
      seed: "held-still-guard",
      performers: [
        {
          subject: "actor",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject("actor").play(stand).node,
    });
    const person: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
    const segment: IAutoMovieMotionHumanSegment = person.segments[0]!;
    const originalRead = segment.composed.read;
    let reads: number = 0;
    segment.composed = {
      ...segment.composed,
      read(t, channels, near, entering) {
        ++reads;
        return originalRead(t, channels, near, entering);
      },
    };
    const reference = prepareReadHumanFrame(person);
    const expected: IAutoMoviePose = reference(0.5).pose;
    reads = 0;

    // Preparation evaluates the certified held opening once.
    const pose = prepareReadSettledHumanPose(person);
    assert.equal(reads, 1);

    // Forward, reverse, shuffled and post-end held reads trigger zero evaluations.
    const heldInstants: readonly number[] = [
      0.1, 0.5, 1.0, 1.5, 1.9, 2.0, 2.5, 3.0, 1.5, 0.25, 2.75, 0.5,
    ];
    for (const time of heldInstants) {
      const sample: IAutoMoviePose = pose(time);
      assert.deepEqual(sample, expected);
    }
    assert.equal(reads, 1);

    // Caller mutation on one returned pose never leaks into subsequent reads.
    const first: IAutoMoviePose = pose(0.5);
    first.root!.translation.x = 999;
    if (first.joints[0] !== undefined) first.joints[0].flexion = 999;
    first.joints.push({ bone: "hips", flexion: 999, abduction: null, twist: null });
    assert.deepEqual(pose(0.5), expected);
    assert.equal(reads, 1);
  });

  test("prepares a moving action's post-end held bones once while keeping moving seconds live", async () => {
    const body = await humanFixtureBody("m-average");
    const slide: IAutoMovieMotionHumanPlaying = {
      name: "slide",
      params: { sway: 0 },
      template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
        const end: number = 1;
        const { translation, rotation } = context.entry.pose.root!;
        return {
          ...preparedMotion.of([
            {
              type: "root",
              start: 0,
              end,
              position: preparedCurve.line(
                end,
                [translation.x, translation.y, translation.z],
                [translation.x + 1, translation.y, translation.z],
              ),
              rotation: {
                times: [0, end],
                width: 4,
                degree: 0,
                coefficients: [0, 0, 0],
                origins: [rotation.x, rotation.y, rotation.z, rotation.w],
              },
            },
          ]),
          end,
        };
      },
    };
    const input: IAutoMovieMotionHumanPerformance.IInput = {
      seed: "held-moving-guard",
      performers: [
        {
          subject: "actor",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject("actor").play(slide).node,
    };
    const state = new HumanPerformanceState(input);
    const person: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
    const live = prepareReadHumanFrame(person);
    let boneResolutions: number = 0;
    const resolve = body.poseResolution.prepareBones(["hips", "head"]);
    const counted = (pose: IAutoMoviePose): IAutoMovieResolvedBones => {
      ++boneResolutions;
      return resolve.map(pose);
    };

    // Preparation evaluates the post-end clamped instant (t = 1) once.
    const bones = prepareReadHumanBones(person, ["hips", "head"], counted);
    assert.equal(boneResolutions, 1);

    // Repeated post-end reads reuse the prepared held sample with zero resolutions.
    const atEnd: IAutoMovieResolvedBones = resolve.map(live(1).pose);
    for (const time of [1.25, 2.0, 5.0, 1.5, 3.0]) {
      const sample: IAutoMovieResolvedBones = bones(time);
      assert.deepEqual(sample, atEnd);
      // Caller mutation isolation on bone vectors.
      sample[AutoMovieEngineBoneIndex.hips]!.worldPosition.x = -999;
    }
    assert.equal(boneResolutions, 1);
    assert.deepEqual(bones(2.0), atEnd);
    assert.equal(boneResolutions, 1);

    // Moving instants inside [0, 1) evaluate live and match the full display.
    const moving: IAutoMovieResolvedBones = bones(0.5);
    assert.equal(boneResolutions, 2);
    assert.deepEqual(moving, resolve.map(live(0.5).pose));
  });

  test("prepares idle standing poses once when a performer has no actions", async () => {
    const body = await humanFixtureBody("m-average");
    const state = new HumanPerformanceState({
      seed: "held-idle-guard",
      performers: [
        {
          subject: "idle",
          body,
          at: { x: 2, y: 0, z: 1 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: { type: "sequence", parts: [] },
    });
    const person: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
    let boneResolutions: number = 0;
    const resolve = body.poseResolution.prepareBones(["hips"]);
    const counted = (pose: IAutoMoviePose): IAutoMovieResolvedBones => {
      ++boneResolutions;
      return resolve.map(pose);
    };
    const bones = prepareReadHumanBones(person, ["hips"], counted);
    assert.equal(boneResolutions, 1);
    const expected: IAutoMovieResolvedBones = resolve.map(person.standing);
    for (const time of [0, 0.5, 1, 2, 0.25]) {
      assert.deepEqual(bones(time), expected);
    }
    assert.equal(boneResolutions, 1);
  });
});
