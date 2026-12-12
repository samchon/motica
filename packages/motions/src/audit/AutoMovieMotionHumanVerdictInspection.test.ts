import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieInspectionDiagnostics,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanVerdictInspection,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import { prepareHumanPlan } from "../internal/action-preparation/prepareHumanPlan";
import { auditStanceMotion } from "../internal/test/motions/auditStanceMotion";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { assertDeepClose } from "../internal/test/motions/assertDeepClose";

describe("audit human verdict inspection", () => {
  /**
   * A verdict report maps to the shared inspection findings and coverage a
   * capture, a delivery and a round diff read.
   *
   * Scenarios:
   *
   * 1. A `slip` finding maps to its identity, performer path, `slip` and `seconds`
   *    measurements with their units and limit, rank equal to the reading and
   *    the same second in the typed film witness.
   * 2. A `partner` finding names both paths and finds checked coverage under its
   *    pair's key.
   * 3. Two `skate` readings of one performer in two spans give one finding at the
   *    worse reading, in metres per second.
   * 4. Three `timing` faults of one performer give one finding listing all three,
   *    with a `faults` measurement of 3, no limit and rank 3.
   * 5. A clean report gives checked coverage of sixteen bounds a performer and
   *    `partner` a pair, and no finding.
   * 6. A performer who swims gives excluded coverage for the nine floor and support
   *    bounds and checked coverage for the other seven.
   * 7. A finding naming a performer not given is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names single and paired measurements, worst-span aggregation, timing faults, clean and swimmer coverage, and an unknown performer refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Maps prepared audit verdict records through the inspection mapper and checks exact identities, paths, numeric measurements, units and coverage.
   * @evidence contracts/development/testing.md#independent-expectations From the authored slip derive 0.02 m at 1.25 s against 0.005 m. The larger skate of 0.5 m/s wins at 3 s and three timing faults give rank 3. Two performers contribute 32 checked bound rows and their pair adds one. A swimmer retains seven checks.
   */
  test("A verdict report maps to the shared inspection findings and coverage a capture, a delivery and a round diff read", () => {
    const performers: IAutoMovieMotionHumanVerdicts.IPerformer[] = [
      { subject: "a", path: "film.performers[0]", airborne: false },
      { subject: "b", path: "film.performers[1]", airborne: false },
    ];
    function finding(
      props: Partial<IAutoMovieMotionHumanVerdicts.IFinding> &
        Pick<IAutoMovieMotionHumanVerdicts.IFinding, "check" | "subject">,
    ): IAutoMovieMotionHumanVerdicts.IFinding {
      return {
        act: "stand",
        instance: 1,
        value: 0.02,
        limit: 0.005,
        time: 1.25,
        where: "lFoot",
        ...props,
      };
    }
    function report(
      ...findings: IAutoMovieMotionHumanVerdicts.IFinding[]
    ): IAutoMovieMotionHumanVerdicts.IReport {
      return {
        clean: findings.length === 0,
        findings,
      };
    }
    function measure(
      found: IAutoMovieInspectionDiagnostics.IFinding,
      name: string,
    ): IAutoMovieInspectionDiagnostics.IMeasurement | undefined {
      return found.witness.measurements?.find(
        (m: IAutoMovieInspectionDiagnostics.IMeasurement): boolean =>
          m.name === name,
      );
    }
    function rowsOf(
      packet: Pick<IAutoMovieInspectionDiagnostics, "coverage">,
      status: string,
    ): string[] {
      return packet.coverage
        .filter(
          (row: IAutoMovieInspectionDiagnostics.ICoverage): boolean =>
            (row.success ? "checked" : row.type) === status,
        )
        .map(
          (row: IAutoMovieInspectionDiagnostics.ICoverage): string =>
            `${row.check}/${row.key}`,
        );
    }

    // 1. A slip finding.
    const slip: ReturnType<
      typeof AutoMovieMotionHumanVerdictInspection.fromReport
    > = AutoMovieMotionHumanVerdictInspection.fromReport(
      report(finding({ check: "slip", subject: "a" })),
      performers,
    );
    assert.deepStrictEqual(slip.findings.length, 1, "one slip finding");
    const one: IAutoMovieInspectionDiagnostics.IFinding = slip.findings[0]!;
    assert.deepStrictEqual([one.check, one.key, one.code, one.paths], ["human-slip", "a", "slip-exceeded", ["film.performers[0]"]], "slip identity");
    assert.deepStrictEqual([one.category, one.confidence], ["error", "confirmed"], "a confirmed error");
    assertDeepClose(measure(one, "slip"), {
      name: "slip",
      value: 0.02,
      limit: 0.005,
      unit: "m",
    }, "slip measurement");
    assertDeepClose(measure(one, "seconds"), {
      name: "seconds",
      value: 1.25,
      unit: "s",
    }, "seconds measurement");
    assert.equal(one.witness.rank, 0.02);
    assert.deepEqual(one.witness.time, { filmTime: 1.25 });

    // 2. A partner finding.
    const partner: ReturnType<
      typeof AutoMovieMotionHumanVerdictInspection.fromReport
    > = AutoMovieMotionHumanVerdictInspection.fromReport(
      report(finding({ check: "partner", subject: "a+b", where: "chest" })),
      performers,
    );
    assert.deepStrictEqual(partner.findings[0]!.paths, [
      "film.performers[0]",
      "film.performers[1]",
    ], "partner names both paths");
    assert.ok(partner.coverage.some(
        (row: IAutoMovieInspectionDiagnostics.ICoverage): boolean =>
          row.check === partner.findings[0]!.check &&
          row.key === partner.findings[0]!.key &&
          row.success,
      ), "partner finds checked coverage under its pair key");

    // 3. Two skate readings in two spans.
    const skate: ReturnType<
      typeof AutoMovieMotionHumanVerdictInspection.fromReport
    > = AutoMovieMotionHumanVerdictInspection.fromReport(
      report(
        finding({ check: "skate", subject: "a", value: 0.2, limit: 0.05 }),
        finding({
          check: "skate",
          subject: "a",
          value: 0.5,
          limit: 0.05,
          time: 3,
          act: "walk",
        }),
      ),
      performers,
    );
    assert.deepStrictEqual(skate.findings.length, 1, "two skate readings give one");
    assertDeepClose([
        measure(skate.findings[0]!, "skate")?.value,
        measure(skate.findings[0]!, "skate")?.unit,
        measure(skate.findings[0]!, "seconds")?.value,
      ], [0.5, "m/s", 3], "the worse skate reading");

    // 4. Three timing faults.
    const timing: ReturnType<
      typeof AutoMovieMotionHumanVerdictInspection.fromReport
    > = AutoMovieMotionHumanVerdictInspection.fromReport(
      report(
        ...["early", "overlap", "open"].map(
          (where: string): IAutoMovieMotionHumanVerdicts.IFinding =>
            finding({
              check: "timing",
              subject: "a",
              act: "",
              instance: 0,
              value: 0,
              limit: 0,
              time: 0,
              where,
            }),
        ),
      ),
      performers,
    );
    assert.deepStrictEqual(timing.findings.length, 1, "three faults give one");
    const faulty: IAutoMovieInspectionDiagnostics.IFinding = timing.findings[0]!;
    assert.ok(["early", "overlap", "open"].every((fault: string): boolean =>
        faulty.message.includes(fault),
      ), "the message lists every fault");
    assert.deepStrictEqual([faulty.witness.measurements, faulty.witness.rank], [[{ name: "faults", value: 3, unit: "faults" }], 3], "faults measurement without a limit and rank 3");

    // 5. A clean report.
    const clean: ReturnType<
      typeof AutoMovieMotionHumanVerdictInspection.fromReport
    > = AutoMovieMotionHumanVerdictInspection.fromReport(report(), performers);
    assert.deepStrictEqual(clean.findings, [], "a clean report has no finding");
    assert.deepStrictEqual([rowsOf(clean, "checked").length, rowsOf(clean, "excluded").length], [33, 0], "checked rows: sixteen a performer and one pair");

    // 6. A performer the floor does not carry.
    const swim: ReturnType<
      typeof AutoMovieMotionHumanVerdictInspection.fromReport
    > = AutoMovieMotionHumanVerdictInspection.fromReport(report(), [
      { ...performers[0]!, airborne: true },
    ]);
    assert.deepStrictEqual(rowsOf(swim, "excluded").map((row: string): string =>
        row.replace("human-", "").replace("/a", ""),
      ), [
        "floor",
        "slip",
        "lift",
        "balance",
        "skate",
        "loose",
        "afloat",
        "statics",
        "unloaded",
      ], "nine bounds are excluded for a swimmer");
    assert.deepStrictEqual(rowsOf(swim, "checked").length, 7, "seven bounds are still read");
    // 7. A finding naming a performer not given.
    let refused: boolean = false;
    try {
      AutoMovieMotionHumanVerdictInspection.fromReport(
        report(finding({ check: "slip", subject: "c" })),
        performers,
      );
    } catch (error: unknown) {
      refused = error instanceof Error;
    }
    assert.ok(refused, "a finding on nobody given is refused");
  });
});

