import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieCut,
  IAutoMovieMotionTake,
  IAutoMovieMotionTakeAnchor,
  IAutoMoviePreparePlaybackTimeline,
  IAutoMovieShot,
} from "@automovie/interface";

import {
  AutoMovieEngineEditorial,
  AutoMovieEngineMotionTake,
  AutoMovieEnginePlayback,
} from "../index";

/** Assert a failure escaped through the expected diagnostic boundary. */
function refuses(code: string, run: () => unknown): void {
  try {
    run();
  } catch (error) {
    assert.ok(error instanceof Error && error.message.startsWith(`${code}:`), code);
    return;
  }
  throw new Error(`Expected ${code}`);
}

function anchor(
  ...args: Parameters<typeof AutoMovieEngineMotionTake.resolveMotionTakeAnchor>
): IAutoMovieMotionTakeAnchor {
  const resolved: ReturnType<typeof AutoMovieEngineMotionTake.resolveMotionTakeAnchor> =
    AutoMovieEngineMotionTake.resolveMotionTakeAnchor(...args);
  assert(resolved.success);
  return resolved.value;
}

function refusesAnchor(
  code: string,
  resolved: ReturnType<typeof AutoMovieEngineMotionTake.resolveMotionTakeAnchor>,
): void {
  assert.equal(resolved.success, false);
  assert.equal(resolved.value, null);
  assert.ok(resolved.errors[0]?.reason.startsWith(code));
}

