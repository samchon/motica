import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieConicApproximation,
  IAutoMoviePlanarCurveSource,
  IAutoMovieRegisteredConicArc,
} from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { approximateRecoveryConicsAhn } from "./approximateRecoveryConicsAhn";

describe("approximateRecoveryConicsAhn", (): void => {
  test("splits an analytic inflection under affine parameter charts", (): void => {
    // The analytic cubic (u, (u - 1/3)³) inflects at u = 1/3.
    const alpha: number = 1 / 3;

    /** Exact analytic source under an affine parameter chart; no endpoint offset is used. */
    function source(origin: number, width: number, height: number): IAutoMoviePlanarCurveSource {
      return {
        domain: { start: origin, end: origin + width },
        breaks: [origin + width * alpha],
        closed: false,
        evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => {
          const u: number = (t - origin) / width;
          return [u, height * (u - alpha) ** 3];
        },
        derivative: (t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> => {
          const u: number = (t - origin) / width;
          return order === 1
            ? [1 / width, (3 * height * (u - alpha) ** 2) / width]
            : order === 2
              ? [0, (6 * height * (u - alpha)) / width ** 2]
              : order === 3
                ? [0, (6 * height) / width ** 3]
                : [0, 0];
        },
      };
    }

    for (const [origin, width, height] of [
      [0, 1, 1],
      [7, 4, 1],
      [0, 1, 1e-10],
    ] as const) {
      const curve: IAutoMoviePlanarCurveSource = source(origin, width, height);
      const beforeJet: Readonly<AutoMovieVector2Tuple> = curve.derivative(curve.breaks[0]!, 2);
      const fitted: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(curve, {
        toleranceMm: 0.001,
        maximumArcs: 128,
        maximumDepth: 12,
      });
      assert.ok(fitted.success && fitted.value.coverage === "complete", "preprocessed inflection complete");
      assert.ok(
        fitted.value.arcs.length >= 2 &&
          fitted.value.arcs.every(
            (arc: IAutoMovieRegisteredConicArc): boolean =>
              arc.weight > 0 && arc.maximumSampleErrorMm <= 0.001,
          ),
        "positive conic weights meeting declared tolerance",
      );
      let previous: number = origin;
      for (const arc of fitted.value.arcs) {
        assert.ok(nclose(arc.domain[0], previous, 0), "no missing source interval");
        assert.ok(arc.domain[1] <= curve.breaks[0]! || arc.domain[0] >= curve.breaks[0]!, "does not cross inflection");
        previous = arc.domain[1];
      }
      assert.ok(nclose(previous, origin + width, 0), "covers full original domain");
      const afterJet: Readonly<AutoMovieVector2Tuple> = curve.derivative(curve.breaks[0]!, 2);
      assert.ok(nclose(beforeJet[0], afterJet[0], 0) && nclose(beforeJet[1], afterJet[1], 0), "source second jet unchanged");
      assert.equal(fitted.value.certified, false, "sampled fit not certified");
    }
  });

  test("fits exact conics and owns its saved coefficients", (): void => {
    const options: IAutoMovieConicApproximation.IOptions = recoveryConicOptions();

    // The geometric oracle follows the analytic ellipse rather than comparing
    // the fitter with samples or coefficients copied from its own output.
    for (const [a, b] of [
      [1, 1],
      [12, 3],
    ] as const) {
      const ellipse: IAutoMoviePlanarCurveSource = {
        domain: { start: 0, end: Math.PI / 2 },
        breaks: [],
        closed: false,
        evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [a * Math.cos(t), b * Math.sin(t)],
        derivative: (t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> => [
          a * Math.cos(t + (order * Math.PI) / 2),
          b * Math.sin(t + (order * Math.PI) / 2),
        ],
      };
      const result: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(ellipse, options);
      assert.ok(result.success && result.value.coverage === "complete", "ellipse complete");
      assert.equal(result.value.arcs.length, 1, "ellipse single conic");
      assert.equal(result.value.certified, false, "sample evidence is not a certificate");
      const arc: IAutoMovieRegisteredConicArc = result.value.arcs[0]!;
      assert.ok(nclose(arc.weight, Math.SQRT1_2, 1e-11), "ellipse fullness");
      for (let i: number = 0; i <= 97; ++i) {
        const q: Readonly<AutoMovieVector2Tuple> = evaluateRecoveryConicArc(arc, i / 97);
        assert.ok(nclose((q[0] / a) ** 2 + (q[1] / b) ** 2, 1, 1e-11), "ellipse analytic locus");
      }
    }
    const parabola: IAutoMoviePlanarCurveSource = {
      domain: { start: -1, end: 1 },
      breaks: [],
      closed: false,
      evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [t, t * t],
      derivative: (t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> =>
        order === 1 ? [1, 2 * t] : order === 2 ? [0, 2] : [0, 0],
    };
    const parabolic: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(parabola, options);
    assert.ok(parabolic.success && parabolic.value.coverage === "complete", "parabola complete");
    assert.equal(parabolic.value.arcs.length, 1, "parabola single conic");
    assert.ok(nclose(parabolic.value.arcs[0]!.weight, 1, 1e-12), "parabola weight");
    for (let i: number = 0; i <= 97; ++i) {
      const q: Readonly<AutoMovieVector2Tuple> = evaluateRecoveryConicArc(parabolic.value.arcs[0]!, i / 97);
      assert.ok(nclose(q[1], q[0] * q[0], 1e-11), "parabola analytic locus");
    }
    const linear: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(createRecoveryConicLine(), options);
    assert.ok(linear.success && linear.value.coverage === "complete", "line complete");
    assert.equal(linear.value.arcs.length, 1, "line single primitive");
    assert.ok(nclose(linear.value.arcs[0]!.weight, 1, 0), "line unit weight");
    const scratch: [number, number] = [0, 0];
    const borrowed: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(
      {
        domain: { start: 0, end: 1 },
        breaks: [],
        closed: false,
        evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => {
          scratch[0] = 2 * t;
          scratch[1] = 3 * t;
          return scratch;
        },
        derivative: (_t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> => (order === 1 ? [2, 3] : [0, 0]),
      },
      options,
    );
    scratch[0] = 999;
    scratch[1] = 999;
    assert.ok(borrowed.success && borrowed.value.coverage === "complete", "scratch tuple line complete");
    assert.ok(
      nclose(borrowed.value.arcs[0]!.controls[0][0], 0, 0) && nclose(borrowed.value.arcs[0]!.controls[2][1], 3, 0),
      "returned controls own their coordinates",
    );
  });

  test("preserves translated lines and distinct corner derivatives", (): void => {
    const options: IAutoMovieConicApproximation.IOptions = recoveryConicOptions();
    const translated: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(
      {
        ...createRecoveryConicLine(),
        domain: { start: 0, end: 1 },
        evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [1e6 + 2 * t, -1e6 + 3 * t],
        derivative: (_t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> => (order === 1 ? [2, 3] : [0, 0]),
      },
      options,
    );
    assert.ok(translated.success && translated.value.coverage === "complete", "translated line complete");
    assert.equal(translated.value.arcs.length, 1, "translated line same primitive count");
    assert.ok(
      nclose(translated.value.arcs[0]!.controls[0][0], 1e6, 0) && nclose(translated.value.arcs[0]!.controls[2][1], -1e6 + 3, 0),
      "translated line source endpoints",
    );
    const leftSecondJets: string[] = [];
    const corner: IAutoMoviePlanarCurveSource = {
      domain: { start: -1, end: 1 },
      breaks: [0],
      closed: false,
      evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => (t <= 0 ? [t, t * t] : [t, -t]),
      derivative: (t: number, order: 1 | 2 | 3 | 4 | 5, side?: "left" | "right"): Readonly<AutoMovieVector2Tuple> => {
        const left: boolean = t < 0 || (t === 0 && side === "left");
        if (t === 0 && order === 2) leftSecondJets.push(side ?? "none");
        return order === 1 ? (left ? [1, 2 * t] : [1, -1]) : order === 2 && left ? [0, 2] : [0, 0];
      },
    };
    const cornered: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(corner, options);
    assert.ok(cornered.success && cornered.value.coverage === "complete", "corner complete");
    assert.equal(cornered.value.arcs.length, 2, "corner exact primitives");
    assert.ok(nclose(cornered.value.arcs[0]!.controls[1][1], 0, 1e-12), "corner left tangent preserved");
    assert.ok(nclose(cornered.value.arcs[1]!.controls[1][1], -0.5, 1e-12), "corner right tangent preserved");
    assert.ok(leftSecondJets.includes("left") && leftSecondJets.includes("right"), "corner second-order incident jets");
  });

  test("splits an inflection and bounds a reproducible convex fit in both directions", (): void => {
    const options: IAutoMovieConicApproximation.IOptions = recoveryConicOptions();
    const before: string = JSON.stringify(options);
    const cubic: IAutoMoviePlanarCurveSource = createRecoveryConicCubic();
    const inflected: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(cubic, options);
    assert.ok(inflected.success && inflected.value.coverage === "complete", "inflection complete");
    assert.ok(
      inflected.value.arcs.length >= 2 &&
        inflected.value.arcs.every((arc: IAutoMovieRegisteredConicArc): boolean => arc.domain[1] <= 0 || arc.domain[0] >= 0),
      "inflection separated",
    );
    assert.ok(
      nclose(inflected.value.arcs[0]!.domain[0], -1, 0) && nclose(inflected.value.arcs.at(-1)!.domain[1], 1, 0),
      "full inflection coverage",
    );
    assert.deepEqual(cubic.breaks, [0], "the source break stays intact");

    const convex: IAutoMoviePlanarCurveSource = createRecoveryConicConvex();
    const fitted: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(convex, options);
    assert.ok(fitted.success && fitted.value.coverage === "complete", "nonconic complete");
    let previous: number = convex.domain.start;
    for (const arc of fitted.value.arcs) {
      assert.ok(nclose(arc.domain[0], previous, 0), "nonconic no source gap");
      for (let i: number = 0; i <= 97; ++i) {
        const t: number = arc.domain[0] + ((arc.domain[1] - arc.domain[0]) * i) / 97;
        const source: Readonly<AutoMovieVector2Tuple> = convex.evaluate(t);
        const conic: Readonly<AutoMovieVector2Tuple> = evaluateRecoveryConicArc(arc, i / 97);
        assert.ok(
          measureRecoveryCurveNearest(source, (u: number) => evaluateRecoveryConicArc(arc, u), 0, 1) <= options.toleranceMm,
          "held-out source to conic",
        );
        assert.ok(
          measureRecoveryCurveNearest(conic, convex.evaluate, arc.domain[0], arc.domain[1]) <= options.toleranceMm,
          "held-out conic to source",
        );
      }
      previous = arc.domain[1];
    }
    assert.ok(nclose(previous, convex.domain.end, 0), "nonconic reaches final endpoint");

    const repeated: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(convex, options);
    assert.equal(repeated.success, fitted.success, "deterministic outcome");
    assert.equal(repeated.value.coverage, fitted.value.coverage, "deterministic coverage");
    assert.equal(repeated.value.arcs.length, fitted.value.arcs.length, "deterministic count");
    assert.equal(repeated.value.queries, fitted.value.queries, "deterministic source queries");
    for (const [i, arc] of repeated.value.arcs.entries())
      assert.ok(nclose(arc.weight, fitted.value.arcs[i]!.weight, 0), "deterministic weights");
    assert.equal(JSON.stringify(options), before, "options not mutated");
  });

  test("keeps a shallow stretch straight only within chord tolerance", (): void => {
    const options: IAutoMovieConicApproximation.IOptions = recoveryConicOptions();
    // The analytic stretch bends by about 2e-13 mm, below one ulp
    // near 1e6 mm, while the end tangents remain distinct.
    // Its chord still meets the declared fitting tolerance.
    const c: number = 1,
      d: number = 1e-3;
    const shallow: IAutoMoviePlanarCurveSource = {
      domain: { start: -0.5, end: 0.5 },
      breaks: [-d, d],
      closed: false,
      evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [1e6 + t, -1e6 + c * (t ** 4 / 12 - (d * d * t * t) / 2)],
      derivative: (t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> =>
        order === 1
          ? [1, c * (t ** 3 / 3 - d * d * t)]
          : order === 2
            ? [0, c * (t * t - d * d)]
            : order === 3
              ? [0, 2 * c * t]
              : order === 4
                ? [0, 2 * c]
                : [0, 0],
    };
    const flat: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(shallow, options);
    assert.ok(flat.success && flat.value.coverage === "complete", "near-flat stretch complete");
    let reached: number = shallow.domain.start;
    for (const arc of flat.value.arcs) {
      assert.ok(nclose(arc.domain[0], reached, 0), "near-flat no source gap");
      for (let i: number = 0; i <= 97; ++i) {
        const t: number = arc.domain[0] + ((arc.domain[1] - arc.domain[0]) * i) / 97;
        assert.ok(
          measureRecoveryCurveNearest(shallow.evaluate(t), (u: number) => evaluateRecoveryConicArc(arc, u), 0, 1) <= options.toleranceMm,
          "near-flat held-out source to primitive",
        );
      }
      reached = arc.domain[1];
    }
    assert.ok(nclose(reached, shallow.domain.end, 0), "near-flat reaches final endpoint");
    const middle: IAutoMovieRegisteredConicArc | undefined = flat.value.arcs.find(
      (arc: IAutoMovieRegisteredConicArc): boolean => arc.domain[0] === -d,
    );
    assert.ok(middle !== undefined && middle.domain[1] === d && middle.weight === 1, "near-flat middle is the collinear primitive");
    // Lowering the tolerance below the middle's sagitta at unit scale makes
    // the chord too far from the source.
    const unshifted: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(
      { ...shallow, evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [t, c * (t ** 4 / 12 - (d * d * t * t) / 2)] },
      { ...options, toleranceMm: 1e-14 },
    );
    assert.ok(
      unshifted.value.arcs
        .filter((arc: IAutoMovieRegisteredConicArc): boolean => arc.domain[0] >= -d && arc.domain[1] <= d)
        .every((arc: IAutoMovieRegisteredConicArc): boolean => arc.maximumSampleErrorMm <= 1e-14),
      "curved stretch under a tighter tolerance is not a line",
    );
  });

  test("reports refusals before sampling and on callback failure or budget exhaustion", (): void => {
    const options: IAutoMovieConicApproximation.IOptions = recoveryConicOptions();
    const convex: IAutoMoviePlanarCurveSource = createRecoveryConicConvex();
    // Invalid contracts and inadequate budgets must not return default geometry.
    for (const invalid of [
      { ...options, maximumArcs: 0 },
      { ...options, maximumDepth: 0 },
      { ...options, maximumDepth: 53 },
      { ...options, toleranceMm: 0 },
    ]) {
      const refusal: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(convex, invalid);
      assert.ok(!refusal.success, "invalid admission");
      assert.equal(refusal.value.coverage, "unavailable");
      assert.deepEqual(refusal.value.arcs, []);
      assert.equal(refusal.value.maximumSampleErrorMm, null);
      assert.ok(refusal.errors.length > 0, "invalid admission explained");
      assert.equal(refusal.value.queries, 0, "admission invokes no callbacks");
    }
    const outsideBreak: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(
      { ...convex, breaks: [convex.domain.end] },
      options,
    );
    assert.ok(!outsideBreak.success && outsideBreak.value.queries === 0, "a break outside the source domain refuses before sampling");
    const throwing: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(
      {
        ...convex,
        evaluate: (_t: number): Readonly<AutoMovieVector2Tuple> => {
          throw new Error("Source acquisition failed");
        },
      },
      options,
    );
    assert.ok(!throwing.success && throwing.value.coverage === "unavailable", "throwing source refused");
    assert.ok(recoveryReasons(throwing).includes("Source acquisition failed"), "callback failure explained");
    const exhausted: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(
      { ...createRecoveryConicCubic(), breaks: [] },
      { ...options, maximumArcs: 1 },
    );
    assert.ok(!exhausted.success && exhausted.value.coverage === "unavailable", "unsplit inflection refused");
    assert.ok(
      recoveryReasons(exhausted).some((diagnostic: string): boolean => diagnostic.includes("budget exhausted")),
      "budget limitation explained",
    );
  });

  test("retains the admitted prefix in a partial fit", (): void => {
    const options: IAutoMovieConicApproximation.IOptions = recoveryConicOptions();
    const complete: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(createRecoveryConicLine(), options);
    const partial: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsAhn(createRecoveryConicHalt(), {
      ...options,
      maximumArcs: 2,
      maximumDepth: 1,
    });
    assert.ok(complete.success && complete.value.coverage === "complete", "complete line");
    assert.ok(partial.success && partial.value.coverage === "partial", "partial halt");
    assert.equal(partial.value.maximumSampleErrorMm, partial.value.arcs[0]?.maximumSampleErrorMm);
    assert.ok(
      complete.value.arcs.length === 1 && nclose(complete.value.arcs[0]!.domain[0], 0) && nclose(complete.value.arcs[0]!.domain[1], 2),
      "complete line retains the full domain",
    );
    assert.ok(
      partial.value.arcs.length === 1 && nclose(partial.value.arcs[0]!.domain[0], 0) && nclose(partial.value.arcs[0]!.domain[1], 1),
      "partial fit retains only the moving interval",
    );
  });

  /** A 1e-5 mm tolerance within 128 arcs and depth 20. */
  function recoveryConicOptions(): IAutoMovieConicApproximation.IOptions {
    return { toleranceMm: 1e-5, maximumArcs: 128, maximumDepth: 20 };
  }

  /** The line y = 2t + 3 on [0, 2]. */
  function createRecoveryConicLine(): IAutoMoviePlanarCurveSource {
    return {
      domain: { start: 0, end: 2 },
      breaks: [],
      closed: false,
      evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [t, 2 * t + 3],
      derivative: (_t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> => (order === 1 ? [1, 2] : [0, 0]),
    };
  }

  /** A unit-speed segment on [0, 1] that halts at x = 1 for the rest of [0, 2]. */
  function createRecoveryConicHalt(): IAutoMoviePlanarCurveSource {
    return {
      domain: { start: 0, end: 2 },
      breaks: [1],
      closed: false,
      evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [Math.min(t, 1), 0],
      derivative: (t: number, order: 1 | 2 | 3 | 4 | 5, side?: "left" | "right"): Readonly<AutoMovieVector2Tuple> =>
        order === 1 && (t < 1 || (t === 1 && side === "left")) ? [1, 0] : [0, 0],
    };
  }

  /** The cubic y = t³ on [-1, 1], its inflection at 0 supplied as a break. */
  function createRecoveryConicCubic(): IAutoMoviePlanarCurveSource {
    return {
      domain: { start: -1, end: 1 },
      breaks: [0],
      closed: false,
      evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [t, t ** 3],
      derivative: (t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> =>
        order === 1 ? [1, 3 * t * t] : order === 2 ? [0, 6 * t] : order === 3 ? [0, 6] : [0, 0],
    };
  }

  /** The convex nonconic y = t² + 0.1·t³ on [0, 1]. */
  function createRecoveryConicConvex(): IAutoMoviePlanarCurveSource {
    return {
      domain: { start: 0, end: 1 },
      breaks: [],
      closed: false,
      evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [t, t * t + 0.1 * t ** 3],
      derivative: (t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> =>
        order === 1 ? [1, 2 * t + 0.3 * t * t] : order === 2 ? [0, 2 + 0.6 * t] : order === 3 ? [0, 0.6] : [0, 0],
    };
  }

  /**
   * A registered rational quadratic arc's point at `u`, by independent Bernstein
   * evaluation of its saved controls and weight.
   */
  function evaluateRecoveryConicArc(arc: IAutoMovieRegisteredConicArc, u: number): Readonly<AutoMovieVector2Tuple> {
    const weights: readonly [number, number, number] = [(1 - u) ** 2, 2 * arc.weight * u * (1 - u), u * u];
    const denominator: number = weights[0] + weights[1] + weights[2];
    return [
      (weights[0] * arc.controls[0][0] + weights[1] * arc.controls[1][0] + weights[2] * arc.controls[2][0]) / denominator,
      (weights[0] * arc.controls[0][1] + weights[1] * arc.controls[1][1] + weights[2] * arc.controls[2][1]) / denominator,
    ];
  }

  /**
   * The distance from `q` to the nearest point of a curve on `[a, b]`.
   *
   * An independent geometric oracle: scan the complete parameter interval, then
   * refine its best cell by ternary search. Small analytic arcs have no rapid
   * oscillation, so the 128-cell scan identifies the nearest basin.
   */
  function measureRecoveryCurveNearest(
    q: Readonly<AutoMovieVector2Tuple>,
    evaluate: (t: number) => Readonly<AutoMovieVector2Tuple>,
    a: number,
    b: number,
  ): number {
    function separation(t: number): number {
      const p: Readonly<AutoMovieVector2Tuple> = evaluate(t);
      return Math.hypot(q[0] - p[0], q[1] - p[1]);
    }
    let index: number = 0;
    let best: number = Infinity;
    for (let i: number = 0; i <= 128; ++i) {
      const value: number = separation(a + ((b - a) * i) / 128);
      if (value < best) {
        best = value;
        index = i;
      }
    }
    let low: number = a + ((b - a) * Math.max(0, index - 1)) / 128;
    let high: number = a + ((b - a) * Math.min(128, index + 1)) / 128;
    for (let i: number = 0; i < 64; ++i) {
      const left: number = (2 * low + high) / 3;
      const right: number = (low + 2 * high) / 3;
      if (separation(left) < separation(right)) high = right;
      else low = left;
    }
    return Math.min(best, separation((low + high) / 2));
  }
});
