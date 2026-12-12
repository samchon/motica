import { AutoMovieEngineMotionCycle } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionCycle,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionPhasesCycleSpan,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { readPhaseCycle } from "./readPhaseCycle";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const admitted = AutoMovieEngineMotionCycle.prepareFromTime({
  name: "turn",
  start: 0,
  frequency: 1,
});
assert.ok(admitted.success);
const TURN: IAutoMovieMotionCycle = admitted.value;

/** A still entity `wheel` that publishes the cycle `turn` alone. */
const WHEEL: IAutoMovieMotionEntityReader = {
  entity: "wheel",
  root: (): IAutoMovieRigidTransform => ORIGIN,
  link: () => (): IAutoMovieRigidTransform => ORIGIN,
  site: () => (): IAutoMovieRigidTransform => ORIGIN,
  segment: () => (): IAutoMovieRigidTransform => ORIGIN,
  rate: () => () => null,
  cycle: (name: string): IAutoMovieMotionCycle | undefined => (name === "turn" ? TURN : undefined),
  instant: (): undefined => undefined,
  claims: () => [],
  restsThrough: (): boolean => false,
};

let alone: IAutoMovieMotionHumanActionContext;
let beside: IAutoMovieMotionHumanActionContext;
beforeAll(async (): Promise<void> => {
  const { entity: _, ...rest }: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
  );
  alone = rest;
  beside = { ...rest, entity: (): IAutoMovieMotionEntityReader => WHEEL };
});

function span(cycle: string, start: number, end: number): IAutoMovieMotionPhasesCycleSpan {
  return { type: "cycle", entity: "wheel", cycle, start, end };
}

function refuses(kind: string, axis: string): (error: IAutoMovieMotionError) => boolean {
  return (error: IAutoMovieMotionError): boolean =>
    error.kind === kind && error.axis === axis;
}

test("reads the cycle the span's entity publishes", () => {
  assert.equal(requireMotionValue(readPhaseCycle(beside, "a", span("turn", 0, 0.5))), TURN);
});

test("refuses a span that does not close after it opens, on its end", () => {
  assert.ok(refuses("parameter", "a.end")(readMotionFinding(readPhaseCycle(beside, "a", span("turn", 0.5, 0.5)))));
  assert.ok(refuses("parameter", "a.end")(readMotionFinding(readPhaseCycle(beside, "a", span("turn", 0.5, 0.25)))));
});

test("refuses a cycle no entity publishes as a participant", () => {
  assert.ok(refuses("participant", "a")(readMotionFinding(readPhaseCycle(beside, "a", span("spin", 0, 0.5)))));
  assert.ok(refuses("participant", "a")(readMotionFinding(readPhaseCycle(alone, "a", span("turn", 0, 0.5)))));
});
