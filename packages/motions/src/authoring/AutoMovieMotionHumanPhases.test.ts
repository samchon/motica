import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineMotionStack } from "@automovie/engine";
import type {
  IAutoMovieMotionCycle,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPhasesAimed,
  IAutoMovieMotionHumanPhasesTransport,
  IAutoMovieErrorFeasible,
  IAutoMovieMotionInfluence,
  IAutoMovieMotionPhasesCycleSpan,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  HUMAN_TIMING_PAUSES,
} from "../internal/authored-motion-timing/HUMAN_TIMING_PAUSES";
import {
  resolve as humanSkillResolve,
} from "../internal/striking-timing/human-skill/resolve";
import { captureRefusal } from "../internal/test/motions/captureRefusal";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { AutoMovieMotionHumanPhases } from "./AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanVariation } from "./AutoMovieMotionHumanVariation";
import { isHumanMotionAbort, type HumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";

/**
 * The phase builder lays a reach to a contact and back on one clock at the
 * performer's manner, read by the contact's names.
 *
 * Scenarios:
 *
 * 1. A wait, an aimed approach, a hold and an aimed release lay out the
 *    instants `start`, `approach`, `contact`, `release` and `end` in that
 *    order, the wait and the hold keeping their seconds.
 * 2. Under the neutral manner, the aimed approach and release each take the
 *    performer's own time for an aimed movement of that reach to that target,
 *    at a novice's skill and at an elite's.
 * 3. Progress between two instants is minimum-jerk: 0 at the opening, 1 at
 *    the close and one half at the midpoint, with uniform progress beside it.
 * 4. The events name `approach`, `contact` and `release` at the local seconds
 *    of the phrase's `strokeStart`, `stroke` and `strokeEnd`.
 * 5. With no wait and no hold, the approach opens at the action's start and the
 *    release at the contact, both aimed phases still taking the aimed time.
 * 6. Each named pause (`none`, `brief`, `beat`, `long`) is its timing table's
 *    seconds, `none` none at all and each longer than the one before.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the instants, the aimed time, the progress and the events.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the phases from a performer's context and reads their instants, progress and events.
 * @evidence contracts/development/testing.md#independent-expectations The aimed time is the performer's own aimed time for the reach and the handle (`AutoMovieMotionHumanVariation.accuracy`); minimum-jerk progress is one half at a window's midpoint by its symmetry.
 */
describe("phases", () => {
  /** The reach to a cup's handle and its width, metres. */
  const REACH: number = 0.45;

  const HANDLE: number = 0.03;

  test("The phase builder lays a reach to a contact and back on one clock at the performer's manner, read by the contact's names", async () => {
    const body = await humanFixtureBody("m-average");
    const spec: IAutoMovieMotionHumanPhases.ISpec = {
      delay: 0.2,
      approach: { type: "aimed", reach: REACH, target: HANDLE },
      hold: 0.5,
    };

    for (const level of ["novice", "elite"] as const) {
      const context = {
        ...motionActionContext(body, {}),
        skill: humanSkillResolve({ type: "level", level }, "unit"),
      };
      // The performer's own aimed time for the reach and the handle.
      const aimed: number = requireMotionValue(AutoMovieMotionHumanVariation.accuracy(context, {
        distance: REACH,
        target: HANDLE,
      })).duration;
      const phases: IAutoMovieMotionHumanPhases = AutoMovieMotionHumanPhases.of(
        context,
        spec,
      );
      const at = (instant: IAutoMovieMotionHumanPhases.Instant): number =>
        phases.time(instant);
      assert.ok(at("start") === 0 &&
          nclose(at("approach"), 0.2) &&
          at("approach") < at("contact") &&
          nclose(at("release") - at("contact"), 0.5) &&
          at("release") < at("end") &&
          nclose(at("end"), phases.end), `${level}: the instants lie in order, the wait and the hold kept`);
      assert.ok(nclose(at("contact") - at("approach"), aimed) &&
          nclose(at("end") - at("release"), aimed), `${level}: the aimed approach and release take the performer's aimed time`);
      const ratio = phases.ratio("approach", "contact");
      const linear = phases.linear("approach", "contact");
      const middle: number = (at("approach") + at("contact")) / 2;
      assert.ok(ratio(at("approach")) === 0 &&
          ratio(at("contact")) === 1 &&
          nclose(ratio(middle), 0.5) &&
          nclose(linear(middle), 0.5) &&
          ratio(at("approach") + 0.1 * (at("contact") - at("approach"))) <
            linear(at("approach") + 0.1 * (at("contact") - at("approach"))), `${level}: progress is minimum-jerk between two instants`);
      const events = phases.events();
      const eventTime = (name: string): number | undefined =>
        events.find((event) => event.name === name)?.time;
      assert.ok(eventTime("approach") === eventTime("strokeStart") &&
          eventTime("contact") === eventTime("stroke") &&
          eventTime("release") === eventTime("strokeEnd") &&
          eventTime("approach") === at("approach") &&
          eventTime("contact") === at("contact") &&
          eventTime("release") === at("release"), `${level}: the contact events lie at the phrase's own seconds`);

      // With no wait and no hold the approach opens the action and the
      // release opens at the contact.
      const bare: IAutoMovieMotionHumanPhases = AutoMovieMotionHumanPhases.of(
        context,
        { approach: { type: "aimed", reach: REACH, target: HANDLE } },
      );
      assert.ok(bare.time("approach") === 0 &&
          bare.time("release") === bare.time("contact") &&
          nclose(bare.time("contact"), aimed) &&
          nclose(bare.time("end") - bare.time("release"), aimed), `${level}: no wait and no hold put the approach at the start and the release at the contact`);
    }

    const PAUSES = ["none", "brief", "beat", "long"] as const;
    const pauses: number[] = PAUSES.map(AutoMovieMotionHumanPhases.pause);
    assert.ok(PAUSES.every(
        (name: (typeof PAUSES)[number], i: number): boolean =>
          pauses[i] === HUMAN_TIMING_PAUSES[name],
      ) &&
        pauses[0] === 0 &&
        pauses.every((s: number, i: number): boolean => i === 0 || s > pauses[i - 1]!), "a named pause is its timing table's seconds, none 0 and each longer than the last");
  });
});

/**
 * A phase pinned to end at an action second ends there whatever the phases
 * before it drew under the manner, and is refused when it would open after
 * that second.
 *
 * Scenarios, a catch whose contact is pinned to an intercept at 1.0 s:
 *
 * 1. After a moving 0.5 s `track`, the `close` phase pinned at 1.0 s ends
 *    exactly at 1.0 s, at a novice's and an elite's manner alike, and the
 *    0.3 s `absorb` after it starts there.
 * 2. Two pinned phases in a row (0.8 s, then 1.0 s) end at their seconds.
 * 3. A fixed 1.2 s `track` before a phase pinned at 1.0 s is refused on
 *    `phases[1].length`, accepting a second from 1.2 s on.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the pin under the manner, chained pins and the refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Builds phases from performers' contexts and reads their instants and the refusal.
 * @evidence contracts/development/testing.md#independent-expectations The pinned seconds are the inputs; the refusal's lower bound is the fixed track's 1.2 s.
 */
describe("phases at", () => {
  test("A phase pinned to end at an action second ends there whatever the phases before it drew under the manner, and is refused when it would open after that second", async () => {
    const body = await humanFixtureBody("m-average");
    for (const level of ["novice", "elite"] as const) {
      const context = {
        ...motionActionContext(body, {}),
        skill: humanSkillResolve({ type: "level", level }, "unit"),
      };
      const caught: IAutoMovieMotionHumanPhases<
        "track" | "close" | "absorb" | "start" | "end"
      > = AutoMovieMotionHumanPhases.sequence(context, {
        phases: [
          { name: "track", length: 0.5 },
          { name: "close", length: { type: "at", time: 1.0 } },
          { name: "absorb", length: 0.3, fixed: true },
        ],
      });
      assert.ok(nclose(caught.time("absorb"), 1.0) &&
          caught.time("close") < 1.0 &&
          nclose(caught.end, 1.3), `${level}: the pinned phase ends at its second`);
      const chained: IAutoMovieMotionHumanPhases<
        "track" | "first" | "second" | "start" | "end"
      > = AutoMovieMotionHumanPhases.sequence(context, {
        phases: [
          { name: "track", length: 0.4 },
          { name: "first", length: { type: "at", time: 0.8 } },
          { name: "second", length: { type: "at", time: 1.0 } },
        ],
      });
      assert.ok(nclose(chained.time("second"), 0.8) && nclose(chained.end, 1.0), `${level}: chained pins end at their seconds`);
    }

    let found: HumanMotionAbort | null = null;
    try {
      AutoMovieMotionHumanPhases.sequence(motionActionContext(body, {}), {
        phases: [
          { name: "track", length: 1.2, fixed: true },
          { name: "close", length: { type: "at", time: 1.0 } },
        ],
      });
    } catch (error: unknown) {
      if (!(isHumanMotionAbort(error))) throw error;
      found = error;
    }
    assert.ok(found !== null &&
        found.kind === "parameter" &&
        found.axis === "phases[1].length" &&
        found.feasible?.kind === "range" &&
        nclose(found.feasible.minimum ?? 0, 1.2), "a pin before its phase opens is refused");
  });
});

/**
 * A cycle span locks a phase to an entity's published cycle: it lasts until
 * the cycle, having reached its opening share, reaches its closing one, the
 * manner never varies it, and spans laid end to end stay on the cycle's
 * shares.
 *
 * Scenarios, beside a horse whose stride turns every 0.8 s with phase 0.1 at
 * film second 0, for an action starting at film second 0.3 (stride phase
 * 0.475):
 *
 * 1. A sequence of `rise` (shares 0.5 to 1) and `sit` (1 to 1.5) gives `rise`
 *    (1 - 0.475) * 0.8 = 0.42 s and `sit` 0.4 s: `sit` opens at film second
 *    0.72, where the stride's phase is 0, and the action ends where it is
 *    0.5.
 * 2. For a novice at half pace and an elite at double pace, a moving 0.5 s
 *    `lead` becomes 1 s and 0.25 s. `rise` and `sit` still close at the next
 *    eligible stride phases 0 and 0.5.
 * 3. A span closing at or before it opens is refused on
 *    `phases[0].length.end`; a context reading no entity, and a horse with no
 *    `canter` cycle, are refused as `participant` on `phases[0].length`.
 * 4. A cycle halted at the action's start, whose phase stays and whose period
 *    is unbounded, never reaches the closing share and is refused as
 *    `participant` on `phases[0].length`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the span's length, the lock under the manner and each refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Builds phases from a context whose entity reader publishes a constant-period cycle, and reads their instants and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The lengths are the share differences times the 0.8 s period, from the stride phase at the action's start computed by hand.
 */
describe("phases cycle", () => {
  /** The horse's stride period, seconds, and its phase at film second 0. */
  const PERIOD: number = 0.8;

  const OFFSET: number = 0.1;

  /** The action's film start, seconds. */
  const START: number = 0.3;

  /*
   * The horse's unwrapped stride turns at a film second.
   */
  function turns(seconds: number): number {
    return OFFSET + seconds / PERIOD;
  }

  test("A cycle span locks a phase to an entity's published cycle: it lasts until the cycle, having reached its opening share, reaches its closing one, the manner never varies it, and spans laid end to end stay on the cycle's shares", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const stride: IAutoMovieMotionCycle = {
      name: "stride",
      phase: (seconds: number): number => {
        const turn: number = turns(seconds);
        return turn - Math.floor(turn);
      },
      count: (seconds: number): number => Math.floor(turns(seconds)),
      period: (): number => PERIOD,
      footfalls: (): readonly IAutoMovieMotionCycle.IFootfall[] => [],
    };
    // A stride halted for good at the action's start: its phase stays and its
    // period is unbounded, so it never reaches another share.
    const haltPhase: number = stride.phase(START);
    const haltCount: number = stride.count(START);
    const halt: IAutoMovieMotionCycle = {
      name: "halt",
      phase: (): number => haltPhase,
      count: (): number => haltCount,
      period: (): number => Number.POSITIVE_INFINITY,
      footfalls: (): readonly IAutoMovieMotionCycle.IFootfall[] => [],
    };
    const rest: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const frame = (): IAutoMovieRigidTransform => rest;
    const reader: IAutoMovieMotionEntityReader = {
      entity: "horse",
      root: frame,
      link: () => frame,
      site: () => frame,
      segment: () => frame,
      rate: () => () => null,
      cycle: (name: string): IAutoMovieMotionCycle | undefined =>
        name === "stride" ? stride : name === "halt" ? halt : undefined,
      instant: () => undefined,
      claims: () => [],
      restsThrough: () => false,
    };
    const aloneContext: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { offset: START },
    );
    const context: IAutoMovieMotionHumanActionContext = {
      ...aloneContext,
      entity: (name: string): IAutoMovieMotionEntityReader => {
        assert.deepEqual(name, "horse", "cycle owner");
        return reader;
      },
    };
    const span = (
      start: number,
      end: number,
      cycle: string = "stride",
    ): IAutoMovieMotionPhasesCycleSpan => ({
      type: "cycle",
      entity: "horse",
      cycle,
      start,
      end,
    });
    // Whether the stride is at a share at an action second, across its wrap.
    const on = (seconds: number, share: number): boolean => {
      const gap: number = (((stride.phase(START + seconds) - share) % 1) + 1) % 1;
      return Math.min(gap, 1 - gap) < 1e-9;
    };

    const locked = AutoMovieMotionHumanPhases.sequence(context, {
      phases: [
        { name: "rise", length: span(0.5, 1) },
        { name: "sit", length: span(1, 1.5) },
      ],
    });
    assert.ok(nclose(locked.time("sit"), (1 - 0.475) * PERIOD) &&
        nclose(locked.end - locked.time("sit"), 0.5 * PERIOD) &&
        on(locked.time("sit"), 0) &&
        on(locked.end, 0.5), "the spans last until the stride reaches their closing shares");

    // At film seconds 1.3 and 0.55 the next opening turns are 2.5 and 1.5.
    for (const [level, proficiency, pace, closingTurn] of [
      ["novice", 0, 0.5, 3],
      ["elite", 1, 2, 2],
    ] as const) {
      const led = AutoMovieMotionHumanPhases.sequence(
        { ...context, skill: motionActionContext.skill(proficiency, "unit") },
        {
          manner: { pace },
          phases: [
            { name: "lead", length: 0.5 },
            { name: "rise", length: span(0.5, 1) },
            { name: "sit", length: span(1, 1.5) },
          ],
        },
      );
      assert.ok(nclose(led.time("rise"), 0.5 / pace) &&
          nclose(led.time("sit"), (closingTurn - OFFSET) * PERIOD - START) &&
          on(led.time("sit"), 0) &&
          on(led.end, 0.5) &&
          nclose(led.end - led.time("sit"), 0.5 * PERIOD), `${level} at pace ${pace}: the spans close on the stride's shares`);
    }

    const refusal = (
      run: () => unknown,
    ): HumanMotionAbort | null =>
      captureRefusal(isHumanMotionAbort, run);
    const reversed = refusal(() =>
      AutoMovieMotionHumanPhases.sequence(context, {
        phases: [{ name: "rise", length: span(0.5, 0.5) }],
      }),
    );
    const alone = refusal(() =>
      AutoMovieMotionHumanPhases.sequence(aloneContext, {
        phases: [{ name: "rise", length: span(0, 0.5) }],
      }),
    );
    const missing = refusal(() =>
      AutoMovieMotionHumanPhases.sequence(context, {
        phases: [{ name: "rise", length: span(0, 0.5, "canter") }],
      }),
    );
    const halted = refusal(() =>
      AutoMovieMotionHumanPhases.sequence(context, {
        phases: [{ name: "rise", length: span(0.5, 1, "halt") }],
      }),
    );
    assert.ok(reversed?.kind === "parameter" &&
        reversed.axis === "phases[0].length.end" &&
        alone?.kind === "participant" &&
        alone.axis === "phases[0].length" &&
        missing?.kind === "participant" &&
        missing.axis === "phases[0].length" &&
        halted?.kind === "participant" &&
        halted.axis === "phases[0].length", "a span that does not close after it opens, an unreadable cycle and a halted one are refused");
  });
});