describe("AutoMovieEngineMotionTake.resolveMotionTakeAnchor", (): void => {
  /**
   * A versioned take binds one editable occurrence to exact output and source
   * seconds.
   *
   * Scenarios:
   *
   * 1. A numeric trim whose sum rounds outward shares exactly 0.3 source seconds
   *    with its retimed successor.
   * 2. A dissolve needs an explicit occurrence and maps both selected shots on their
   *    own clock.
   * 3. At sequence end only the outgoing side exists. At sequence start only the
   *    incoming side exists.
   * 4. Admission rejects bad versions, incidental payloads, and native restore.
   *    Verification rejects stale bytes and anchor coordinates.
   * 5. A source span too small to advance the global end does not own the left side
   *    of that endpoint.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify exact retimed seam ownership, overlap selection, start and end sides and malformed or stale versioned inputs.
   * @evidence contracts/development/testing.md#behavioral-verification The test prepares and queries a playback layout, resolves anchors and checks addresses and refusal. It varies occurrence, overlap and endpoint conditions and invokes separate admission and verification decisions.
   * @evidence contracts/development/testing.md#independent-expectations The authored retimed join shares source second 0.3, even when a numeric sum rounds outward. Each dissolve occurrence has its own source clock. The first and last sequence boundaries have only one supported side, and an unrepresentable output extension cannot own a preceding side.
   */
  test("a versioned take binds one editable occurrence to exact output and source seconds", (): void => {
    const shot: IAutoMovieShot = {
      id: "source",
      name: null,
      scene: "stage",
      camera: "wide",
      cameraMotion: null,
      duration: 2,
      performances: [],
      objectMotions: [],
    };
    const incoming: IAutoMovieShot = { ...shot, id: "incoming" };
    const cut: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        sequence: { id: "sequence", name: "Sequence" },
        fps: 24,
        entries: [
          {
            shot: shot.id,
            trim: { start: 0.1, duration: 0.2 },
            transition: null,
          },
          {
            shot: shot.id,
            trim: { start: 0.3, duration: 1 },
            playbackRate: 2,
            transition: null,
          },
          {
            shot: incoming.id,
            trim: null,
            transition: { kind: "crossDissolve", duration: 0.15 },
          },
        ],
        pacing: "Reach the next view.",
        continuity: "Keep the source seam.",
      },
      [shot, incoming],
    );
    if (!cut.success) throw new Error("the three-entry cut must pass");
    assert.ok(cut.value !== null);
    const layout: IAutoMoviePreparePlaybackTimeline.IResult =
      AutoMovieEnginePlayback.preparePlaybackTimeline(cut.value.sequence, [
        shot,
        incoming,
      ]);
    const before: IAutoMovieMotionTakeAnchor = anchor(
      cut.value.sequence,
      layout,
      {
        outputSeconds: 0.2,
        side: "before",
      },
    );
    const after: IAutoMovieMotionTakeAnchor = anchor(
      cut.value.sequence,
      layout,
      {
        outputSeconds: 0.2,
      },
    );
    assert.ok(before.entry === 0 &&
        after.entry === 1 &&
        before.sourceSeconds === 0.3 &&
        after.sourceSeconds === 0.3, "both sides share the exact source instant");

    const overlapSeconds: number = 0.575;
    refusesAnchor("take-side",
      AutoMovieEngineMotionTake.resolveMotionTakeAnchor(cut.value.sequence, layout, {
        outputSeconds: overlapSeconds,
        side: "unknown" as IAutoMovieMotionTakeAnchor["side"],
      }),
    );
    refusesAnchor("take-overlap",
      AutoMovieEngineMotionTake.resolveMotionTakeAnchor(cut.value.sequence, layout, {
        outputSeconds: overlapSeconds,
      }),
    );
    const outgoingOverlap: IAutoMovieMotionTakeAnchor = anchor(
      cut.value.sequence,
      layout,
      { outputSeconds: overlapSeconds, entry: 1 },
    );
    const incomingOverlap: IAutoMovieMotionTakeAnchor = anchor(
      cut.value.sequence,
      layout,
      { outputSeconds: overlapSeconds, entry: 2 },
    );
    assert.ok(outgoingOverlap.shot === shot.id &&
        incomingOverlap.shot === incoming.id &&
        nclose(outgoingOverlap.sourceSeconds, 1.05) &&
        nclose(incomingOverlap.sourceSeconds, 0.025), "overlap keeps both source clocks");
    refusesAnchor("take-entry",
      AutoMovieEngineMotionTake.resolveMotionTakeAnchor(cut.value.sequence, layout, {
        outputSeconds: overlapSeconds,
        entry: 0,
      }),
    );

    const end: IAutoMovieMotionTakeAnchor = anchor(
      cut.value.sequence,
      layout,
      { outputSeconds: cut.value.runtime, side: "before" },
    );
    assert.ok(end.sourceSeconds === 2, "sequence end is the exact source end");
    refusesAnchor("take-side",
      AutoMovieEngineMotionTake.resolveMotionTakeAnchor(cut.value.sequence, layout, {
        outputSeconds: 0,
        side: "before",
      }),
    );
    refusesAnchor("take-side",
      AutoMovieEngineMotionTake.resolveMotionTakeAnchor(cut.value.sequence, layout, {
        outputSeconds: cut.value.runtime,
      }),
    );

    const steady: IAutoMovieShot = { ...shot, duration: 1 };
    const tiny: IAutoMovieShot = { ...incoming, duration: Number.EPSILON / 4 };
    const collapsed: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        sequence: { id: "coincident", name: "Coincident" },
        fps: 24,
        entries: [steady, tiny].map((item: IAutoMovieShot) => ({
          shot: item.id,
          trim: null,
          transition: null,
        })),
        pacing: "Retain both authored source spans.",
        continuity: "Read the left side of the final output instant.",
      },
      [steady, tiny],
    );
    if (!collapsed.success) throw new Error("default-rate edit must pass");
    assert.ok(collapsed.value !== null);
    const collapsedLayout: IAutoMoviePreparePlaybackTimeline.IResult =
      AutoMovieEnginePlayback.preparePlaybackTimeline(collapsed.value.sequence, [
        steady,
        tiny,
      ]);
    const collapsedEnd: IAutoMovieMotionTakeAnchor = anchor(
      collapsed.value.sequence,
      collapsedLayout,
      { outputSeconds: 1, side: "before" },
    );
    assert.ok(collapsedLayout.timeline.entries[1]?.start === 1 &&
        collapsedLayout.timeline.runtime === 1 &&
        collapsedEnd.entry === 0 &&
        collapsedEnd.shot === steady.id &&
        collapsedEnd.sourceSeconds === 1, "left side skips a final occurrence with no representable output span");

    const take: IAutoMovieMotionTake = {
      version: 1,
      production: "stage",
      take: "first",
      replay: "authored",
      source: { module: "src/take.ts", export: "createMotionTakeSource" },
      anchor: before,
      provenance: {
        files: [{ path: "src/take.ts", sha256: "a".repeat(64) }],
        providers: [{ id: "motions", version: "1" }],
        seeds: [{ id: "performance", value: "seed" }],
      },
    };
    const admitted: IAutoMovieMotionTake = AutoMovieEngineMotionTake.admitMotionTake(
      JSON.parse(JSON.stringify(take)),
    );
    AutoMovieEngineMotionTake.verifyMotionTake(admitted, take);
    refuses("take-version", (): unknown =>
      AutoMovieEngineMotionTake.admitMotionTake({ ...take, version: 2 }),
    );
    refuses("take-replay", (): unknown =>
      AutoMovieEngineMotionTake.admitMotionTake({ ...take, replay: "native" }),
    );
    refuses("take-schema", (): unknown =>
      AutoMovieEngineMotionTake.admitMotionTake({ ...take, frames: [] }),
    );
    refuses("take-schema", (): unknown =>
      AutoMovieEngineMotionTake.admitMotionTake({
        ...take,
        source: { ...take.source, module: "src/COM1.ts" },
      }),
    );
    refuses("take-anchor", (): unknown =>
      AutoMovieEngineMotionTake.verifyMotionTake(admitted, {
        ...take,
        anchor: after,
      }),
    );
    refuses("take-provenance", (): unknown =>
      AutoMovieEngineMotionTake.verifyMotionTake(admitted, {
        ...take,
        provenance: {
          ...take.provenance,
          files: [{ path: take.source.module, sha256: "b".repeat(64) }],
        },
      }),
    );
  });
});
