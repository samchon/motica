import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieClip, IAutoMovieTrack } from "@automovie/interface";

import { prepareClipSequence } from "./prepareClipSequence";
import { prepareTracks } from "./prepareTracks";

function translation(node: string, times: number[]): IAutoMovieTrack {
  return {
    channel: { kind: "node", node, path: "translation" },
    interpolation: "linear",
    times,
    values: times.flatMap((time) => [time, 0, 0]),
  };
}

function clip(id: string, tracks: IAutoMovieTrack[]): IAutoMovieClip {
  return { id, name: null, duration: 4, loop: "none", tracks };
}

describe("prepareClipSequence", () => {
  // "cart" is keyed by both clips, the later one from 2 s; "dog" only by the first.
  const clips = [
    clip("walk", [translation("cart", [0, 4]), translation("dog", [1, 3])]),
    clip("stop", [translation("cart", [2, 4]), translation("bird", [0, 1])]),
  ];
  const sequence = prepareClipSequence(clips);

  test("lists each channel once in first-seen order and admits every clip", () => {
    const own = clips.map((clip) => prepareTracks(clip));
    assert.deepEqual(sequence.keys, [own[0]!.keys[0], own[0]!.keys[1], own[1]!.keys[1]]);
    assert.equal(sequence.clips.length, 2);
    assert.equal(sequence.select.length, 3);
  });

  test("selects each channel's latest started track", () => {
    const ordinals = sequence.shared ? [] : undefined;
    const pick = (channel: number, t: number) => {
      const winner = sequence.select[channel]!(t, ordinals === undefined ? undefined : []);
      return winner === undefined ? undefined : [winner.clip, winner.track.start];
    };
    assert.deepEqual(pick(0, 1), [0, 0]);
    assert.deepEqual(pick(0, 2), [1, 2]);
    assert.deepEqual(pick(0, 3.5), [1, 2]);
    assert.deepEqual(pick(1, 0.5), undefined);
    assert.deepEqual(pick(1, 2), [0, 1]);
    assert.deepEqual(pick(2, 0), [1, 0]);
  });

  test("binds equal key times across clips to one sequence clock (#4697)", () => {
    const shared = prepareClipSequence([
      clip("a", [translation("cart", [0, 1, 2, 3]), translation("dog", [0, 0.5, 3])]),
      clip("b", [translation("cow", [0, 0.5, 2.5]), translation("bird", [0, 1, 2, 3])]),
    ]);
    assert.deepEqual(shared.clocks, [[0, 1], [2, 0]]);
    // Two-key tracks need no search and bind no clock.
    assert.deepEqual(sequence.clocks, [[], []]);
  });

  test("refuses a malformed track in any clip at preparation", () => {
    assert.throws(() => prepareClipSequence([clips[0]!, clip("bad", [{ ...translation("cart", [0, 1]), values: [0] }])]));
  });
});