/**
 * The phases' influence weighs a modifier over two of their instants: 0
 * outside its window, its peak between the ramps, and minimum-jerk on each
 * ramp, so the weight and its first two derivatives are continuous at all
 * four corners.
 *
 * Scenarios, on a reach with a 0.2 s wait, a 0.6 s approach, a 0.5 s hold and
 * a 0.4 s release:
 *
 * 1. An influence from `approach` to `release` with no ramps or peak given
 *    spans 0.2 to 1.3 s, ramps over 0.1 of the window each way and peaks at 1.
 * 2. Its weight is 0 before, at and after the window's ends, 1 on the
 *    plateau, and one half of the peak at each ramp's midpoint.
 * 3. At each of the four corners the weight's first and second derivatives,
 *    by finite differences on the ramp's side, vanish against the ramp's own
 *    scale (the flat side's are 0).
 * 4. A peak of 0.6 with no rise steps the weight to 0.6 at the window's
 *    opening and keeps it there until the fall.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the defaults, the values, the corner smoothness and the step.
 * @evidence contracts/development/testing.md#behavioral-verification Builds an influence from a performer's phases and reads its weight over time.
 * @evidence contracts/development/testing.md#independent-expectations The ramp shares and the half-peak midpoints follow from the window and the minimum-jerk profile's symmetry; the corner derivatives of 10u³ − 15u⁴ + 6u⁵ vanish at u = 0 and u = 1.
 */
