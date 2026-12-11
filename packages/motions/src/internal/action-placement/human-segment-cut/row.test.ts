import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanInterruptRow,
  IAutoMovieMotionHumanPreparedCuts,
} from "@automovie/interface";
import { preparedMotion } from "../../test/motions/preparedMotion";
import type { IPrevious as IHumanSegmentCutPrevious } from "./IPrevious";
import type { IBefore as IHumanSegmentCutBefore } from "./IBefore";
import { row as humanSegmentCutRow } from "./row";

/** A redirect into a run, from a quarter of the walk to its contact event. */
const REDIRECT: IAutoMovieMotionHumanInterruptRow = {
  window: { start: 0.25, end: "contact" },
  kind: "redirect",
  entry: 0,
};

/** An inertialized cut into anything over the walk's last tenth. */
const ANY: IAutoMovieMotionHumanInterruptRow = {
  window: { start: 0.9, end: 1 },
  kind: "inertialize",
  entry: 0,
};

/** A phase cut the entered action accepts from a walk at any share. */
const PHASE: IAutoMovieMotionHumanInterruptRow = {
  window: { start: 0, end: 1 },
  kind: "phase",
  entry: 0,
};

/** A walk over 0 to 2 s, its contact event at half of it. */
const WALK: IHumanSegmentCutPrevious = {
  name: "walk",
  offset: 0,
  end: 2,
  motion: {
    ...preparedMotion.part({ events: [{ name: "contact", time: 1 }] }),
    end: 2,
    interrupts: { run: [REDIRECT], any: [ANY] },
  },
};

/** The walk's schedule entry, ending at its natural end. */
const ENDED: IHumanSegmentCutBefore = { end: 2 };

test("A missing pair of interrupt window events reports both names at the attempted cut", (): void => {
  const result: ReturnType<typeof humanSegmentCutRow> = humanSegmentCutRow({
    subject: "ana",
    previous: WALK,
    before: ENDED,
    name: "kneel",
    family: "kneel",
    start: 0.8,
    accepts: { walk: [{ ...PHASE, window: { start: "lift", end: "plant" } }] },
  });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 2);
  for (const [index, name] of ["lift", "plant"].entries()) {
    const finding: (typeof result.errors)[number] = result.errors[index]!;
    assert.equal(finding.kind, "cut");
    assert.equal(finding.axis, "event");
    assert.equal(finding.value, name);
    assert.equal(finding.location?.filmTime, 0.8);
    assert.deepEqual(finding.feasible, { kind: "alternatives", values: ["contact"] });
  }
});

/**
 * `HumanSegmentCut.row` is the legality of cutting one action into the next: an
 * action entered before the previous one ends, or at the end the schedule cut
 * it at, takes the interrupt row whose window, a share or an event name of the
 * previous plan, holds the cut's share; the rows are read from the previous
 * law's row for the entered action, then for its family, then the entered
 * action's own `accepts` for the previous one, then either side's `any`. A cut
 * outside every window is refused with the windows listed; a first action, a
 * gap or a natural end needs no row.
 *
 * A walk over 0 to 2 s: into a run from a quarter to its contact event at half,
 * into anything over its last tenth.
 *
 * Scenarios:
 *
 * 1. A first action, and an entry at the walk's natural end, need no row.
 * 2. A run entered at 0.8 s, share 0.4, takes the redirect; at 1 s, the contact
 *    event's share itself, too.
 * 3. A run entered at 1.5 s, share 0.75, is refused, its window listed.
 * 4. A sit entered at 1.9 s falls to `any`, the inertialized cut.
 * 5. A sit at 2 s where the schedule cut the walk, share 1, takes `any` too.
 * 6. A sprint of the run family at 0.8 s takes the run's row.
 * 7. A kneel that accepts walks by phase, at 0.8 s, takes its own row before the
 *    walk's `any`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names cut-row selection by exact action, family, entered acceptance, or fallback, plus an outside-window refusal and natural handoffs.
 * @evidence contracts/development/testing.md#behavioral-verification Calls `HumanSegmentCut.row` with authored interrupt tables, a prepared plan event, and explicit schedule entry cases. It checks exact row identity or the two diagnostic fragments.
 * @evidence contracts/development/testing.md#independent-expectations The two-second walk converts 0.8, 1, and 1.5 s to shares 0.4, 0.5, and 0.75. Only the first two lie in the redirect's [0.25, contact] window. A 1.9 s sit falls in the last tenth and an explicitly cut end has share 1.
 */
describe("row", () => {
  test("selects the cut row by action, family, acceptance and fallback and refuses outside every window", () => {
    function row(
      name: string,
      start: number,
      before: IHumanSegmentCutBefore = ENDED,
      accepts: IAutoMovieMotionHumanPreparedCuts = {},
      family: string = name,
    ) {
      return humanSegmentCutRow({
        subject: "ana",
        previous: WALK,
        before,
        name,
        start,
        accepts,
        family,
      });
    }

    // 1. No cut.
    const first = humanSegmentCutRow({
        subject: "ana",
        previous: undefined,
        before: undefined,
        name: "run",
        start: 0.8,
        accepts: {},
        family: "run",
    });
    const ended = row("run", 2);
    assert.ok(first.success && first.value === null && ended.success && ended.value === null);

    // 2. Inside the redirect's window.
    assert.ok(row("run", 0.8).value === REDIRECT && row("run", 1).value === REDIRECT, "a run inside the window, the event's share included");

    // 3. Outside it.
    const outside = row("run", 1.5);
    assert.ok(!outside.success && outside.value === null);
    assert.equal(outside.errors[0]?.kind, "cut");
    assert.equal(outside.errors[0]?.value, 0.75);
    assert.ok(outside.errors[0]?.reason.includes("walk cannot be cut into run at share 0.750"));
    assert.deepEqual(outside.errors[0]?.feasible, { kind: "alternatives", values: ["[0.25, contact]"] });

    // 4. The walk's own rule for anything.
    assert.ok(row("sit", 1.9).value === ANY, "a sit falls to any");

    // 5. A scheduled cut at the end.
    assert.ok(row("sit", 2, { end: 2, cut: { ratio: 1, time: 2 } }).value === ANY, "a scheduled cut at the walk's end");

    // 6. The family.
    assert.ok(row("sprint", 0.8, ENDED, undefined, "run").value === REDIRECT, "a sprint reads the run's row");

    // 7. The entered action's own table.
    assert.ok(row("kneel", 0.8, ENDED, { walk: [PHASE] }).value === PHASE, "a kneel's own acceptance comes before the walk's any");
  });
});