describe("audit human verdict inspection window", () => {
  /** The lead-in's step, metres: the worse of the two. */
  const LEAD: number = 0.2;

  /** The shown step, metres. */
  const SHOWN: number = 0.05;

  /** The performance second the film's first frame shows. */
  const START: number = 1;

  /**
   * A film that opens on its performance after a lead-in is judged on the frames
   * it shows, on its own clock: the verdicts read over the window from the
   * performance second its first frame shows (`AutoMovieMotionHumanVerdicts.read`
   * with a span, as `AutoMovieMotionHumanVerdictInspection.read` reads a source
   * with `start`), and the inspection reports each reading less that second
   * (`fromReport`'s `start`).
   *
   * The average man holds a quiet stance for 2 s, displayed stepping 0.2 m along
   * +X at 0.4 s, in the lead-in, and 0.05 m more at 1.4 s, shown; the film
   * starts at performance second 1.
   *
   * 1. Read whole, the `jump` finding is the lead-in's 0.2 m step, between the grid
   *    instant before 0.4 s and 0.4 s.
   * 2. Read from second 1, the `jump` finding is the shown 0.05 m step, which the
   *    worse lead-in step no longer hides, at film second 0.4 (performance 1.4),
   *    between the grid instant before it and it, in its seconds measurement and
   *    its message.
   */
  test("A film that opens on its performance after a lead-in is judged on the frames it shows, on its own clock: the verdicts read over the window from the performance second its first frame shows (`AutoMovieMotionHumanVerdicts.read` with a span, as `AutoMovieMotionHumanVerdictInspection.read` reads a source with `start`), and the inspection reports each reading less that second (`fromReport`'s `start`)", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const motion = {
      ...prepareHumanPlan({
        end: 2,
        posture: () => context.entry.posture,
        contacts: auditStanceMotion.plants(),
        events: [],
      }),
      end: 2,
      interrupts: {},
    };
    function shift(seconds: number): IAutoMovieVector3 {
      return {
        x: (seconds >= 0.4 ? LEAD : 0) + (seconds >= 1.4 ? SHOWN : 0),
        y: 0,
        z: 0,
      };
    }
    const performance: IAutoMovieMotionHumanVerdicts.IPerformance = {
      end: 2,
      performers: [{ subject: "a", body }],
      pose: () => () => context.entry.pose,
      bones: auditStanceMotion(body, { duration: 2, shift }).bones,
      prop: () => {
        throw new Error("No props");
      },
      flights: () => [],
      segments: () => [
        {
          id: "stand",
          index: 0,
          name: "stand",
          offset: 0,
          entryTime: 0,
          end: 2,
          params: {},
          motion,
        },
      ],
    };
    const performers: IAutoMovieMotionHumanVerdicts.IPerformer[] = [
      { subject: "a", path: "film.performers[0]", airborne: false },
    ];
    function jump(
      packet: ReturnType<typeof AutoMovieMotionHumanVerdictInspection.fromReport>,
    ): IAutoMovieInspectionDiagnostics.IFinding {
      return packet.findings.find(
        (f: IAutoMovieInspectionDiagnostics.IFinding): boolean =>
          f.check === "human-jump",
      )!;
    }
    function measured(
      found: IAutoMovieInspectionDiagnostics.IFinding,
      name: string,
    ): number {
      return found.witness.measurements!.find(
        (m: IAutoMovieInspectionDiagnostics.IMeasurement): boolean =>
          m.name === name,
      )!.value as number;
    }

    // 1. Read whole.
    const whole: IAutoMovieInspectionDiagnostics.IFinding = jump(
      AutoMovieMotionHumanVerdictInspection.fromReport(
        AutoMovieMotionHumanVerdicts.read(performance, 24),
        performers,
      ),
    );
    assert.ok(nclose(measured(whole, "jump"), LEAD, 1e-6) &&
        measured(whole, "seconds") > 0.4 - 1 / 24 &&
        measured(whole, "seconds") <= 0.4, `read whole, the lead-in's step (${measured(whole, "jump")} m at ${measured(whole, "seconds")} s)`);

    // 2. Read from the film's first frame.
    const shown: IAutoMovieInspectionDiagnostics.IFinding = jump(
      AutoMovieMotionHumanVerdictInspection.fromReport(
        AutoMovieMotionHumanVerdicts.read(performance, 24, {
          start: START,
          end: 2,
        }),
        performers,
        START,
      ),
    );
    const seconds: number = measured(shown, "seconds");
    assert.deepEqual(shown.witness.time, { filmTime: seconds });
    assert.ok(nclose(measured(shown, "jump"), SHOWN, 1e-6) &&
        seconds > 0.4 - 1 / 24 &&
        seconds <= 0.4 &&
        shown.message.includes(`at ${seconds.toFixed(3)} s`), `read from second 1, the shown step on the film's clock (${measured(shown, "jump")} m at ${seconds} s)`);
  });
});