describe("phases influence", () => {
  test("The phases' influence weighs a modifier over two of their instants: 0 outside its window, its peak between the ramps, and minimum-jerk on each ramp, so the weight and its first two derivatives are continuous at all four corners", async () => {
    const body = await humanFixtureBody("m-average");
    const phases: IAutoMovieMotionHumanPhases = AutoMovieMotionHumanPhases.of(
      motionActionContext(body, {}),
      { delay: 0.2, approach: 0.6, hold: 0.5, release: 0.4 },
    );
    const from: number = phases.time("approach");
    const to: number = phases.time("release");
    const window: number = to - from;

    const influence: IAutoMovieMotionInfluence = requireMotionValue(phases.influence({
      start: "approach",
      end: "release",
    }));
    assert.ok(nclose(from, 0.2) &&
        nclose(to, 1.3) &&
        influence.start === from &&
        influence.end === to &&
        nclose(influence.rise, 0.1 * window) &&
        nclose(influence.fall, 0.1 * window) &&
        influence.peak === 1, "the defaults span the instants with 0.1 ramps and a peak of 1");

    const weight = AutoMovieEngineMotionStack.prepareWeight(influence);
    assert.ok(weight(0) === 0 &&
        weight(from) === 0 &&
        weight(to) === 0 &&
        weight(phases.end) === 0 &&
        weight((from + to) / 2) === 1 &&
        nclose(weight(from + influence.rise / 2), 0.5) &&
        nclose(weight(to - influence.fall / 2), 0.5), "the weight is 0 outside the window, the peak inside, half at each ramp's midpoint");

    // Each corner is approached from the ramp's side: a step of h = 1e-5 of the
    // ramp leaves the first derivative 10·peak·(h/r)²/r and the second
    // 60·peak·(h/r)/r², both below 1e-3 of the ramp's own scale.
    const corners: readonly [string, number, number, number][] = [
      ["the rise's opening", from, 1, influence.rise],
      ["the rise's close", from + influence.rise, -1, influence.rise],
      ["the fall's opening", to - influence.fall, 1, influence.fall],
      ["the fall's close", to, -1, influence.fall],
    ];
    for (const [name, corner, side, ramp] of corners) {
      const h: number = 1e-5 * ramp;
      const w0: number = weight(corner);
      const w1: number = weight(corner + side * h);
      const w2: number = weight(corner + 2 * side * h);
      assert.ok(Math.abs((w1 - w0) / h) <= 1e-3 / ramp &&
          Math.abs((w2 - 2 * w1 + w0) / (h * h)) <= 1e-3 / (ramp * ramp), `the weight is C² at ${name}`);
    }

    const stepped: IAutoMovieMotionInfluence = requireMotionValue(phases.influence({
      start: "approach",
      end: "release",
      rise: 0,
      peak: 0.6,
    }));
    const step = AutoMovieEngineMotionStack.prepareWeight(stepped);
    assert.ok(step(from) === 0.6 &&
        step(from + 0.5 * window) === 0.6 &&
        step(from - 1e-9) === 0, "no rise steps the weight to its peak at the opening");
  });
});

