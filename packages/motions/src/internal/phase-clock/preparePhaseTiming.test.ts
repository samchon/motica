import { AutoMovieEngineMotionCycle } from "@automovie/engine";
import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionCycle,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { ORIGIN } from "../reference-frames/ORIGIN";
import type { IPhaseTimingAxis } from "./IPhaseTimingAxis";
import type { IPhaseTimingLayout } from "./IPhaseTimingLayout";
import { motionClock } from "./motionClock";
import { preparePhaseTiming } from "./preparePhaseTiming";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** A still entity `wheel` whose cycle `turn` takes one second from film second 0. */
const WHEEL: IAutoMovieMotionEntityReader = {
  entity: "wheel",
  root: (): IAutoMovieRigidTransform => ORIGIN,
  link: () => (): IAutoMovieRigidTransform => ORIGIN,
  site: () => (): IAutoMovieRigidTransform => ORIGIN,
  segment: () => (): IAutoMovieRigidTransform => ORIGIN,
  rate: () => () => null,
  cycle: (): IAutoMovieMotionCycle => {
    const cycle: ReturnType<typeof AutoMovieEngineMotionCycle.prepareFromTime> =
      AutoMovieEngineMotionCycle.prepareFromTime({ name: "turn", start: 0, frequency: 1 });
    assert.ok(cycle.success);
    return cycle.value;
  },
  instant: (): undefined => undefined,
  claims: () => [],
  restsThrough: (): boolean => false,
};

let context: IAutoMovieMotionHumanActionContext;
beforeAll(async (): Promise<void> => {
  context = {
    ...motionActionContext(await humanFixtureBody("m-average"), {}),
    entity: (): IAutoMovieMotionEntityReader => WHEEL,
  };
});

/** The phases open at the clock's start, then at `b`. */
const OPENINGS: readonly string[] = ["start", "b"];

/** A clock of two phases opening at `start` and `b`, recording every build. */
function builder(builds: number[][]): Parameters<typeof preparePhaseTiming>[2] {
  return (durations: readonly number[]): IAutoMovieResult<IAutoMovieMotionClock, IAutoMovieMotionError, null> => {
    builds.push([...durations]);
    return { success: true, value: motionClock(durations[0]! + durations[1]!, [{ name: "b", time: durations[0]! }]) };
  };
}

function axes(...lengths: IPhaseTimingAxis["length"][]): IPhaseTimingAxis[] {
  return lengths.map((length, i: number): IPhaseTimingAxis => ({
    opening: OPENINGS[i]!,
    axis: `phases[${i}].length`,
    length,
  }));
}

/** The two phases laid out as they stand, at the occurrence's own speed. */
const LAYOUT = (): IPhaseTimingLayout => ({
  spans: [
    { opening: "start", index: 0 },
    { opening: "b", index: 1 },
  ],
  modifiers: { tempo: 1, hold: 1 },
  manner: {},
});

test("builds one clock from phases of their own length", () => {
  const builds: number[][] = [];
  const { clock, uses } = requireMotionValue(preparePhaseTiming(context, axes(0.5, 1), builder(builds), LAYOUT));
  assert.deepEqual(builds, [[0.5, 1]]);
  assert.equal(clock.time("b"), 0.5);
  assert.deepEqual(uses, []);
});

test("places pins against the layout once, when every anchor is a pin", () => {
  const builds: number[][] = [];
  requireMotionValue(preparePhaseTiming(context, axes(1, { type: "at", time: 1.5 }), builder(builds), LAYOUT));
  // Phase b opens at 1 s and is pinned to end at 1.5 s.
  assert.deepEqual(builds, [[1, 0.5]]);
});

test("refuses a pin its phase opens after", () => {
  assert.equal(
    readMotionFinding(preparePhaseTiming(context, axes(2, { type: "at", time: 1.5 }), builder([]), LAYOUT)).axis,
    "phases[1].length",
  );
});

test("remeasures a cycle span at the opening the earlier phases give it", () => {
  const builds: number[][] = [];
  requireMotionValue(preparePhaseTiming(
    context,
    axes(0.25, { type: "cycle", entity: "wheel", cycle: "turn", start: 0, end: 0.5 }),
    builder(builds),
    LAYOUT,
  ));
  // Provisionally opened at 0 s, the span reads share 0 to 0.5: 0.5 s. Opened
  // at 0.25 s, it waits for share 0 at 1 s and closes at 1.5 s: 1.25 s.
  assert.deepEqual(builds, [
    [0.25, 0.5],
    [0.25, 1.25],
  ]);
});

test("lays twelve chained cycle spans out with two clock builds", () => {
  // Twelve phases each close the wheel's next quarter turn after its next
  // whole turn: one opening on a whole turn lasts 0.25 s, one opening at
  // share s waits 1 - s for the turn and lasts 1.25 - s. Each opening depends
  // on every earlier phase, so the provisional openings 0, 0.25, 0.5, ...
  // settle one prefix at a time: the first lasts 0.25 s and opens the second
  // at 0.25 s, which waits 0.75 s and lasts 1 s, and so on, 1 s each. Each
  // remeasuring pass changes the durations until it settles, so a clock
  // rebuilt per pass builds at least three; laid out without building, the
  // durations build two: the provisional clock and the final one.
  const names: readonly string[] = Array.from(
    { length: 12 },
    (_: unknown, i: number): string => (i === 0 ? "start" : `p${i}`),
  );
  const builds: number[][] = [];
  const { clock } = requireMotionValue(preparePhaseTiming(
    context,
    names.map(
      (opening: string, i: number): IPhaseTimingAxis => ({
        opening,
        axis: `phases[${i}].length`,
        length: { type: "cycle", entity: "wheel", cycle: "turn", start: 0, end: 0.25 },
      }),
    ),
    (durations: readonly number[]): IAutoMovieResult<IAutoMovieMotionClock, IAutoMovieMotionError, null> => {
      builds.push([...durations]);
      let time: number = 0;
      const instants: { name: string; time: number }[] = [];
      durations.forEach((duration: number, i: number): void => {
        if (i !== 0) instants.push({ name: names[i]!, time });
        time += duration;
      });
      return { success: true, value: motionClock(time, instants) };
    },
    (): IPhaseTimingLayout => ({
      spans: names.map((opening: string, index: number) => ({ opening, index })),
      modifiers: { tempo: 1, hold: 1 },
      manner: {},
    }),
  ));
  assert.deepEqual(builds, [
    Array.from({ length: 12 }, (): number => 0.25),
    Array.from({ length: 12 }, (_: unknown, i: number): number => (i === 0 ? 0.25 : 1)),
  ]);
  assert.equal(clock.time("p11"), 10.25);
  assert.equal(clock.end, 11.25);
});

test("stops remeasuring once the anchors no longer change", () => {
  const builds: number[][] = [];
  requireMotionValue(preparePhaseTiming(
    context,
    axes({ type: "cycle", entity: "wheel", cycle: "turn", start: 0, end: 0.5 }, 1),
    builder(builds),
    LAYOUT,
  ));
  // The span opens at 0 s either way.
  assert.deepEqual(builds, [[0.5, 1]]);
});
