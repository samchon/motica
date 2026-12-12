import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  IAutoMovieContactReceipt,
  IAutoMoviePhysicalImpulseEvent,
} from "@automovie/interface";

import { prepareLivePhysicalPlaybackBreaks } from "./prepareLivePhysicalPlaybackBreaks";

// The breaks contract's cases run over this reader at the contract's owner,
// `prepareCompletedPhysicalPlaybackBreaks.test.ts`.
describe("prepareLivePhysicalPlaybackBreaks", () => {
  it("reads receipts a running simulation appends after preparation", () => {
    const contacts: IAutoMovieContactReceipt[] = [receipt(0.2, 0.3)];
    const impulses: IAutoMoviePhysicalImpulseEvent[] = [];
    const live = prepareLivePhysicalPlaybackBreaks(contacts, impulses, 10);
    contacts.push(receipt(0.5, 0.5));
    impulses.push({ body: "ball", time: 0.7 });
    assert.equal(live(4)("ball", "root"), true);
    assert.equal(live(7)("ball", "tip"), true);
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