/**
 * The phase builder refuses phases it cannot lay out as `parameter`
 * refusals on the axis at fault, each with one repair, whatever the seed.
 *
 * Scenarios, each at two seeds:
 *
 * 1. A reach with every length 0 is refused on `spec`; a negative hold on
 *    `spec.hold`, accepting 0 s and more; an added name `release` for the
 *    contact on `spec.names.contact`.
 * 2. A sequence repeating a name is refused on that phase's `phases[i].name`,
 *    one naming `end` on its own, and a negative length on
 *    `phases[i].length`.
 * 3. An influence closing at or before its opening is refused on `end`,
 *    accepting seconds after the opening; ramps longer than the window on
 *    `rise`, accepting up to the window less the fall; a peak of 1.2 on
 *    `peak`, accepting 0 to 1.
 * 4. Every refusal's fix is one sentence.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each refused axis, its feasible range and the repair.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the builder with each faulty input and reads the refusal's fields.
 * @evidence contracts/development/testing.md#independent-expectations The axes and ranges are read from the inputs: the fall's default is 0.1 of the window, so a rise may take at most 0.9 of it.
 */
describe("phases refusal", (): void => {
  test("The phase builder refuses phases it cannot lay out as `parameter` refusals on the axis at fault, each with one repair, whatever the seed", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const seed of ["unit", "other"]) {
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { seed, offset: 5 });
      function refusal(run: () => unknown): HumanMotionAbort | null {
        try {
          run();
        } catch (error: unknown) {
          if (isHumanMotionAbort(error)) return error;
          throw error;
        }
        return null;
      }
      function refused(
        title: string,
        run: () => unknown,
        axis: string,
        feasible?: IAutoMovieErrorFeasible,
      ): void {
        const found: HumanMotionAbort | null = refusal(run);
        assert.ok(found !== null &&
            found.kind === "parameter" &&
            found.axis === axis &&
            (feasible === undefined ||
              JSON.stringify(found.feasible) === JSON.stringify(feasible)) &&
            found.fix.length > 0 &&
            !found.fix.includes(". "), `${seed}: ${title}`);
      }

      refused(
        "a reach of no length",
        () => AutoMovieMotionHumanPhases.of(context, { approach: 0 }),
        "spec",
      );
      refused(
        "a negative hold",
        () =>
          AutoMovieMotionHumanPhases.of(context, { approach: 0.5, hold: -0.1 }),
        "spec.hold",
        { kind: "range", minimum: 0, maximum: null, unit: "s" },
      );
      refused(
        "an added name that repeats an instant",
        () =>
          AutoMovieMotionHumanPhases.of(context, {
            approach: 0.5,
            names: { contact: "release" },
          }),
        "spec.names.contact",
      );
      function declined(
        title: string,
        result: IAutoMovieResult<unknown, IAutoMovieMotionError, null>,
        axis: string,
        feasible?: IAutoMovieErrorFeasible,
      ): void {
        assert.ok(!result.success, title);
        assert.equal(result.value, null);
        const finding: IAutoMovieMotionError = readMotionFinding(result);
        assert.equal(finding.kind, "parameter", title);
        assert.equal(finding.axis, axis, title);
        assert.equal(finding.path, axis, title);
        assert.equal(finding.location?.subject, context.subject, title);
        if (feasible !== undefined) assert.deepEqual(finding.feasible, feasible, title);
        assert.ok(finding.fix.length > 0 && !finding.fix.includes(". "), title);
      }
      declined(
        "a repeated phase name",
          AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [
              { name: "lift", length: 0.4 },
              { name: "hold", length: 0.5 },
              { name: "lift", length: 0.4 },
            ],
          }),
        "phases[2].name",
      );
      declined(
        "a reserved phase name",
          AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "end", length: 0.4 }],
          }),
        "phases[0].name",
      );
      declined(
        "a negative phase length",
          AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [
              { name: "lift", length: 0.4 },
              { name: "hold", length: -0.5 },
            ],
          }),
        "phases[1].length",
      );

      const phases: IAutoMovieMotionHumanPhases = AutoMovieMotionHumanPhases.of(
        context,
        { delay: 0.2, approach: 0.6, hold: 0.5, release: 0.4 },
      );
      const from: number = phases.time("approach");
      const window: number = phases.time("release") - from;
      assert.ok(phases.time("start") < from, `${seed}: the influence opens after the start`);
      declined(
        "an influence closing before it opens",
          phases.influence({
            start: "approach",
            end: "start",
          }),
        "end",
        {
          kind: "range",
          minimum: from,
          maximum: null,
          unit: "s",
          open: "minimum",
        },
      );
      declined(
        "an influence closing when it opens",
        phases.influence({ start: "approach", end: "approach" }),
        "end",
        {
          kind: "range",
          minimum: from,
          maximum: null,
          unit: "s",
          open: "minimum",
        },
      );
      declined(
        "ramps longer than the window",
          phases.influence({
            start: "approach",
            end: "release",
            rise: window,
          }),
        "rise",
        {
          kind: "range",
          minimum: 0,
          maximum: window - 0.1 * window,
          unit: "s",
        },
      );
      declined(
        "a peak above 1",
          phases.influence({
            start: "approach",
            end: "release",
            peak: 1.2,
          }),
        "peak",
        { kind: "range", minimum: 0, maximum: 1, unit: "" },
      );
    }
  });
});

