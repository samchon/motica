import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { IPhysicalPlaybackLayout } from "./IPhysicalPlaybackLayout";
import { preparePhysicalPlaybackBodies } from "./preparePhysicalPlaybackBodies";

describe("preparePhysicalPlaybackBodies", () => {
  // Five frames at 2 Hz. Segment 0 holds frames 1..3 (omitting 2 and 3),
  // so it stores 3 records; segment 1 stores all 5; segment 2 shares body a.
  const layout: IPhysicalPlaybackLayout = {
    end: 2,
    rate: 2,
    segments: [
      { body: "a", bone: "root" },
      { body: "b", bone: "root" },
      { body: "a", bone: "tip" },
    ],
    held: [{ segment: 0, from: 1, to: 3 }],
    contacts: [],
    impulses: [],
  };
  const stored: number = 3 + 5 + 5;

  it("starts each segment's records after the ones its predecessors store", () => {
    const offset: number = 24;
    const view: CountedView = new CountedView(
      new ArrayBuffer(offset + stored * 13 * 8),
    );
    // Each record's position x is its global stored index.
    for (let index: number = 0; index < stored; index++) {
      view.setFloat64(offset + index * 13 * 8, index, true);
      view.setFloat64(offset + index * 13 * 8 + 6 * 8, 1, true);
    }
    const bodies = preparePhysicalPlaybackBodies(view, offset, layout);
    assert.deepEqual([...bodies.keys()], ["a", "b"]);
    assert.deepEqual([...bodies.get("a")!.keys()], ["root", "tip"]);
    assert.equal(view.reads, 13 * stored);

    const root = bodies.get("a")!.get("root")!;
    assert.deepEqual([0, 1, 2, 3, 4].map((f) => root(f, 0).position.x), [0, 1, 1, 1, 2]);
    assert.equal(bodies.get("b")!.get("root")!(0, 0).position.x, 3);
    assert.equal(bodies.get("b")!.get("root")!(4, 0).position.x, 7);
    assert.equal(bodies.get("a")!.get("tip")!(0, 0).position.x, 8);
    assert.equal(bodies.get("a")!.get("tip")!(4, 0).position.x, 12);
    assert.equal(view.reads, 13 * stored);
  });
});

/** A view that counts its Float64 loads. */
class CountedView extends DataView<ArrayBuffer> {
  public reads: number = 0;

  public override getFloat64(offset: number, littleEndian?: boolean): number {
    ++this.reads;
    return super.getFloat64(offset, littleEndian);
  }
}
