import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieClip, IAutoMovieTrack } from "@automovie/interface";

import { prepareSampleClip } from "./prepareSampleClip";
import { prepareSampleClipSequence } from "./prepareSampleClipSequence";

describe("clip sequence authority", () => {
  test("reads clips on equal key times like their own samplers at equal and different folded times (#4697)", () => {
    const times: number[] = [0, 1, 2, 3];
    const clips: IAutoMovieClip[] = [
      clip("a", 3, "none", [
        slide("a", times, [0, 0, 0, 10, 0, 0, 20, 0, 0, 30, 0, 0]),
        slide("b", [0, 0.5, 3], [1, 0, 0, 2, 0, 0, 3, 0, 0]),
      ]),
      clip("c", 3, "repeat", [
        slide("c", times, [100, 0, 0, 110, 0, 0, 120, 0, 0, 130, 0, 0]),
      ]),
    ];
    const read = prepareSampleClipSequence(clips);
    const own = clips.map((clip) => prepareSampleClip(clip));
    // Both clips fold 1.5, 1 and 0 alike; 4.25 and 7.5 clamp one clip and
    // wrap the other on the same sequence clock.
    for (const t of [1.5, 1, 4.25, 1.5, 0, 3, 7.5, -0])
      assert.deepEqual(
        read.sample(t).map((channel) => channel?.value),
        [...own[0]!.sample(t), ...own[1]!.sample(t)].map(({ value }) => value),
      );
  });

  test("uses each channel's winning clip clock and isolates nested samples", () => {
    let nested: (number | undefined)[] | undefined;
    let onSlice: (() => void) | undefined;
    class ReentrantValues extends Array<number> {
      public override slice(start?: number, end?: number): number[] {
        onSlice?.();
        return super.slice(start, end);
      }
    }
    const aLate = new ReentrantValues();
    aLate.push(100, 0, 0, 110, 0, 0, 120, 0, 0);
    const read = prepareSampleClipSequence([
      clip("a-base", 3, "none", [slide("a", [0], [-0, 0, 0]), slide("c", [0.25], [20, 0, 0])]),
      clip("b-base", 3, "none", [slide("b", [-0], [1, 0, 0]), slide("d", [0.5], [60, 0, 0])]),
      clip("a-overwritten", 3, "none", [slide("a", [1], [30, 0, 0]), slide("c", [2.25], [70, 0, 0])]),
      clip("b-overwritten", 3, "none", [slide("b", [1], [40, 0, 0])]),
      clip("a-later", 3, "none", [slide("a", [1, 1.5, 2], aLate)]),
      clip("b-later", 2, "repeat", [slide("b", [1, 1.75], [200, 0, 0, 220, 0, 0])]),
    ]);
    const valuesAt = (t: number): (number | undefined)[] =>
      read.sample(t).map((channel) => channel?.value[0]);
    assert.deepEqual(read.keys, ["node:a:translation", "node:c:translation", "node:b:translation", "node:d:translation"]);

    for (const [t, expected] of [
      [2.25, [120, 70, 200, 60]],
      [1, [100, 20, 200, 60]],
      [Number.NaN, [undefined, undefined, undefined, undefined]],
      [-0, [-0, undefined, 1, undefined]],
      [2, [120, 20, 200, 60]],
      [-0.25, [undefined, undefined, undefined, undefined]],
      [0.75, [-0, 20, 1, 60]],
    ] as const)
      assert.deepEqual(valuesAt(t), expected);

    onSlice = (): void => {
      onSlice = undefined;
      nested = valuesAt(0);
    };
    assert.deepEqual(valuesAt(1.9), [110, 20, 220, 60]);
    assert.deepEqual(nested, [-0, undefined, 1, undefined]);
    assert.deepEqual(valuesAt(1.9), [110, 20, 220, 60]);
  });
});

function slide(node: string, times: number[], values: number[]): IAutoMovieTrack {
  return { channel: { kind: "node", node, path: "translation" }, interpolation: "step", times, values };
}

function clip(
  id: string,
  duration: number,
  loop: IAutoMovieClip["loop"],
  tracks: IAutoMovieTrack[],
): IAutoMovieClip {
  return { id, duration, name: null, tracks, loop };
}
