import type { IAutoMovieResult } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionKeyCurve as Curve } from "../../../motion/AutoMovieEngineMotionKeyCurve";
import type { IAutoMovieEngineKernelError } from "../../../motion/IAutoMovieEngineKernelError";
import type { IMotionKeyLocation } from "../key-clock/IMotionKeyLocation";
import type { ICompiledMotionKeyChannel } from "../key-segments/ICompiledMotionKeyChannel";
import { bindKeyChannelReads } from "./bindKeyChannelReads";

describe("bindKeyChannelReads", () => {
  test("writes unique value selections without one measure record per channel", () => {
    const probe = counter();
    const channels = [stub(10, probe), stub(20, probe), stub(30, probe)];
    const where = location("inside", probe);
    let located: number = 0;
    const read = accept(bindKeyChannelReads(
      (): IMotionKeyLocation => (++located, where.at),
      channels,
      [
        { channel: 2, demand: "value" },
        { channel: 0, demand: "value" },
        { channel: 1, demand: "value" },
      ],
    ));
    for (const time of [0.5, 0.25, 0.5]) {
      assert.deepEqual(read(time), [30, 10, 20]);
    }
    assert.equal(located, 3);
    // Each read evaluates every selected value once and never a rate.
    assert.deepEqual(probe.values, [9, 0]);
    assert.equal(probe.rates, 0);
    // A measure record decides sharing from the location's kind, once per
    // channel; the direct path materializes none.
    assert.equal(where.types(), 0);
  });

  test("shares one value evaluation across repeated selections of a channel", () => {
    const probe = counter();
    const read = accept(bindKeyChannelReads(
      (): IMotionKeyLocation => location("key", probe).at,
      [stub(4, probe)],
      [{ channel: 0, demand: "value" }, { channel: 0, demand: "value" }],
    ));
    assert.deepEqual(read(1), [4, 4]);
    assert.deepEqual(probe.values, [1, 0]);
  });

  test("shares the outgoing rate as the incoming rate inside a span", () => {
    const probe = counter();
    const read = accept(bindKeyChannelReads(
      (): IMotionKeyLocation => location("inside", probe).at,
      [stub(1, probe), stub(2, probe)],
      [
        { channel: 0, demand: "sample" },
        { channel: 1, demand: "rate" },
        { channel: 0, demand: "incomingRate" },
      ],
    ));
    // The stub's outgoing rate is 100 times its value; incoming adds 1.
    assert.deepEqual(read(0.5), [{ value: 1, rate: 100 }, 200, 100]);
    assert.deepEqual(probe.values, [1, 0]);
    assert.equal(probe.rates, 2);
    assert.equal(probe.incoming, 0);
  });

  test("reads separate one-sided rates at a key", () => {
    const probe = counter();
    const read = accept(bindKeyChannelReads(
      (): IMotionKeyLocation => location("key", probe).at,
      [stub(3, probe)],
      [{ channel: 0, demand: "incomingRate" }, { channel: 0, demand: "rate" }],
    ));
    assert.deepEqual(read(2), [301, 300]);
    assert.equal(probe.rates, 2);
    assert.equal(probe.incoming, 1);
    assert.deepEqual(probe.values, [0, 0]);
  });

  test("returns an empty read without locating", () => {
    let located: number = 0;
    const read = accept(bindKeyChannelReads(
      (): IMotionKeyLocation => (++located, { type: "hold", key: 0 }),
      [],
      [],
    ));
    assert.deepEqual(read(1), []);
    assert.equal(located, 0);
  });

  test("refuses the first selection outside the integer channel range", () => {
    const probe = counter();
    const locate = (): IMotionKeyLocation => location("key", probe).at;
    for (const channel of [-1, 0.5, 2]) {
      const refused = bindKeyChannelReads(locate, [stub(1, probe), stub(2, probe)], [
        { channel: 0, demand: "value" },
        { channel, demand: "rate" },
        { channel: 7, demand: "value" },
      ]);
      assert.ok(!refused.success);
      assert.equal(refused.errors[0]!.cause, "channel");
      assert.equal(refused.errors[0]!.axis, "selections[1].channel");
      assert.equal(refused.errors[0]!.value, channel);
      assert.equal(refused.errors[0]!.feasible?.minimum, 0);
      assert.equal(refused.errors[0]!.feasible?.maximum, 1);
      assert.equal(refused.value, null);
      assert.deepEqual(refused.errors.map(({ path }) => path), [
        "$input.selections[1].channel", "$input.selections[2].channel",
      ]);
    }
    const none = bindKeyChannelReads(locate, [], [{ channel: 0, demand: "value" }]);
    assert.ok(!none.success);
    assert.equal(none.errors[0]!.feasible, null);
    assert.deepEqual(probe.values, [0, 0]);
  });
});

interface ICounter {
  /** Value calls, and those that received another location than the read's. */
  values: [number, number];
  rates: number;
  incoming: number;
  last: IMotionKeyLocation | undefined;
}

function counter(): ICounter {
  return { values: [0, 0], rates: 0, incoming: 0, last: undefined };
}

/** A location whose kind counts its reads; the stubs never read it. */
function location(
  type: "inside" | "key",
  probe: ICounter,
): { at: IMotionKeyLocation; types(): number } {
  let reads: number = 0;
  const at: IMotionKeyLocation =
    type === "inside"
      ? {
          get type(): "inside" {
            ++reads;
            return "inside";
          },
          segment: 0,
          share: 0.5,
        }
      : {
          get type(): "key" {
            ++reads;
            return "key";
          },
          key: 1,
        };
  probe.last = at;
  return { at, types: (): number => reads };
}

function stub(
  value: number,
  probe: ICounter,
): ICompiledMotionKeyChannel<number, number, Curve.IPrepared> {
  return {
    prepared: accept(Curve.prepare([{ type: "stop", time: 0, value }])),
    value: (at: IMotionKeyLocation): number => {
      ++probe.values[0];
      if (at !== probe.last) ++probe.values[1];
      return value;
    },
    rate: (at: IMotionKeyLocation, incoming: boolean): number => {
      ++probe.rates;
      if (at !== probe.last) ++probe.values[1];
      if (incoming) ++probe.incoming;
      return 100 * value + (incoming ? 1 : 0);
    },
  };
}

function accept<T>(
  result: IAutoMovieResult<T, IAutoMovieEngineKernelError<string>, null>,
): T {
  assert.ok(result.success && result.value !== null);
  return result.value;
}
