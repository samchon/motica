import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { humanFixtureBody } from "../../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../../test/motions/motionActionContext";
import type { Context } from "./Context";
import { strideWindows } from "./strideWindows";

describe("strideWindows", async () => {
  const body = await humanFixtureBody("m-average");

  function rideContext(tracks: Readonly<Record<string, readonly number[]>>): Context {
    return {
      ...motionActionContext(body, { on: "horse", duration: 4 }, { offset: 10 }),
      cue: (name: string): ReturnType<Context["cue"]> => ({
        success: true,
        value: (tracks[name] ?? []).map((time) => ({ name, time })),
      }),
    };
  }

  test("sorts non-overlapping gait tracks that share a boundary instant and binds phase and saddle rock readers", () => {
    const context = rideContext({
      canterTrack: [12, 13, 14],
      trotTrack: [10, 11, 12],
    });
    const result = strideWindows(
      context,
      {
        type: "sequence",
        tracks: [
          { cue: "canterTrack", gait: "canter", lead: "right" },
          { cue: "trotTrack", gait: "trot" },
        ],
      },
      4,
    );
    assert(result.success);
    const windows = result.value;

    assert.equal(windows.length, 2);
    assert.deepEqual(windows[0]!.times, [0, 1, 2]);
    assert.equal(windows[0]!.gait, "trot");
    assert.deepEqual(windows[1]!.times, [2, 3, 4]);
    assert.equal(windows[1]!.gait, "canter");
    assert.ok(nclose(windows[0]!.phaseAt(0.5), 0.5, 1e-12));
    assert.deepEqual(strideWindows(context, undefined, 4), { success: true, value: [] });
  });

  test("refuses empty sequences, tracks outside the ride, and overlapping touchdown windows", () => {
    const context = rideContext({
      first: [10, 12.5],
      second: [12, 14],
      outside: [15, 16],
    });

    const empty = strideWindows(context, { type: "sequence", tracks: [] }, 4);
    assert(!empty.success);
    assert.equal(empty.value, null);
    assert.equal(empty.errors[0]?.axis, "equestrian.stride");
    const outside = strideWindows(context, { type: "track", cue: "outside", gait: "walk" }, 4);
    assert(!outside.success);
    assert.equal(outside.value, null);
    assert.equal(outside.errors[0]?.axis, "equestrian.stride.cue");
    const overlapping = strideWindows(
          context,
          {
            type: "sequence",
            tracks: [
              { cue: "first", gait: "trot" },
              { cue: "second", gait: "canter" },
            ],
          },
          4,
    );
    assert(!overlapping.success);
    assert.equal(overlapping.value, null);
    assert.equal(overlapping.errors[0]?.axis, "equestrian.stride");
  });
});