/**
 * Named phases lay out an action whose shape is not a single reach on one
 * clock: each name opens its phase, a still or fixed phase keeps its length
 * under the manner, a timed moving phase takes the performer's own time under
 * the neutral manner, a silent phase is an instant but no event, and an added
 * name is one more name for its instant.
 *
 * Scenarios, steadying a ladder (walk 1.2 s, an aimed grip, a 2 s steady hold,
 * a transported release):
 *
 * 1. With every phase still, the instants are the running sum of the lengths:
 *    `start` and `walk` at 0, `grip` at 1.2, `steady` at 1.2 plus the grip's
 *    aimed time, `release` 2 s later and `end` after the release's transport
 *    time.
 * 2. With the grip and the release moving and the walk fixed, at a novice's and an
 *    elite's skill alike, the instants lie in order, the walk and the steady
 *    hold keep their 1.2 s and 2 s, and the grip and the release take the
 *    performer's own aimed and free-space times.
 * 3. Progress between two named instants is minimum-jerk: 0 at the opening, 1 at
 *    the close and one half at the midpoint.
 * 4. With the walk silent and `steady` also named `braced`, the events are `grip`,
 *    `steady`, `braced` and `release` at their instants' shares, with no `walk`
 *    at 0; `braced` reads as `steady` everywhere.
 * 5. The same context lays out the same instants twice.
 * 6. Under a manner of pace 2 (no variation, no Flow), the moving grip and release
 *    take half their neutral seconds, the still steady hold too (its hold
 *    factor is the tempo when Flow is 0), while the fixed walk keeps 1.2 s; a
 *    phase given as a skill range halves as well.
 * 7. A zero-length touch and its release keep distinct events at second 1 of a
 *    four-second action. The touch is complete at that exact second.
 * 8. A phase set by action tempo keeps its measured seconds under a separate
 *    manner, while a neighboring ordinary phase also takes the manner's pace.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the running sum, the still, fixed and timed phases, the progress, the events and names, and the repeat.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the phases from a performer's context and reads their instants, progress and events.
 * @evidence contracts/development/testing.md#independent-expectations The running sums are added by hand from the lengths and the performer's own aimed and free-space times (`AutoMovieMotionHumanVariation`); minimum-jerk progress is one half at a window's midpoint by its symmetry.
 */
