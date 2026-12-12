import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  IAutoMovieContactReceipt,
  IAutoMoviePhysicalImpulseEvent,
} from "@automovie/interface";

import { prepareCompletedPhysicalPlaybackBreaks } from "./prepareCompletedPhysicalPlaybackBreaks";
import { prepareLivePhysicalPlaybackBreaks } from "./prepareLivePhysicalPlaybackBreaks";

// The completed playback's breaks are the contract a running simulation's
// live reader keeps step by step, so each contract case runs once over both.
describe.each([
  ["prepareCompletedPhysicalPlaybackBreaks", prepareCompletedPhysicalPlaybackBreaks],
  [
    "prepareLivePhysicalPlaybackBreaks",
    (
      contacts: readonly IAutoMovieContactReceipt[],
      impulses: readonly IAutoMoviePhysicalImpulseEvent[],
      rate: number,
    ): ReturnType<typeof prepareCompletedPhysicalPlaybackBreaks> => {
      const live = prepareLivePhysicalPlaybackBreaks(contacts, impulses, rate);
      return (body: string, bone: string) => (step: number): boolean =>
        live(step)(body, bone);
    },
  ],
] as const)("%s", (_: string, prepare: typeof prepareCompletedPhysicalPlaybackBreaks) => {
  // At 10 Hz the contact 0.2..0.3 stamps the frames closing intervals 1 and
  // 2, and the impulse at 0.3 strikes its body's interval 3.
  it("breaks the contact's two bones and the struck body at their steps", () => {
    const breaks = prepare(
      [receipt(0.2, 0.3)],
      [{ body: "box", time: 0.3 }],
      10,
    );
    for (const [body, bone, expected] of [
      ["ball", "root", [false, true, true, false, false]],
      ["ball", "tip", [false, false, false, false, false]],
      ["floor", "floor", [false, true, true, false, false]],
      ["box", "side", [false, false, false, true, false]],
    ] as const)
      assert.deepEqual([0, 1, 2, 3, 4].map(breaks(body, bone)), expected);
  });

  it("merges overlapping episodes of one bone", () => {
    const breaks = prepare([receipt(0.4, 0.6), receipt(0.2, 0.5)], [], 10);
    assert.deepEqual(
      [0, 1, 2, 3, 4, 5, 6].map(breaks("ball", "root")),
      [false, true, true, true, true, true, false],
    );
  });
});

describe("prepareCompletedPhysicalPlaybackBreaks", () => {
  it("indexes the receipts it was given and ignores later ones", () => {
    const contacts: IAutoMovieContactReceipt[] = [receipt(0.2, 0.3)];
    const completed = prepareCompletedPhysicalPlaybackBreaks(contacts, [], 10);
    contacts.push(receipt(0.5, 0.5));
    assert.equal(completed("ball", "root")(4), false);
  });
});

function receipt(start: number, end: number): IAutoMovieContactReceipt {
  return {
    id: "ball-floor",
    source: "solver",
    start,
    end,
    a: { body: "ball", bone: "root", shape: "ball", material: "solid" },
    b: { body: "floor", bone: "floor", shape: "floor", material: "floor" },
    point: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
    impulse: 0,
    separation: 0,
    compression: 0,
    samples: [],
  };
}
