import assert from "node:assert/strict";
import type { IAutoMovieIntent, IAutoMovieSchedule, IAutoMovieScheduleEntry, IAutoMovieScheduleError, IAutoMovieScheduleLaws } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieEngineComposition } from "./AutoMovieEngineComposition";
import { AutoMovieEngineSchedule } from "./AutoMovieEngineSchedule";
import { AutoMovieEngineScheduleCut } from "./AutoMovieEngineScheduleCut";

function admitted(result: AutoMovieEngineSchedule.PlacementResult): IAutoMovieSchedule {
  assert.ok(result.success);
  return result.value;
}

function refused(
  result: AutoMovieEngineSchedule.PlacementResult,
  code: IAutoMovieScheduleError.Code,
): IAutoMovieScheduleError {
  assert.ok(!result.success);
  const finding = result.errors[0]!;
  assert.ok(finding.domain === "schedule" && finding.kind !== "callback");
  assert.equal(finding.kind, code);
  return finding;
}

describe("AutoMovieEngineScheduleCut.normalize", (): void => {
  /**
   * A sit's duration, seconds: its contact share times it falls a rounding below
   * the contact's second.
   */
  const SIT: number = 2.471393930169902;

  /** The sit's contact second, as its clock reads it. */
  const SEATED: number = 1.5013939301699017;

  /**
   * An intent cut at a share or a named event ends there, and the next part of
   * its sequence starts there and is recorded as the interrupter.
   *
   * Scenarios:
   *
   * 1. A 2 s kick cut at the tagged share 0.4 ends at 0.8 s; the 1 s step after it
   *    starts at 0.8 s and the kick's entry names it in `interruptedBy`.
   * 2. Cut at its `chamber` event (share 0.3), the kick ends at 0.6 s and the entry
   *    records the event's name.
   * 3. Metamorphic: moving the cut later moves the next start later by the share
   *    times the duration. The contact (1.0 s) survives a cut at or after it.
   * 4. A cut at an unknown event lists the action's events; a share outside
   *    [0, 1] produces a finding. The raw saved-cut reader keeps a canonical
   *    cut and rejects untagged, mixed or unknown ones.
   * 5. An uncut sequence and a cut last part record no interrupter.
   * 6. A cut at another subject's event: a 2 s guard of subject b, placed in
   *    parallel with a's kick anchored "k", cut `{ of: "k", event: "impact" }`
   *    ends at the kick's impact, 1.0 s; an unknown anchor or event refuses.
   * 7. A proximity cut asks the laws' `until` for its share and ends there; an
   *    `until` law answering undefined (never met) leaves the 2 s guard uncut,
   *    ending at 2 s with no interrupter and the step starting at 2 s; with no
   *    `until` law the schedule returns a finding.
   * 8. A part synced into its own subject's running action cuts it, so the sequence
   *    goes on from the synced part's end: b's 2 s guard, then a 1 s step synced
   *    0.5 s before a's kick contact (1.0 s), plays 0.5 to 1.5 s and the stand
   *    after it starts at 1.5 s, not at the guard's uncut 2 s; a part of another
   *    subject synced the same way leaves the cursor at 2 s.
   * 9. A saved proximity cut, read at the raw boundary, reaches the timing, cut,
   *    alignment, outcome and state laws as one tagged intent. Repeated
   *    references share it, preserving synced resume and interruption.
   * 10. A sit whose contact is its `seatContact` event, cut at that event, keeps the
   *     contact at the cut's end. Its duration, 2.471393930169902 s, puts the
   *     event's share times the duration a rounding below the contact's second,
   *     1.5013939301699017 s, so a contact kept in seconds against a cut's length
   *     was dropped there (campaign #4329).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Distinguishes fixed, event, anchored and proximity cuts, exact tagged variant admission, contact retention, and same-subject and cross-subject resume.
   * @evidence contracts/development/testing.md#behavioral-verification Resolves small typed sequences and parallel compositions with prepared timing and proximity laws. Reads start and end times, cut and interruption fields, refusal details and recorded normalized intent identities.
   * @evidence contracts/development/testing.md#independent-expectations A 2 s kick maps cut share to twice its value and retains its 1 s contact from share 0.5. The 0.5 s advance starts the guard's replacement at 0.5 s, so its one-second span resumes at 1.5 s for the same subject and 2 s otherwise. A saved quarter-share cut gives two successive 0.25 s step spans.
   */
  test("an intent cut at a share or a named event ends there, and the next part of its sequence starts there and is recorded as the interrupter", (): void => {
    const laws: IAutoMovieScheduleLaws = {
      timing: (intent: IAutoMovieIntent): ReturnType<IAutoMovieScheduleLaws["timing"]> =>
        ({
          success: true,
          value:
            intent.capability === "kick"
              ? {
                  duration: 2,
                  contact: "impact",
                  events: [
                    { name: "chamber", time: 0.6 },
                    { name: "impact", time: 1 },
                  ],
                }
              : intent.capability === "sit"
                ? {
                    duration: SIT,
                    contact: "seatContact",
                    events: [{ name: "seatContact", time: SEATED }],
                  }
                : intent.capability === "guard"
                  ? { duration: 2 }
                  : { duration: 1 },
        }),
    };
    function kick(until?: IAutoMovieIntent["until"]): IAutoMovieIntent {
      return {
        subject: "a",
        capability: "kick",
        ...(until === undefined ? {} : { until }),
      };
    }
    const step: IAutoMovieIntent = { subject: "a", capability: "step" };
    function plan(...parts: IAutoMovieIntent[]): AutoMovieEngineSchedule.PlacementResult {
      return AutoMovieEngineSchedule.resolveResult(
        AutoMovieEngineComposition.sequence(...parts),
        laws,
      );
    }
    function run(...parts: IAutoMovieIntent[]): IAutoMovieSchedule {
      return admitted(plan(...parts));
    }
    function close(a: number, b: number): boolean {
      return Math.abs(a - b) < 1e-12;
    }

    const shared: IAutoMovieSchedule = run(
      kick({ type: "share", ratio: 0.4 }),
      step,
    );
    const [k, s] = shared.entries;
    assert.ok(close(k!.end, 0.8) &&
        k!.cut?.ratio === 0.4 &&
        close(s!.start, 0.8) &&
        k!.interruptedBy === s!.index, "cut at share");
    assert.ok(k!.contact === undefined, "contact after the cut is dropped");

    const evented: IAutoMovieSchedule = run(
      kick({ type: "event", event: "chamber" }),
      step,
    );
    assert.ok(close(evented.entries[0]!.end, 0.6) &&
        evented.entries[0]!.cut?.event === "chamber", "cut at event");

    let previous: number = -Infinity;
    for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const e: IAutoMovieSchedule = run(
        kick({ type: "share", ratio: share }),
        step,
      );
      assert.ok(close(e.entries[1]!.start, 2 * share) && e.entries[1]!.start > previous, `next start moves with the cut (${share})`);
      assert.ok((e.entries[0]!.contact !== undefined) === 2 * share >= 1, `contact survives only a later cut (${share})`);
      previous = e.entries[1]!.start;
    }

    const missing = kick({ type: "event", event: "recoil" });
    const event = refused(plan(missing, step), "event");
    assert.ok(event.reason.includes("chamber") && event.reason.includes("impact"),
      "unknown event lists the events");
    assert.equal(refused(plan(kick({ type: "share", ratio: 1.5 }), step), "share").value, 1.5);
    const reviewed = AutoMovieEngineSchedule.resolveResult(
      AutoMovieEngineComposition.sequence(missing, step),
      {
        timing(intent, context): ReturnType<IAutoMovieScheduleLaws["timing"]> {
          const timing: ReturnType<IAutoMovieScheduleLaws["timing"]> = laws.timing(intent, context);
          if (!timing.success || context.checkCut === undefined) return timing;
          const check: ReturnType<NonNullable<typeof context.checkCut>> = context.checkCut(timing.value);
          assert.ok(!check.success);
          assert.equal(check.value, null);
          assert.deepEqual(check.errors, [event]);
          return check;
        },
      },
    );
    assert.deepEqual(refused(reviewed, "event"), event);
    const preview = AutoMovieEngineSchedule.resolveResult(
      AutoMovieEngineComposition.sequence(missing, step),
      {
        timing(intent, context): ReturnType<IAutoMovieScheduleLaws["timing"]> {
          const timing: ReturnType<IAutoMovieScheduleLaws["timing"]> = laws.timing(intent, context);
          if (!timing.success || intent.capability !== missing.capability) return timing;
          return { success: false, value: timing.value, errors: [event] };
        },
      },
    );
    assert.ok(!preview.success);
    assert.deepEqual(preview.errors, [event]);
    assert.deepEqual(preview.value?.entries.map(({ intent, start }) => ({ intent, start })),
      [{ intent: step, start: 2 }]);
    assert.equal(preview.value?.end, 3);
    const plain: IAutoMovieSchedule = run(kick(), step);
    const last: IAutoMovieSchedule = run(
      step,
      kick({ type: "share", ratio: 0.5 }),
    );
    assert.ok(plain.entries[0]!.interruptedBy === undefined &&
        last.entries[1]!.interruptedBy === undefined &&
        close(last.entries[1]!.end, 2), "no interrupter without a cut or a follower");

    function guard(until: IAutoMovieIntent["until"]): IAutoMovieIntent {
      return {
        subject: "b",
        capability: "guard",
        until,
      };
    }
    function planBoth(
      until: IAutoMovieIntent["until"],
      l: IAutoMovieScheduleLaws = laws,
    ): AutoMovieEngineSchedule.PlacementResult {
      return AutoMovieEngineSchedule.resolveResult(
        AutoMovieEngineComposition.parallel(
          { ...kick(), anchor: "k" },
          AutoMovieEngineComposition.sequence(guard(until), step),
        ),
        l,
      );
    }
    function both(
      until: IAutoMovieIntent["until"],
      l: IAutoMovieScheduleLaws = laws,
    ): IAutoMovieSchedule {
      return admitted(planBoth(until, l));
    }
    const crossed: IAutoMovieSchedule = both({
      type: "anchor-event",
      of: "k",
      event: "impact",
    });
    const g = crossed.entries.find((e) => e.intent.capability === "guard")!;
    assert.ok(close(g.end, 1) && g.cut?.event === "k.impact", "cut at another subject's event");
    assert.equal(refused(planBoth({ type: "anchor-event", of: "x", event: "impact" }), "anchor").value, "x");
    assert.equal(refused(planBoth({ type: "anchor-event", of: "k", event: "recoil" }), "event").value, "recoil");
    const near = both(
      {
        type: "proximity",
        proximity: {
          effector: "palmLeft",
          target: { kind: "none" },
          distance: 0.1,
        },
      },
      { ...laws, until: (): number => 0.25 },
    );
    assert.ok(close(near.entries.find((e) => e.intent.capability === "guard")!.end, 0.5), "proximity cut at the laws' share");
    const never: IAutoMovieSchedule = both(
      {
        type: "proximity",
        proximity: {
          effector: "palmLeft",
          target: { kind: "none" },
          distance: 0.1,
        },
      },
      { ...laws, until: (): undefined => undefined },
    );
    const uncut: IAutoMovieScheduleEntry = never.entries.find(
      (e) => e.intent.capability === "guard",
    )!;
    const after: IAutoMovieScheduleEntry = never.entries.find(
      (e) => e.intent.capability === "step",
    )!;
    assert.ok(close(uncut.end, 2) &&
        uncut.cut === undefined &&
        uncut.interruptedBy === undefined &&
        close(after.start, 2), "proximity never met runs to the end, uncut");
    refused(
      planBoth({
        type: "proximity",
        proximity: {
          effector: "palmLeft",
          target: { kind: "none" },
          distance: 0,
        },
      }),
      "law",
    );

    const canonical: IAutoMovieIntent.IUntil = {
      type: "share",
      ratio: 0.2,
    };
    assert.ok(AutoMovieEngineScheduleCut.normalize(canonical) === canonical, "the saved-cut reader keeps a canonical variant");
    assert.throws((): unknown => AutoMovieEngineScheduleCut.normalize({ ratio: 0.25 }), "the saved-cut reader rejects an untagged share");
    assert.throws((): unknown =>
        AutoMovieEngineScheduleCut.normalize({ of: "k", event: "impact" }), "the saved-cut reader rejects an untagged anchored event");
    assert.throws((): unknown =>
        AutoMovieEngineScheduleCut.normalize({
          type: "share",
          ratio: 0.25,
          event: "chamber",
        }), "the saved-cut reader rejects wrong tagged fields");
    assert.throws((): unknown =>
        AutoMovieEngineScheduleCut.normalize({ type: "mystery", ratio: 0.25 }), "the saved-cut reader rejects an unknown tag");
    const taggedUndefinedIndex: IAutoMovieSchedule = both({
      type: "anchor-event",
      of: "k",
      event: "impact",
      index: undefined,
    });
    assert.ok(taggedUndefinedIndex.entries.some(
        (entry: IAutoMovieScheduleEntry): boolean =>
          entry.intent.capability === "guard" &&
          close(entry.end, 1) &&
          entry.cut?.event === "k.impact",
      ), "explicit undefined anchored-event index uses the default occurrence");
    const savedCut: string =
      '{"type":"proximity","proximity":{"effector":"palmLeft","target":{"kind":"none"},"distance":0.1}}';
    const savedStep: IAutoMovieIntent = {
      ...step,
      until: AutoMovieEngineScheduleCut.normalize(
        JSON.parse(savedCut) as unknown,
      ),
    };
    const anchor: IAutoMovieIntent = { ...kick(), anchor: "saved-kick" };
    const stand: IAutoMovieIntent = {
      subject: "a",
      capability: "stand",
      until: { type: "share", ratio: 1 },
    };
    const seen: IAutoMovieIntent[] = [];
    function record(intent: IAutoMovieIntent): void {
      if (intent.capability === "step") seen.push(intent);
    }
    const restored: IAutoMovieSchedule = admitted(AutoMovieEngineSchedule.resolveResult(
      AutoMovieEngineComposition.sequence(
        anchor,
        AutoMovieEngineComposition.at("saved-kick", savedStep, -0.5, {
          align: "start",
        }),
        savedStep,
        stand,
      ),
      {
        timing: (intent, context): ReturnType<IAutoMovieScheduleLaws["timing"]> => {
          record(intent);
          return laws.timing(intent, context);
        },
        align: (intent, _instant, target): number => {
          record(intent);
          return target;
        },
        until: (intent): number | undefined => {
          record(intent);
          return intent.until?.type === "proximity" ? 0.25 : undefined;
        },
        outcome: (entry): undefined => {
          record(entry.intent);
          return undefined;
        },
        state: (entry): void => record(entry.intent),
      },
    ));
    const [placedAnchor, alignedStep, nextStep, placedStand] = restored.entries;
    assert.ok(seen.length === 9 &&
        seen.every((intent) => intent === savedStep) &&
        alignedStep!.intent === savedStep &&
        nextStep!.intent === savedStep &&
        savedStep.until?.type === "proximity" &&
        placedAnchor!.intent === anchor &&
        placedStand!.intent === stand, "saved cut has one tagged intent across laws and entries");
    assert.ok(close(alignedStep!.start, 0.5) &&
        close(alignedStep!.end, 0.75) &&
        close(nextStep!.start, 0.75) &&
        close(nextStep!.end, 1) &&
        close(placedStand!.start, 1) &&
        nextStep!.interruptedBy === placedStand!.index, "saved cut preserves aligned resume and the next interruption");

    function synced(subject: string): IAutoMovieSchedule {
      return admitted(AutoMovieEngineSchedule.resolveResult(
        AutoMovieEngineComposition.parallel(
          { ...kick(), anchor: "k" },
          AutoMovieEngineComposition.sequence(
            { subject: "b", capability: "guard" },
            AutoMovieEngineComposition.at(
              "k",
              { subject, capability: "step" },
              -0.5,
            ),
            { subject: "b", capability: "stand" },
          ),
        ),
        laws,
      ));
    }
    const own: IAutoMovieSchedule = synced("b");
    const ownSteps: readonly IAutoMovieScheduleEntry[] = own.entries.filter(
      (e) => e.subject === "b" && e.intent.capability !== "guard",
    );
    assert.ok(close(ownSteps[0]!.start, 0.5) &&
        close(ownSteps[0]!.end, 1.5) &&
        close(ownSteps[1]!.start, 1.5), "a synced part cuts its own subject's action");
    const other: IAutoMovieSchedule = synced("c");
    assert.ok(close(other.entries.find((e) => e.intent.capability === "stand")!.start, 2), "another subject's synced part keeps the cursor");

    // 10. A cut at the contact's own event keeps the contact.
    const seated: IAutoMovieScheduleEntry = run({
      subject: "a",
      capability: "sit",
      until: { type: "event", event: "seatContact" },
    }).entries[0]!;
    assert.ok(seated.contact === SEATED && seated.end === SEATED, "a cut at the contact's event keeps the contact at the cut");
  });
});
