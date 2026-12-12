import { throwsError } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieJoinDialogueVisemes, IAutoMovieProductionDialogueLine, IAutoMovieProductionLipSyncJoin } from "@automovie/interface";

import { joinDialogueVisemes } from "./joinDialogueVisemes";
import type { IAutoMovieDialogueExpressionLayers, IAutoMovieDialogueVisemeCompilation, IAutoMovieExpression, IAutoMovieHumanVisemeWeights, IAutoMovieProductionViseme } from "@automovie/interface";
import { test12ValuesClose } from "../test/engine/test12ValuesClose";
import { sampleDialogueExpression } from "./sampleDialogueExpression";

const LINE: IAutoMovieProductionDialogueLine = { id: "l1", text: "map", language: "en", speaker: "ana", startFrame: 10, endFrame: 20 };

function unavailableJoin(compiled: IAutoMovieDialogueVisemeCompilation): IAutoMovieProductionLipSyncJoin.IUnavailable {
  const { join, timeline } = compiled;
  assert.ok(!join.success && join.value.type === "not-run");
  assert.equal(join.errors.length, 1);
  assert.equal(timeline, null);
  return join.value;
}

function props(overrides: Partial<IAutoMovieJoinDialogueVisemes.IProps>): IAutoMovieJoinDialogueVisemes.IProps {
  return {
    line: LINE,
    bindings: [{ speaker: "ana", actor: "actor-1" }],
    visemes: [
      { phoneme: "m", viseme: "PP", startSample: 2000, endSample: 4000 },
      { phoneme: "a", viseme: "aa", startSample: 4000, endSample: 8000 },
    ],
    sourceSampleRate: 48_000,
    fps: 24,
    ...overrides,
  };
}

function line(
  speaker: string | null = "narrator",
): IAutoMovieProductionDialogueLine {
  return {
    id: "line",
    text: "A line",
    language: "en",
    ...(speaker === null ? {} : { speaker }),
    startFrame: 10,
    endFrame: 20,
  };
}

const visemes: IAutoMovieProductionViseme[] = [
  { phoneme: "a", viseme: "aa", startSample: 4_000, endSample: 10_000 },
  { phoneme: "i", viseme: "I", startSample: 14_000, endSample: 18_000 },
];

const rates: { sourceSampleRate: number; fps: number } = {
  sourceSampleRate: 48_000,
  fps: 24,
};

function heaviest(weights: IAutoMovieHumanVisemeWeights): string {
  return Object.entries(weights).reduce(
    (best: [string, number], entry: [string, number | undefined]) =>
      (entry[1] ?? 0) > best[1] ? [entry[0], entry[1] ?? 0] : best,
    ["", -1],
  )[0];
}