describe("phases sequence", () => {
  /** The walk to a ladder's base and the steady hold on it, seconds. */
  const WALK: number = 1.2;

  const STEADY: number = 2;

  /** The grip's reach and target width, metres. */
  const GRIP: IAutoMovieMotionHumanPhasesAimed = {
    type: "aimed",
    reach: 0.4,
    target: 0.03,
  };

  /** The release's free-space travel, metres. */
  const RELEASE: IAutoMovieMotionHumanPhasesTransport = {
    type: "transport",
    reach: 0.4,
  };

  /** The phase names in order, with `start` and `end`. */
  const INSTANTS = ["start", "walk", "grip", "steady", "release", "end"] as const;

  test("Named phases lay out an action whose shape is not a single reach on one clock: each name opens its phase, a still or fixed phase keeps its length under the manner, a timed moving phase takes the performer's own time under the neutral manner, a silent phase is an instant but no event, and an added name is one more name for its instant", async () => {
    const body = await humanFixtureBody("m-average");
    // The trained performer's own times for the grip and the release.
    const trained = {
      ...motionActionContext(body, {}),
      skill: humanSkillResolve({ type: "level", level: "trained" }, "unit"),
    };
    const grip: number = requireMotionValue(AutoMovieMotionHumanVariation.accuracy(trained, {
      distance: GRIP.reach,
      target: GRIP.target,
    })).duration;
    const release: number = requireMotionValue(AutoMovieMotionHumanVariation.transport(trained, {
      distance: RELEASE.reach,
      target: 0,
    })).duration;
    const lay = (
      level: "novice" | "trained" | "elite",
      still: boolean,
    ): IAutoMovieMotionHumanPhases<(typeof INSTANTS)[number] | "braced"> =>
      AutoMovieMotionHumanPhases.sequence(
        {
          ...motionActionContext(body, {}),
          skill: humanSkillResolve({ type: "level", level }, "unit"),
        },
        {
          phases: [
            { name: "walk", length: WALK, still, fixed: true, event: false },
            { name: "grip", length: GRIP, still },
            { name: "steady", length: STEADY, still: true },
            { name: "release", length: RELEASE, still },
          ],
          names: { steady: "braced" },
        },
      );

    const held = lay("trained", true);
    const sums: readonly number[] = [
      0,
      0,
      WALK,
      WALK + grip,
      WALK + grip + STEADY,
      WALK + grip + STEADY + release,
    ];
    assert.ok(INSTANTS.every((name, i: number): boolean =>
        nclose(held.time(name), sums[i]!),
      ) && nclose(held.end, sums.at(-1)!), "still phases: the instants are the running sum of the lengths");

    for (const level of ["novice", "elite"] as const) {
      const phases = lay(level, false);
      const own = {
        ...motionActionContext(body, {}),
        skill: humanSkillResolve({ type: "level", level }, "unit"),
      };
      const ownGrip: number = requireMotionValue(AutoMovieMotionHumanVariation.accuracy(own, {
        distance: GRIP.reach,
        target: GRIP.target,
      })).duration;
      const ownRelease: number = requireMotionValue(AutoMovieMotionHumanVariation.transport(own, {
        distance: RELEASE.reach,
        target: 0,
      })).duration;
      const at = phases.time;
      assert.ok(at("start") === 0 &&
          at("walk") === 0 &&
          at("walk") < at("grip") &&
          at("grip") < at("steady") &&
          at("steady") < at("release") &&
          at("release") < at("end") &&
          nclose(at("end"), phases.end), `${level}: the instants lie in order`);
      assert.ok(nclose(at("grip") - at("walk"), WALK) &&
          nclose(at("release") - at("steady"), STEADY) &&
          nclose(at("steady") - at("grip"), ownGrip) &&
          nclose(at("end") - at("release"), ownRelease), `${level}: the fixed walk and the steady hold keep their lengths, the timed phases their own times`);
      const ratio = phases.ratio("grip", "steady");
      const middle: number = (at("grip") + at("steady")) / 2;
      assert.ok(ratio(at("grip")) === 0 &&
          ratio(at("steady")) === 1 &&
          nclose(ratio(middle), 0.5), `${level}: progress is minimum-jerk between two named instants`);
      const events = phases.events();
      assert.deepEqual(events
          .map((event) => event.name)
          .sort((a: string, b: string): number => a.localeCompare(b)), ["braced", "grip", "release", "steady"], `${level}: the events are the named phases and the added name, the silent walk left out`);
      assert.ok(events.every((event): boolean =>
          nclose(event.time, at(event.name as never)),
        ) &&
          at("braced") === at("steady") &&
          phases.ratio("grip", "braced")(middle) ===
            ratio(middle), `${level}: each event lies at its instant's second; the added name reads as its instant`);
      const again = lay(level, false);
      assert.deepEqual(INSTANTS.map(again.time), INSTANTS.map(at), `${level}: the same context lays out the same instants`);
    }

    // A pace of 2 halves every moving phase and, with no Flow, every hold; a
    // fixed phase keeps its seconds.
    const paced = (pace: number) =>
      AutoMovieMotionHumanPhases.sequence(trained, {
        phases: [
          { name: "walk", length: WALK, fixed: true, event: false },
          { name: "grip", length: GRIP },
          { name: "steady", length: STEADY, still: true },
          { name: "release", length: RELEASE },
        ],
        manner: { pace },
      });
    const neutral = paced(1);
    const fast = paced(2);
    const span = (
      phases: typeof neutral,
      from: "walk" | "grip" | "steady" | "release",
      to: "grip" | "steady" | "release" | "end",
    ): number => phases.time(to) - phases.time(from);
    assert.ok(nclose(
        span(fast, "grip", "steady"),
        span(neutral, "grip", "steady") / 2,
        1e-12,
      ) &&
        nclose(
          span(fast, "release", "end"),
          span(neutral, "release", "end") / 2,
          1e-12,
        ) &&
        nclose(span(fast, "walk", "grip"), WALK, 1e-12) &&
        nclose(span(fast, "steady", "release"), STEADY / 2, 1e-12), "a pace of 2 halves the moving phases and the hold and keeps the fixed one");

    // A ranged phase is the performer's own time, which the pace scales too.
    const ranged = (pace: number): number =>
      AutoMovieMotionHumanPhases.sequence(trained, {
        phases: [
          {
            name: "sweep",
            length: {
              type: "range",
              range: {
                key: "test.sweep",
                novice: 1.2,
                elite: 0.8,
                unit: "s",
                source: { type: "cited", citation: "a test range" },
              },
            },
          },
        ],
        manner: { pace },
      }).end;
    assert.ok(nclose(ranged(2), ranged(1) / 2, 1e-12), "a pace of 2 halves a ranged phase");

    const synchronized = AutoMovieMotionHumanPhases.sequence(
      { ...trained, tempo: 1.5 },
      {
        manner: { pace: 2 },
        phases: [
          { name: "carry", length: { type: "action-tempo", seconds: 0.8 } },
          { name: "release", length: 0.8 },
        ],
      },
    );
    assert.ok(nclose(synchronized.time("release"), 1.2, 1e-12) &&
        nclose(synchronized.end, 1.8, 1e-12), "the synchronized phase applies action tempo alone");

    const touch = AutoMovieMotionHumanPhases.sequence(trained, {
      phases: [
        { name: "reach", length: 1, fixed: true, event: false },
        { name: "touch", length: 0, fixed: true },
        { name: "release", length: 3, fixed: true },
      ],
    });
    assert.deepEqual(touch.events(), [
        { name: "touch", time: 1 },
        { name: "release", time: 1 },
      ], "coincident events keep their authored order");
    const ratio = touch.ratio("touch", "release");
    assert.ok(ratio(1.25) === 1 &&
        ratio(1) === 1 &&
        ratio(0.75) === 0 &&
        ratio(1) === 1, "the touch is complete at its exact and repeated second");
  });
});

