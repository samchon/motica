import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPhases,
} from "../../../index";

import type { IPackedHumanDisplay } from "./IPackedHumanDisplay";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { standingPerformanceState } from "../../test/motions/standingPerformanceState";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { preparedCurve } from "../../test/motions/preparedCurve";
import { preparedMotion } from "../../test/motions/preparedMotion";
import { HumanPerformanceState } from "../../performance-state/HumanPerformanceState";
import { PACKED_HUMAN_DISPLAY_STRIDE } from "./PACKED_HUMAN_DISPLAY_STRIDE";
import { prepareHumanDisplayBatch } from "./prepareHumanDisplayBatch";
import { prepareHumanPerformanceDisplay } from "./prepareHumanPerformanceDisplay";
import { preparePackedHumanDisplay } from "./preparePackedHumanDisplay";

const BODY_ORDER: readonly AutoMovieHumanoidBone[] = [
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  "leftUpperArm",
  "leftLowerArm",
  "leftHand",
  "rightUpperArm",
  "rightLowerArm",
  "rightHand",
  "leftUpperLeg",
  "leftLowerLeg",
  "leftFoot",
  "rightUpperLeg",
  "rightLowerLeg",
  "rightFoot",
];

describe("preparePackedHumanDisplay", () => {
  test("packs only realized rows when a performer is absent", async (): Promise<void> => {
    const { state }: standingPerformanceState.IResult = await standingPerformanceState();
    const packed: ReturnType<typeof preparePackedHumanDisplay> =
      preparePackedHumanDisplay(state, state.end, {
        people: [
          { subject: "missing", order: BODY_ORDER },
          { subject: "actor", order: ["hips"] },
        ],
        rate: 24,
        start: 0,
        frames: 3,
      });
    assert.ok(!packed.success && packed.value !== null);
    assert.equal(packed.errors.length, 1);
    assert.equal(packed.errors[0]?.axis, "performer");
    assert.equal(packed.errors[0]?.value, "missing");
    assert.equal(packed.value.tracks.length, 1);
    assert.equal(packed.value.tracks[0]?.subject, "actor");
    assert.equal(packed.value.bytes, 3 * 2 * PACKED_HUMAN_DISPLAY_STRIDE * 8);
  });

  test("matches live display rows bit-for-bit across moving and held actors with shutter offsets", async () => {
    const body = await humanFixtureBody("m-average");
    const slide: IAutoMovieMotionHumanPlaying = {
      name: "slide",
      params: {},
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
                [translation.x + 2, translation.y, translation.z + 1],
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
    const stand: IAutoMovieMotionHumanPlaying = {
      name: "stand",
      params: {},
      template(context: IAutoMovieMotionHumanActionContext) {
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "held", length: 1, fixed: true, event: false }],
        }));
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: AutoMovieMotionHumanBase.entered(context, { phases }),
          parts: [],
        }));
      },
    };
    const performers: IAutoMovieMotionHumanPerformer[] = [
      {
        subject: "mover",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
      {
        subject: "still",
        body,
        at: { x: 3, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
    ];
    const state = new HumanPerformanceState({
      seed: "packed-display-exact",
      performers,
      composition: {
        type: "parallel",
        parts: [
          AutoMovieMotionHumanChain.subject("mover").play(slide).node,
          AutoMovieMotionHumanChain.subject("still").play(stand).node,
        ],
      },
    });
    const rate: number = 24;
    const frames: number = 13;
    const offsets: readonly number[] = [0, 0.5];
    const packed: IPackedHumanDisplay = requireMotionValue(preparePackedHumanDisplay(state, state.end, {
      people: [
        { subject: "mover", order: BODY_ORDER },
        { subject: "still", order: BODY_ORDER },
      ],
      rate,
      start: 0,
      frames,
      offsets,
    }));
    assert.equal(packed.tracks.length, 2);
    const expectedBytes: number =
      2 * frames * offsets.length * (BODY_ORDER.length + 1) * PACKED_HUMAN_DISPLAY_STRIDE * 8;
    assert.equal(packed.bytes, expectedBytes);

    const live: IAutoMovieMotionHumanPerformance.IDisplayReader = requireMotionValue(prepareHumanDisplayBatch(
      state,
      state.end,
      {
        people: [
          { subject: "mover", pose: true, bones: BODY_ORDER },
          { subject: "still", pose: true, bones: BODY_ORDER },
        ],
      },
      (): undefined => undefined,
    ));
    const rowsPerSample: number = BODY_ORDER.length + 1;
    for (let f: number = 0; f < frames; ++f) {
      for (let s: number = 0; s < offsets.length; ++s) {
        const t: number = (f + offsets[s]!) / rate;
        const expected = live(t);
        for (let p: number = 0; p < 2; ++p) {
          const track = packed.tracks[p]!;
          const frame = expected.people[p]!;
          const sampleBase: number =
            (f * offsets.length + s) * rowsPerSample * PACKED_HUMAN_DISPLAY_STRIDE;
          for (let b: number = 0; b < BODY_ORDER.length; ++b) {
            const bone = frame.bones![AutoMovieEngineBoneIndex[BODY_ORDER[b]!]]!;
            const base: number = sampleBase + b * PACKED_HUMAN_DISPLAY_STRIDE;
            assert.equal(track.values[base], bone.worldPosition.x);
            assert.equal(track.values[base + 1], bone.worldPosition.y);
            assert.equal(track.values[base + 2], bone.worldPosition.z);
            assert.equal(track.values[base + 3], 0);
            assert.equal(track.values[base + 4], bone.worldRotation.x);
            assert.equal(track.values[base + 5], bone.worldRotation.y);
            assert.equal(track.values[base + 6], bone.worldRotation.z);
            assert.equal(track.values[base + 7], bone.worldRotation.w);
          }
          const root = frame.pose!.root!;
          const rootBase: number =
            sampleBase + BODY_ORDER.length * PACKED_HUMAN_DISPLAY_STRIDE;
          assert.equal(track.values[rootBase], root.translation.x);
          assert.equal(track.values[rootBase + 1], root.translation.y);
          assert.equal(track.values[rootBase + 2], root.translation.z);
          assert.equal(track.values[rootBase + 3], frame.pose!.compression ?? 0);
          assert.equal(track.values[rootBase + 4], root.rotation.x);
          assert.equal(track.values[rootBase + 5], root.rotation.y);
          assert.equal(track.values[rootBase + 6], root.rotation.z);
          assert.equal(track.values[rootBase + 7], root.rotation.w);
        }
      }
    }
  });

  test("evaluates a still actor once across 24 prepared frames and supports float32 packing", async () => {
    const body = await humanFixtureBody("m-average");
    const stand: IAutoMovieMotionHumanPlaying = {
      name: "stand",
      params: {},
      template(context: IAutoMovieMotionHumanActionContext) {
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "held", length: 1, fixed: true, event: false }],
        }));
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: AutoMovieMotionHumanBase.entered(context, { phases }),
          parts: [],
        }));
      },
    };
    const state = new HumanPerformanceState({
      seed: "packed-display-guard",
      performers: [
        {
          subject: "still",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      composition: AutoMovieMotionHumanChain.subject("still").play(stand).node,
    });
    const person = state.people[0]!;
    const segment = person.segments[0]!;
    const originalRead = segment.composed.read;
    let reads: number = 0;
    segment.composed = {
      ...segment.composed,
      read(t, channels, near, entering) {
        ++reads;
        return originalRead(t, channels, near, entering);
      },
    };

    const packed: IPackedHumanDisplay = requireMotionValue(preparePackedHumanDisplay(state, state.end, {
      people: [{ subject: "still", order: BODY_ORDER }],
      rate: 24,
      start: 0,
      frames: 24,
      precision: "float32",
    }));
    // One held-pose read during preparation plus t = 0 (non-held boundary).
    assert.ok(reads <= 2, `expected <= 2 reads for 24 still frames, got ${reads}`);
    assert.ok(packed.tracks[0]!.values instanceof Float32Array);
    assert.equal(
      packed.bytes,
      24 * (BODY_ORDER.length + 1) * PACKED_HUMAN_DISPLAY_STRIDE * 4,
    );

    // Also verify prepareHumanPerformanceDisplay with demand.instants does 0 live reads on playback.
    const instants: readonly number[] = Array.from({ length: 24 }, (_, i) => i / 24);
    const prepared = prepareHumanPerformanceDisplay(
      state,
      state.end,
      { people: [{ subject: "still", bones: BODY_ORDER }], instants },
      () => undefined,
    );
    assert.equal(prepared.success, true);
    if (!prepared.success) return;
    const afterPrepare: number = reads;
    for (const time of [...instants, ...[...instants].reverse()]) {
      prepared.value(time);
    }
    assert.equal(reads, afterPrepare);
  });
});
