import { AutoMovieEngineMotionCycle } from "@automovie/engine";
import type {
  IAutoMovieMotionCycle,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { ORIGIN } from "../reference-frames/ORIGIN";
import type { IPhaseTimingAnchor } from "./IPhaseTimingAnchor";
import { preparePhaseTimingAnchor } from "./preparePhaseTimingAnchor";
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

/** The action starts 0.25 s into the film, beside the wheel. */
let context: IAutoMovieMotionHumanActionContext;
beforeAll(async (): Promise<void> => {
  context = {
    ...motionActionContext(await humanFixtureBody("m-average"), {}, { offset: 0.25 }),
    entity: (): IAutoMovieMotionEntityReader => WHEEL,
  };
});

test("gives a length of its own no anchor", () => {
  assert.equal(requireMotionValue(preparePhaseTimingAnchor(context, { opening: "a", axis: "a", length: 0.5 })), undefined);
  assert.equal(
    requireMotionValue(preparePhaseTimingAnchor(context, {
      opening: "a",
      axis: "a",
      length: { type: "action-tempo", seconds: 1 },
    })),
    undefined,
  );
});

test("measures a pinned phase until its pin and refuses one that opens after it", () => {
  const anchor: IPhaseTimingAnchor | undefined = requireMotionValue(preparePhaseTimingAnchor(context, {
    opening: "b",
    axis: "phases[1].length",
    length: { type: "at", time: 1.5 },
  }));
  assert.ok(anchor?.check !== undefined);
  assert.deepEqual(anchor.pin, { type: "at", time: 1.5 });
  assert.equal(requireMotionValue(anchor.measure(1)), 0.5);
  assert.equal(requireMotionValue(anchor.measure(2)), 0);
  assert.equal(anchor.check(1.5), undefined);
  const error: IAutoMovieMotionError | undefined = anchor.check(2);
  assert.equal(error?.axis, "phases[1].length");
  assert.ok(error?.feasible?.kind === "range" && error.feasible.minimum === 2);
});

test("measures a cycle span from the film second its phase opens at", () => {
  const anchor: IPhaseTimingAnchor | undefined = requireMotionValue(preparePhaseTimingAnchor(context, {
    opening: "b",
    axis: "b",
    length: { type: "cycle", entity: "wheel", cycle: "turn", start: 0, end: 0.5 },
  }));
  assert.ok(anchor !== undefined);
  assert.equal(anchor.pin, undefined);
  // Opening at action second 0 is film second 0.25: share 0 again at 1 s,
  // share 0.5 at 1.5 s.
  assert.equal(requireMotionValue(anchor.measure(0)), 1.25);
  assert.equal(anchor.check?.(10), undefined);
});