/**
 * A shape is a scalar keyed at instants: held before its first key and after
 * its last, a quintic via-point spline between them that never overshoots its
 * keys; progress over a non-time scalar is the same profile over a span of
 * values.
 *
 * Scenarios, a handspring's back arch over fixed phases `reach` (0.4 s),
 * `arch` (0.6 s) and `snap` (0.3 s):
 *
 * 1. Keys 0 degrees at `reach`, 40 at `arch` and 0 at `snap` read 0 before
 *    0.4 s, exactly 40 at 1.0 s, 0 from 1.3 s, and 20 at the midpoint of
 *    each ramp (0.7 s and 1.15 s).
 * 2. Its rate is 0 at every key: the finite-difference rate beside 0.4, 1.0
 *    and 1.3 s stays below 1e-3 of the ramp's scale (40 degrees over 0.6 s).
 * 3. Keys 0, 20 and 40 pass through 20 at 1.0 s at a rate matched on both
 *    sides, and rest there with `through: false`; the spline stays within
 *    [0, 40], and keys 0, 40, 40 hold 40 from 1.0 s without overshooting.
 * 4. Progress over a non-time scalar from 90 to 30 degrees is 0 at 90 and
 *    beyond, 1 at 30 and beyond, one half at 60, a quarter at 75 when linear
 *    and less than that when minimum-jerk.
 * 5. A single key holds its value everywhere; two keys at one instant step
 *    from the first value to the second there.
 * 6. No key is refused on `keys`, and a key before the one listed before it
 *    on `keys[1].time`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the held ends, the exact keys, the midpoints, the rest at the keys, the single key, the step and the refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Builds shapes over fixed phases and reads them over time.
 * @evidence contracts/development/testing.md#independent-expectations The keys' seconds are the running sums of the fixed lengths; minimum-jerk is one half at a ramp's midpoint and at rest at both ends.
 */
