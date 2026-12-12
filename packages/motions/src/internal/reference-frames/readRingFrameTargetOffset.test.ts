import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetOffset,
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { ORIGIN } from "./ORIGIN";
import { readRingFrameTargetOffset } from "./readRingFrameTargetOffset";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const CENTRE: IAutoMovieMotionFrameTarget = { type: "world", transform: ORIGIN };

/** A context whose props are never read: the ring states its own radius. */
const UNREAD: Pick<IAutoMovieMotionHumanActionContext, "prop"> = {
  prop: (): never => {
    throw new Error("A ring with its own radius reads no prop");
  },
};

test("places the point at its share of a turn around the centre, on the radius", () => {
  for (const [share, x, z] of [
    [0, 2, 0],
    [0.25, 0, 2],
    [0.5, -2, 0],
  ] as const) {
    const offset: IAutoMovieMotionFrameTargetOffset = requireMotionValue(readRingFrameTargetOffset(UNREAD, {
      type: "ring",
      of: CENTRE,
      share,
      radius: 2,
    }));
    assert.equal(offset.type, "offset");
    assert.equal(offset.of, CENTRE);
    const { position } = offset.transform;
    assert.ok(Math.abs(position.x - x) < 1e-12 && position.y === 0 && Math.abs(position.z - z) < 1e-12, `${share}`);
  }
});

test("refuses a share outside one turn or a ring with no radius", () => {
  for (const share of [-0.1, 1.5]) {
    const offset: ReturnType<typeof readRingFrameTargetOffset> =
      readRingFrameTargetOffset(UNREAD, { type: "ring", of: CENTRE, share, radius: 1 });
    assert.equal(offset.success, false);
    assert.equal(offset.errors[0]?.axis, "target.share");
  }
  // A world centre names no aperture, so the radius falls to zero.
  const offset: ReturnType<typeof readRingFrameTargetOffset> =
    readRingFrameTargetOffset(UNREAD, { type: "ring", of: CENTRE, share: 0.5 });
  assert.equal(offset.success, false);
  assert.equal(offset.errors[0]?.axis, "target.radius");
});
