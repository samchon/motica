import { readGeometryFailureReason } from "../internal/geometry-result/readGeometryFailureReason";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { requireGeometryValue } from "../internal/test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type {
  IAutoMovieResult,
  IAutoMovieBlendColumn,
  IAutoMovieConstructionSplitBand,
  IAutoMovieConstructionSplitBandTrace,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineConstructionSplitBand as Band } from "../index";

type Event = IAutoMovieConstructionSplitBandTrace.IEvent;

type Pass = Extract<Event, { kind: "local-pass" }>;

type Prepared = Extract<Event, { kind: "prepared" }>;

type Minorant = Extract<Event, { kind: "minorant" }>;

type Near = (k: number, length: number) => IAutoMovieBlendColumn["start"];

/** Columns of the host loop: Delta = 2 pi / 192 fixes the Gaussian bound below. */
const COUNT: number = 192;

/** Log cap of the curved column. */
const ETA: number = 1 / 128;

/**
 * Bisection (40 steps of a half-unit interval, under 5e-13) plus trigonometric
 * correspondence and spline rounding; five orders under the old log excess.
 */
const TOLERANCE: number = 2e-11;

describe("AutoMovieEngineConstructionSplitBand.strip", (): void => {
  /**
   * `AutoMovieEngineConstructionSplitBand.strip` publishes a regular analytic
   * ribbon whose Gaussian-rounded local scale stays above one cap, by one
   * certified uniform attenuation, and keeps an original backward zero.
   *
   * Fixture: a unit circle of 192 cardinal columns in the plane y = 0 onto a unit
   * cylinder (station 1, length 1); the host's station jet is [0, L, 0], and on
   * the curved case column 0 has second jet [0, -4 e^eta L^2, 0], eta = 1/128:
   * the host G(s, theta) = (cos theta, s - 2 e^eta T(theta) s^2, sin theta) with
   * the cardinal kernel T, regular on |s| <= 1/16. Its quintic Hermite controls
   * [0, f/5, (2 f - e^eta f^2)/5, 1 - 2 f/5, 1 - f/5, 1] stay ordered only for f
   * <= e^-eta at column 0, and for f <= 1 elsewhere.
   *
   * Scenarios:
   *
   * 1. Curved: the prepared columns are the unit chords with those jets, all
   *    forward, factors e^-eta at column 0 and 1 elsewhere, common factor e^-eta.
   *    The 64 local passes each adjust only column 0 (`above-own`, no lower),
   *    with log targets -eta and 0 and a field in (0, 1]; the last pass's log
   *    excess is over 9e-6 (Gaussian self weight 0.079 < w < 0.10 gives delta_63
   *
   * > 0.9^64 / 128 - 1e-9). One accepted certificate, no refusal; the published
   * > factors are alpha times the last field with 0 < alpha < 1, e^-eta at column
   * > 0, rising by more than eta / 2 to the antipode, the certificate's field equal
   * > to them, under the prepared factors, limited at column 0. The published rails
   * > keep the points, u = [0, f, 0] and the scaled second jets, and their
   * > projected controls are ordered.
   *
   * 2. Normal (no curvature): one settled pass of field 1 and smooth 0, no
   *    certificate, and the published strip is the cylinder itself at stations 0,
   *    0.5 and 1 and four quarter clocks.
   * 3. Backward zero: the curved case with a zero first jet at the antipode keeps
   *    that column backward (191 forward), the same common factor and 64
   *    `above-own` passes with excess over 9e-6, one accepted positive
   *    certificate, and publishes the column's zero station jet and backward
   *    status with the certificate's scale at its child end.
   * 4. Mutating a certificate the trace hands out changes no publication.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names certified common attenuation, local trace ordering, the cylindrical control and backward-zero preservation.
   * @evidence contracts/development/testing.md#behavioral-verification Creates the actual ribbon with and without curved station jets and observes published factors, controls, recorded certificate and trace isolation.
   * @evidence contracts/development/testing.md#independent-expectations The written quintic controls stay ordered at the curved column only through exp(−η). The Gaussian self-weight bounds the last pre-certification residual. The straight cylinder supplies the unscaled reference.
   */
  test("`AutoMovieEngineConstructionSplitBand.strip` publishes a regular analytic ribbon whose Gaussian-rounded local scale stays above one cap, by one certified uniform attenuation, and keeps an original backward zero", (): void => {
    const cap: number = Math.exp(-ETA);
    const bend: number = 4 * Math.exp(ETA);
    const zero: [number, number, number] = [0, 0, 0];
    const antipode: number = COUNT / 2;
    function close(
      label: string,
      actual: readonly number[],
      expected: readonly number[],
    ): void {
      return assert.ok(actual.length === expected.length &&
          actual.every((value: number, i: number): boolean =>
            nclose(value, expected[i]!, TOLERANCE),
          ), label);
    }
    const loop: [number, number, number][] = Array.from(
      { length: COUNT },
      (_: unknown, k: number): [number, number, number] => [
        Math.cos((2 * Math.PI * k) / COUNT),
        0,
        Math.sin((2 * Math.PI * k) / COUNT),
      ],
    );
    function far(k: number): number[] {
      return [loop[k]![0], 1, loop[k]![2]];
    }
    const cylinder: IAutoMovieSolidSurface = {
      name: "analytic-minorant-child",
      orientation: 1,
      period: 2 * Math.PI,
      domain: [0, 2],
      jet: (s: number, theta: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
        success: true,
        value: {
          p: [Math.cos(theta), s, Math.sin(theta)],
          u: [0, 1, 0],
          v: [-Math.sin(theta), 0, Math.cos(theta)],
          uu: [...zero],
          uv: [...zero],
          vv: [-Math.cos(theta), 0, -Math.sin(theta)],
        },
      }),
    };
    const near =
      (curved: boolean, hole: number | null): Near =>
      (k: number, length: number): IAutoMovieBlendColumn["start"] => ({
        point: loop[k]!,
        first: [0, k === hole ? 0 : length, 0],
        second: [0, curved && k === 0 ? -bend * length * length : 0, 0],
      });
    function strip(
      name: string,
      host: Near,
    ): {
      result: IAutoMovieResult<IAutoMovieConstructionSplitBand.IStrip, IAutoMovieGeometryError, null>;
      prepared: Prepared;
      passes: Pass[];
      certificates: Minorant[];
      refusals: number;
    } {
      const events: Event[] = [];
      const result: IAutoMovieResult<IAutoMovieConstructionSplitBand.IStrip, IAutoMovieGeometryError, null> =
        Band.strip(
          name,
          loop,
          (k, length) => ({ success: true, value: host(k, length) }),
          [1, 0, 0],
          { surface: cylinder, station: 1, into: 1 },
          undefined,
          "angle",
          "column",
          [],
          (event: Event): void => {
            if (event.kind !== "minorant" || !event.result.success) {
              events.push(event);
              return;
            }
            events.push({
              kind: "minorant",
              result: {
                ...event.result,
                value: {
                  ...event.result.value,
                  field: [...event.result.value.field],
                  limitingIndices: [...event.result.value.limitingIndices],
                },
              },
            });
            // 4. The handed-out certificate is the caller's to spoil.
            event.result.value.field.fill(-1);
            event.result.value.limitingIndices.push(-1);
          },
        );
      const prepared: Prepared | undefined = events.find(
        (e: Event): e is Prepared => e.kind === "prepared",
      );
      if (prepared === undefined) throw new Error(`${name}: no prepared event`);
      return {
        result,
        prepared,
        passes: events.filter((e: Event): e is Pass => e.kind === "local-pass"),
        certificates: events.filter(
          (e: Event): e is Minorant => e.kind === "minorant",
        ),
        refusals: events.filter((e: Event): boolean => e.kind === "refusal")
          .length,
      };
    }
    function excess(passes: Pass[]): number {
      const last: Pass = passes.at(-1)!;
      const own: IAutoMovieConstructionSplitBandTrace.ITarget = last.own[0]!;
      return own.kind === "finite" ? last.smooth[0]! - own.value : NaN;
    }
    function exhausted(label: string, passes: Pass[], hole: number | null): void {
      assert.equal(passes.length, 64, `${label} passes`);
      assert.ok(excess(passes) > 9e-6, `${label} excess`);
      passes.forEach((pass: Pass, index: number): void => {
        assert.deepEqual([
            pass.pass,
            pass.settled,
            pass.backward,
            pass.adjustments.map(
              (
                a: IAutoMovieConstructionSplitBandTrace.IAdjustment,
              ): [number, string, number | null] => [a.column, a.reason, a.lower],
            ),
          ], [index, false, hole === null ? [] : [hole], [[0, "above-own", null]]], `${label} pass ${index}`);
        assert.ok(pass.own.length === COUNT &&
            pass.own.every(
              (
                t: IAutoMovieConstructionSplitBandTrace.ITarget,
                k: number,
              ): boolean =>
                k === hole
                  ? t.kind === "backward"
                  : t.kind === "finite" &&
                    nclose(t.value, k === 0 ? -ETA : 0, TOLERANCE),
            ), `${label} pass ${index} targets`);
        assert.ok(pass.field.length === COUNT &&
            pass.field.every((v: number): boolean => v > 0 && v <= 1), `${label} pass ${index} field`);
      });
    }

    // 1.
    for (const curved of [true, false]) {
      const label: string = curved ? "curved" : "normal";
      const run = strip(`analytic-minorant-${label}-192`, near(curved, null));
      const { prepared, passes, certificates } = run;
      assert.deepEqual([
          prepared.columns.length,
          prepared.factors.length,
          prepared.forwardIndices.length,
          prepared.backward.length,
        ], [COUNT, COUNT, COUNT, 0], `${label} cardinality`);
      assert.ok(nclose(prepared.commonFactor, curved ? cap : 1, TOLERANCE), `${label} common factor`);
      prepared.columns.forEach(
        (column: IAutoMovieBlendColumn, k: number): void => {
          close(`${label} start ${k}`, column.start.point, loop[k]!);
          close(`${label} end ${k}`, column.end.point, far(k));
          close(
            `${label} first ${k}`,
            [...column.start.first, ...column.end.first],
            [0, 1, 0, 0, 1, 0],
          );
          close(
            `${label} second ${k}`,
            [...column.start.second, ...column.end.second],
            [0, curved && k === 0 ? -bend : 0, 0, ...zero],
          );
          close(
            `${label} factor ${k}`,
            [prepared.factors[k]!],
            [curved && k === 0 ? cap : 1],
          );
        },
      );
      if (!run.result.success) throw new Error(`${label}: ${readGeometryFailureReason(run.result)}`);
      const made: IAutoMovieConstructionSplitBand.IStrip = run.result.value;
      assert.deepEqual(made.scale.backward, [], `${label} backward`);
      close(`${label} length`, [made.length], [1]);
      if (!curved) {
        assert.deepEqual(passes.map((p: Pass): [number, boolean, number, boolean, boolean] => [
            p.pass,
            p.settled,
            p.adjustments.length,
            p.field.every((v: number): boolean => v === 1),
            p.smooth.every((v: number): boolean => v === 0),
          ]), [[0, true, 0, true, true]], "normal settled");
        assert.equal(certificates.length, 0, "normal certificates");
        for (const station of [0, 0.5, 1])
          for (const k of [0, COUNT / 4, COUNT / 2, (3 * COUNT) / 4]) {
            const phase: number = (2 * Math.PI * k) / COUNT;
            const jet: IAutoMovieSolidSurface.IJet = requireGeometryValue(made.surface.jet(
              station,
              phase,
            ));
            close(
              `normal ${station}/${k}`,
              [...jet.p, ...jet.u, ...jet.uu],
              [Math.cos(phase), station, Math.sin(phase), 0, 1, 0, ...zero],
            );
          }
        continue;
      }
      exhausted("curved", passes, null);
      assert.equal(run.refusals, 0, "curved refusals");
      assert.equal(certificates.length, 1, "curved certificates");
      const certificate: Minorant["result"] = certificates[0]!.result;
      const factors: number[] = loop.map(
        (_: unknown, k: number): number =>
          requireGeometryValue(made.surface.jet(0, (2 * Math.PI * k) / COUNT)).u[1],
      );
      const last: Pass = passes.at(-1)!;
      const alpha: number = factors[0]! / last.field[0]!;
      assert.ok(alpha > 0 && alpha < 1, "curved alpha");
      close("curved published cap", [factors[0]!], [cap]);
      assert.ok(factors[antipode]! - factors[0]! > ETA / 2, "curved nonconstant");
      close(
        "curved uniform ratio",
        factors,
        last.field.map((v: number): number => alpha * v),
      );
      if (!certificate.success)
        throw new Error(`curved certificate ${certificate.value.stage}`);
      close("curved certificate alpha", [certificate.value.alpha], [alpha]);
      close("curved certificate field", certificate.value.field, factors);
      assert.ok(certificate.value.field.every(
          (v: number, k: number): boolean => v > 0 && v <= prepared.factors[k]!,
        ), "curved certificate under factors");
      assert.deepEqual(certificate.value.limitingIndices, [0], "curved limiting");
      factors.forEach((f: number, k: number): void => {
        const phase: number = (2 * Math.PI * k) / COUNT;
        const start: IAutoMovieSolidSurface.IJet = requireGeometryValue(made.surface.jet(0, phase));
        const end: IAutoMovieSolidSurface.IJet = requireGeometryValue(made.surface.jet(
          made.length,
          phase,
        ));
        const b: number = k === 0 ? bend : 0;
        assert.ok(f > 0 && f <= (k === 0 ? cap : 1) + TOLERANCE, `curved cap ${k}`);
        close(
          `curved rail ${k}`,
          [...start.p, ...end.p, ...start.u, ...end.u, ...start.uu, ...end.uu],
          [...loop[k]!, ...far(k), 0, f, 0, 0, f, 0, 0, -b * f * f, 0, ...zero],
        );
        const controls: number[] = [
          0,
          f / 5,
          (2 * f - (k === 0 ? Math.exp(ETA) : 0) * f * f) / 5,
          1 - (2 * f) / 5,
          1 - f / 5,
          1,
        ];
        assert.ok(controls.every(
            (v: number, i: number): boolean =>
              i === 0 || v + TOLERANCE >= controls[i - 1]!,
          ), `curved controls ${k}`);
      });
    }

    // 3.
    const hole = strip(
      "analytic-minorant-backward-zero-192",
      near(true, antipode),
    );
    assert.deepEqual([
        hole.prepared.columns.length,
        hole.prepared.forwardIndices.length,
        hole.prepared.factors.length,
        hole.prepared.backward,
        hole.prepared.forwardIndices.includes(antipode),
      ], [COUNT, COUNT - 1, COUNT - 1, [antipode], false], "zero ownership");
    close("zero common factor", [hole.prepared.commonFactor], [cap]);
    hole.prepared.columns.forEach(
      (column: IAutoMovieBlendColumn, k: number): void =>
        close(
          `zero column ${k}`,
          [
            ...column.start.point,
            ...column.end.point,
            ...column.start.first,
            ...column.end.first,
            ...column.start.second,
            ...column.end.second,
          ],
          [
            ...loop[k]!,
            ...far(k),
            0,
            k === antipode ? 0 : 1,
            0,
            0,
            1,
            0,
            0,
            k === 0 ? -bend : 0,
            0,
            ...zero,
          ],
        ),
    );
    close(
      "zero factors",
      hole.prepared.factors,
      hole.prepared.forwardIndices.map((k: number): number => k === 0 ? cap : 1),
    );
    exhausted("zero", hole.passes, antipode);
    assert.equal(hole.certificates.length, 1, "zero certificates");
    if (!hole.result.success)
      throw new Error(`backward zero refused: ${readGeometryFailureReason(hole.result)}`);
    const stripWithHole = hole.result.value;
    const certificate: Minorant["result"] = hole.certificates[0]!.result;
    if (!certificate.success)
      throw new Error(`zero certificate ${certificate.value.stage}`);
    assert.ok(certificate.value.field.length === COUNT &&
        certificate.value.field.every((v: number): boolean => v > 0 && v <= 1), "zero certificate");
    assert.deepEqual(stripWithHole.scale.backward, [
      antipode,
    ], "zero backward kept");
    const phase: number = (2 * Math.PI * antipode) / COUNT;
    const start: IAutoMovieSolidSurface.IJet = requireGeometryValue(stripWithHole.surface.jet(
      0,
      phase,
    ));
    const end: IAutoMovieSolidSurface.IJet = requireGeometryValue(stripWithHole.surface.jet(
      stripWithHole.length,
      phase,
    ));
    close("zero length", [stripWithHole.length], [1]);
    close(
      "zero rail",
      [...start.p, ...start.u, ...start.uu, ...end.p, ...end.uu, ...end.u],
      [
        ...loop[antipode]!,
        ...zero,
        ...zero,
        ...far(antipode),
        ...zero,
        0,
        certificate.value.field[antipode]!,
        0,
      ],
    );
  });
});