describe("phases shape", () => {
  test("A shape is a scalar keyed at instants: held before its first key and after its last, a quintic via-point spline between them that never overshoots its keys; progress over a non-time scalar is the same profile over a span of values", async () => {
    const body = await humanFixtureBody("m-average");
    const phases: IAutoMovieMotionHumanPhases<string> =
      AutoMovieMotionHumanPhases.sequence(motionActionContext(body, {}), {
        phases: [
          { name: "reach", length: 0.4, fixed: true },
          { name: "arch", length: 0.6, fixed: true },
          { name: "snap", length: 0.3, fixed: true },
        ],
      });
    // The keys fall where each phase closes: `arch` opens at 0.4 s.
    const arch: (t: number) => number = requireMotionValue(phases.shape({
      keys: [
        { time: "arch", value: 0 },
        { time: "snap", value: 40 },
        { time: "end", value: 0 },
      ],
    }));
    assert.ok(arch(0) === 0 &&
        arch(0.4) === 0 &&
        arch(1.0) === 40 &&
        arch(1.3) === 0 &&
        nclose(arch(0.7), 20) &&
        nclose(arch(1.15), 20), "held ends, exact keys and half-way midpoints");

    const h: number = 1e-6;
    const scale: number = 40 / 0.6;
    assert.ok([0.4, 1.0, 1.3].every(
        (key: number): boolean =>
          Math.abs(arch(key + h) - arch(key)) / h <= 1e-3 * scale &&
          Math.abs(arch(key) - arch(key - h)) / h <= 1e-3 * scale,
      ), "at rest at every key");

    // A rising key passes through at a rate matched on both sides, unless the
    // author stops there; a hold between two equal keys never overshoots them.
    const rising = (through?: boolean): ((seconds: number) => number) =>
      requireMotionValue(phases.shape({
        keys: [
          { time: "arch", value: 0 },
          {
            time: "snap",
            value: 20,
            ...(through === undefined ? {} : { through }),
          },
          { time: "end", value: 40 },
        ],
      }));
    const flowing = rising();
    const left: number = (flowing(1.0) - flowing(1.0 - h)) / h;
    const right: number = (flowing(1.0 + h) - flowing(1.0)) / h;
    const stopped = rising(false);
    const held: (t: number) => number = requireMotionValue(phases.shape({
      keys: [
        { time: "arch", value: 0 },
        { time: "snap", value: 40 },
        { time: "end", value: 40 },
      ],
    }));
    assert.ok(flowing(1.0) === 20 &&
        left > 1 &&
        Math.abs(left - right) <= 1e-3 * left &&
        Math.abs(stopped(1.0 + h) - stopped(1.0)) / h <= 1e-3 * scale, "an interior key passes through at a matched rate, or rests when stopped");
    assert.ok([...new Array(131).keys()].every((k: number): boolean => {
        const s: number = k / 100;
        return (
          flowing(s) >= -1e-9 &&
          flowing(s) <= 40 + 1e-9 &&
          held(s) <= 40 + 1e-9 &&
          (s < 1.0 || held(s) === 40)
        );
      }), "the spline stays within its keys, and a hold between equal keys stays put");

    const progress: (value: number) => number = requireMotionValue(AutoMovieMotionHumanPhases.prepareProgress({
      from: 90,
      to: 30,
    }));
    const linear: (value: number) => number = requireMotionValue(AutoMovieMotionHumanPhases.prepareProgress({
      from: 90,
      to: 30,
      shape: "linear",
    }));
    assert.ok(progress(90) === 0 && progress(30) === 1 &&
        progress(10) === 1 && progress(100) === 0 &&
        nclose(progress(60), 0.5) && linear(75) === 0.25 && progress(75) < 0.25, "scalar progress clamps outside a descending interval and distinguishes linear from eased progress");

    const single: (t: number) => number = requireMotionValue(phases.shape({ keys: [{ time: "arch", value: 7 }] }));
    const step: (t: number) => number = requireMotionValue(phases.shape({
      keys: [
        { time: "arch", value: 1 },
        { time: "arch", value: 2 },
      ],
    }));
    assert.ok(single(0) === 7 &&
        single(2) === 7 &&
        step(0.39) === 1 &&
        step(0.4) === 2 &&
        step(1) === 2, "a single key holds; two keys at one instant step");

    const none: IAutoMovieMotionError = readMotionFinding(phases.shape({ keys: [] }));
    const reversed: IAutoMovieMotionError = readMotionFinding(phases.shape({
      keys: [
        { time: "snap", value: 0 },
        { time: "arch", value: 1 },
      ],
    }));
    assert.ok(none?.kind === "parameter" &&
        none.axis === "keys" &&
        reversed?.kind === "parameter" &&
        reversed.axis === "keys[1].time", "no key, and a key out of order, are refused");
  });
});
