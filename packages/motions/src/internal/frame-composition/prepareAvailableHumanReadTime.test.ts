import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { prepareAvailableHumanReadTime } from "./prepareAvailableHumanReadTime";
import { prepareAvailableHumanPerformanceFrame } from "../human-performance-reading/prepareAvailableHumanPerformanceFrame";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("holds a group partner at the last placed end when placement cycles", async () => {
  const { state, person } = await waitingPerformer();
  const demanded: string[] = [];
  state.demand = (subject: string): ReturnType<NonNullable<IHumanPerformanceState["demand"]>> => {
    demanded.push(subject);
    return { success: true, value: "cycle" };
  };
  const read: ReturnType<typeof prepareAvailableHumanReadTime> =
    prepareAvailableHumanReadTime(state, person, () => "partner", 2);
  assert.equal(requireMotionValue(read(7)), 4);
  assert.equal(requireMotionValue(read(3)), 3);
  assert.deepEqual(demanded, ["actor"]);
});

test("reads the requested second once on-demand placement finishes", async () => {
  const { state, person, next } = await waitingPerformer();
  const demanded: string[] = [];
  state.demand = (subject: string): ReturnType<NonNullable<IHumanPerformanceState["demand"]>> => {
    demanded.push(subject);
    person.segments.push(next);
    return { success: true, value: "placed" };
  };
  const read: ReturnType<typeof prepareAvailableHumanReadTime> =
    prepareAvailableHumanReadTime(state, person, () => "partner", 2);
  assert.equal(requireMotionValue(read(7)), 7);
  assert.equal(requireMotionValue(read(6)), 6);
  assert.deepEqual(demanded, ["actor"]);
});

test("reports an unresolved partner frame and retains only the last placed posture", async (): Promise<void> => {
  const { state, person } = await waitingPerformer();
  const frame: ReturnType<typeof prepareAvailableHumanPerformanceFrame> =
    prepareAvailableHumanPerformanceFrame(state, person, (): string => "partner");
  const last: ReturnType<typeof frame> = frame(4);
  assert.equal(last.success, true);
  const refused: ReturnType<typeof frame> = frame(7);
  assert.equal(refused.success, false);
  assert.equal(refused.errors[0]?.axis, "partner");
  assert.equal(refused.errors[0]?.location?.filmTime, 7);
  // A held segment uses the representative time of its unchanged pose.
  assert.deepEqual(refused.errors[0]?.feasible, { kind: "range", minimum: 0, maximum: 4, unit: "s" });
  assert.deepEqual(refused.value, last.value);
  state.resolving = false;
  const displayed: ReturnType<typeof frame> = frame(7);
  assert.equal(displayed.success, true);
  assert.equal(displayed.value.time, refused.value.time);
});

test("a partner demand keeps its source findings instead of inventing a horizon error", async (): Promise<void> => {
  const { state, person } = await waitingPerformer();
  const read: ReturnType<typeof prepareAvailableHumanReadTime> =
    prepareAvailableHumanReadTime(state, person, (): string => "partner", undefined);
  const unavailable: ReturnType<typeof read> = read(7);
  assert.ok(!unavailable.success);
  const source: typeof unavailable.errors[number] = {
    ...unavailable.errors[0]!, axis: "entry", path: "entry", reason: "the partner has no free hand",
  };
  const warning: typeof source = { ...source, severity: "warning", axis: "pace", path: "pace" };
  state.demand = (): ReturnType<NonNullable<IHumanPerformanceState["demand"]>> =>
    ({ success: false, value: null, errors: [source], warnings: [warning] });
  const result: ReturnType<typeof read> = read(7);
  assert.ok(!result.success);
  assert.deepEqual(result.errors, [source]);
  assert.deepEqual(result.warnings, [warning]);
});

test("uses the known horizon during resolution and reports the last placed end", async () => {
  const { state, person } = await waitingPerformer();
  state.horizon = () => 5;
  const read: ReturnType<typeof prepareAvailableHumanReadTime> = prepareAvailableHumanReadTime(
    state,
    person,
    () => "partner",
    undefined,
  );
  assert.equal(requireMotionValue(read(5 + 1e-9)), 5 + 1e-9);
  const refused: ReturnType<typeof read> = read(5 + 2e-9);
  assert.equal(refused.success, false);
  assert.equal(refused.value, null);
  assert.equal(refused.errors[0]?.kind, "participant");
  assert.equal(refused.errors[0]?.axis, "partner");
  assert.equal(refused.errors[0]?.value, "actor");
  assert.equal(refused.errors[0]?.location?.filmTime, 5 + 2e-9);
  assert.deepEqual(refused.errors[0]?.feasible, {
    kind: "range",
    minimum: 0,
    maximum: 4,
    unit: "s",
  });

  state.resolving = false;
  assert.equal(requireMotionValue(read(7)), 7);
});

async function waitingPerformer(): Promise<{
  state: IHumanPerformanceState;
  person: IAutoMovieMotionHumanSegment.IPerson;
  next: IAutoMovieMotionHumanSegment;
}> {
  const { state } = await standingPerformanceState();
  const person: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
  const first: IAutoMovieMotionHumanSegment = person.segments[0]!;
  const second: IAutoMovieMotionHumanSegment = person.segments[1]!;
  person.segments.splice(0, 2, { ...first, end: 4 });
  delete person.entered;
  state.resolving = true;
  return {
    state,
    person,
    next: { ...second, entryTime: 4, offset: 4, end: 8 },
  };
}