describe("joinDialogueVisemes", (): void => {
  test("binds the unique speaker, starts at the first viseme and fills gaps between visemes with silence on the film clock", (): void => {
    // 2000 samples per frame at 24 fps from the line's frame 10.
    assert.deepEqual(joinDialogueVisemes(props({})), {
      join: { success: true, value: { type: "available", actor: "actor-1", timing: "emission", composition: "mouth-layer-over-authored-expression" } },
      timeline: {
        line: "l1",
        actor: "actor-1",
        ranges: [
          { startFrame: 11, endFrame: 12, viseme: "PP" },
          { startFrame: 12, endFrame: 14, viseme: "aa" },
        ],
      },
    });
    const gapped = joinDialogueVisemes(props({ visemes: [
      { phoneme: "m", viseme: "PP", startSample: 0, endSample: 2000 },
      { phoneme: "a", viseme: "aa", startSample: 4000, endSample: 6000 },
    ] }));
    assert.deepEqual(gapped.timeline!.ranges, [
      { startFrame: 10, endFrame: 11, viseme: "PP" },
      { startFrame: 11, endFrame: 12, viseme: "sil" },
      { startFrame: 12, endFrame: 13, viseme: "aa" },
    ]);
  });

  test("reports an undeclared, unbound or ambiguous speaker without a timeline", (): void => {
    const { speaker: _, ...unspoken } = LINE;
    assert.deepEqual(unavailableJoin(joinDialogueVisemes(props({ line: unspoken }))), { type: "not-run", reason: "speaker-not-declared" });
    assert.deepEqual(unavailableJoin(joinDialogueVisemes(props({ bindings: [] }))), { type: "not-run", reason: "speaker-actor-not-found" });
    assert.deepEqual(
      unavailableJoin(joinDialogueVisemes(props({ bindings: [{ speaker: "ana", actor: "a" }, { speaker: "ana", actor: "b" }] }))),
      { type: "not-run", reason: "speaker-actor-ambiguous" },
    );
  });

  test("refuses missing timing, a bad range or rate, and overlapping or overflowing visemes", (): void => {
    assert.throws((): unknown => joinDialogueVisemes(props({ visemes: [] })), /no viseme timing/);
    assert.throws((): unknown => joinDialogueVisemes(props({ fps: 0 })), /invalid range or rate/);
    assert.throws((): unknown => joinDialogueVisemes(props({ visemes: [
      { phoneme: "m", viseme: "PP", startSample: 0, endSample: 4000 },
      { phoneme: "a", viseme: "aa", startSample: 2000, endSample: 6000 },
    ] })), /viseme\[1\] is outside or overlaps/);
    assert.throws((): unknown => joinDialogueVisemes(props({ visemes: [
      { phoneme: "a", viseme: "aa", startSample: 0, endSample: 22_000 },
    ] })), /viseme\[0\] is outside or overlaps/);
  });

  test("supplied emission-frame visemes join explicitly, preserve gaps, and seek without history", (): void => {
    const compiled: IAutoMovieDialogueVisemeCompilation =
      joinDialogueVisemes({
        line: line(),
        bindings: [{ speaker: "narrator", actor: "actor" }],
        visemes,
        ...rates,
      });
    if (compiled.timeline === null)
      throw new Error("positive dialogue join unexpectedly produced no timeline");
    assert.deepEqual({
        join: compiled.join,
        ranges: compiled.timeline.ranges,
      }, {
        join: {
          success: true,
          value: {
            type: "available",
            actor: "actor",
            timing: "emission",
            composition: "mouth-layer-over-authored-expression",
          },
        },
        ranges: [
          { startFrame: 12, endFrame: 15, viseme: "aa" },
          { startFrame: 15, endFrame: 17, viseme: "sil" },
          { startFrame: 17, endFrame: 19, viseme: "I" },
        ],
      }, "an explicit speaker join creates a gap-free emission-clock timeline");

    const authored: IAutoMovieExpression = {
      preset: "sad",
      intensity: 0.75,
      blendshapes: null,
    };
    const active: IAutoMovieDialogueExpressionLayers =
      sampleDialogueExpression({
        timeline: compiled.timeline,
        frame: 13,
        fps: 24,
        authored,
      });
    const gapAfterSeek: IAutoMovieDialogueExpressionLayers =
      sampleDialogueExpression({
        timeline: compiled.timeline,
        frame: 16,
        fps: 24,
        authored,
      });
    const activeAgain: IAutoMovieDialogueExpressionLayers =
      sampleDialogueExpression({
        timeline: compiled.timeline,
        frame: 13,
        fps: 24,
        authored,
      });
    assert.ok(test12ValuesClose(authored, {
        preset: "sad",
        intensity: 0.75,
        blendshapes: null,
      }), "sampling leaves authored expression values unchanged");
    assert.ok(heaviest(active.mouth.visemes) === "aa" &&
        heaviest(gapAfterSeek.mouth.visemes) === "sil" &&
        JSON.stringify(activeAgain.mouth.visemes) ===
          JSON.stringify(active.mouth.visemes) &&
        active.authored === authored &&
        gapAfterSeek.authored === authored, "mouth-only sampling preserves authored emotion and arbitrary seek");

    assert.deepEqual({
        missingSpeaker: unavailableJoin(joinDialogueVisemes({
          line: line(null),
          bindings: [],
          visemes,
          ...rates,
        })),
        missingActor: unavailableJoin(joinDialogueVisemes({
          line: line(),
          bindings: [],
          visemes,
          ...rates,
        })),
        ambiguous: unavailableJoin(joinDialogueVisemes({
          line: line(),
          bindings: [
            { speaker: "narrator", actor: "one" },
            { speaker: "narrator", actor: "two" },
          ],
          visemes,
          ...rates,
        })),
      }, {
        missingSpeaker: { type: "not-run", reason: "speaker-not-declared" },
        missingActor: { type: "not-run", reason: "speaker-actor-not-found" },
        ambiguous: { type: "not-run", reason: "speaker-actor-ambiguous" },
      }, "missing and ambiguous speaker facts remain closed not-run outcomes");

    assert.deepEqual({
        absentTiming: throwsError(
          (): IAutoMovieDialogueVisemeCompilation =>
            joinDialogueVisemes({
              line: line(),
              bindings: [{ speaker: "narrator", actor: "actor" }],
              visemes: [],
              ...rates,
            }),
          "no viseme timing",
        ),
        overlap: throwsError(
          (): IAutoMovieDialogueVisemeCompilation =>
            joinDialogueVisemes({
              line: line(),
              bindings: [{ speaker: "narrator", actor: "actor" }],
              visemes: [
                {
                  phoneme: "a",
                  viseme: "aa",
                  startSample: 4_000,
                  endSample: 12_000,
                },
                {
                  phoneme: "i",
                  viseme: "I",
                  startSample: 10_000,
                  endSample: 16_000,
                },
              ],
              ...rates,
            }),
          "overlaps",
        ),
      }, { absentTiming: true, overlap: true }, "corrupt final timing and invalid sampling are refused");

    function joinWith(props: {
      line?: IAutoMovieProductionDialogueLine;
      visemes?: IAutoMovieProductionViseme[];
      actor?: string;
    }): IAutoMovieDialogueVisemeCompilation {
      return joinDialogueVisemes({
        line: props.line ?? line(),
        bindings: [
          {
            speaker: "narrator",
            actor: props.actor === undefined ? "actor" : props.actor,
          },
        ],
        visemes: props.visemes ?? visemes,
        ...rates,
      });
    }
    assert.deepEqual({
        negativeLineStart: throwsError(
          (): IAutoMovieDialogueVisemeCompilation =>
            joinWith({
              line: { ...line(), startFrame: -1 },
              visemes: [
                { phoneme: "a", viseme: "aa", startSample: 0, endSample: 2_000 },
              ],
            }),
          "invalid range",
        ),
        reversedLine: throwsError(
          (): IAutoMovieDialogueVisemeCompilation =>
            joinWith({ line: { ...line(), endFrame: 10 } }),
          "invalid range",
        ),
        negativeViseme: throwsError(
          (): IAutoMovieDialogueVisemeCompilation =>
            joinWith({
              visemes: [
                { phoneme: "a", viseme: "aa", startSample: -1, endSample: 2_000 },
              ],
            }),
          "outside or overlaps",
        ),
        emptyViseme: throwsError(
          (): IAutoMovieDialogueVisemeCompilation =>
            joinWith({
              visemes: [
                {
                  phoneme: "a",
                  viseme: "aa",
                  startSample: 4_000,
                  endSample: 4_000,
                },
              ],
            }),
          "outside or overlaps",
        ),
        beyondLine: throwsError(
          (): IAutoMovieDialogueVisemeCompilation =>
            joinWith({
              visemes: [
                {
                  phoneme: "a",
                  viseme: "aa",
                  startSample: 18_000,
                  endSample: 22_000,
                },
              ],
            }),
          "outside or overlaps",
        ),
      }, {
        negativeLineStart: true,
        reversedLine: true,
        negativeViseme: true,
        emptyViseme: true,
        beyondLine: true,
      }, "every malformed line and viseme boundary is refused at the join");
  });
});
