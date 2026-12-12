import { readGeometryRefusal } from "../internal/test/engine/geometry/readGeometryRefusal";
import { readGeometryFailureReason } from "../internal/geometry-result/readGeometryFailureReason";
import { nclose, throwsError } from "@automovie/config";
import assert from "node:assert/strict";
import { requireLoftSample } from "../internal/test/engine/geometry/requireLoftSample";
import { describe, test } from "vitest";
import type {
  IAutoMovieLoftChain,
  IAutoMovieLoftPhaseSource,
  IAutoMovieLoftSectionPhase,
  IAutoMovieLoftSectionSourceFamily,
  IAutoMovieLoftViewRead,
  IAutoMovieViewConic,
  IAutoMovieViewSectionField,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieEngineConicArc,
  AutoMovieEngineLoftPhaseSource,
  AutoMovieEngineLoftSection,
  AutoMovieEngineLoftSectionSource,
  AutoMovieEngineViewConic,
} from "../index";

describe("AutoMovieEngineLoftSectionSource.bind", (): void => {
  /**
   * A native section source bound to a chain's endpoint layers
   * (`AutoMovieEngineLoftSectionSource.bind`) answers
   * `AutoMovieEngineLoftSection.phase` and `.jet` with the complete generating
   * shape.
   *
   * Fixture: radius-2 circles from constant station jets. A rational quadratic
   * arc of half angle a has weight cos a and shoulder w / (1 + w). Oracle: the
   * ray at phase phi from the origin meets the circle of centre (cx, cy) at
   * radius a + b, a = cx cos + cy sin, b = sqrt(4 - cx^2 - cy^2 + a^2),
   * differentiated twice.
   *
   * Scenarios:
   *
   * 1. A plain circle, one centred at (0.2, 0.1) by its support contacts, one with a
   *    split per quarter and one with two pieces per quarter, bound to layers 0
   *    and 10 of an order-4 spline chain: at phases -0.37, 0, 0.23, pi/2, 2.31
   *    and 2 pi, the phase and the jet's p, t and tt match the oracle and each
   *    other within 1e-8 at both endpoints, for the chain and a structured clone
   *    of it.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names bound circle sources, multiple piece partitions, endpoint jets and structured-copy preservation.
   * @evidence contracts/development/testing.md#behavioral-verification Binds native sections to two layer endpoints and reads phase and both angular derivatives over the original and copied chains.
   * @evidence contracts/development/testing.md#independent-expectations Ray-circle intersection gives radius a + sqrt(4−cx²−cy²+a²) for the stated projection a. Differentiating it twice yields reference angular jets independent of curve partition.
   */
  test("a native section source bound to a chain's endpoint layers (`AutoMovieEngineLoftSectionSource.bind`) answers `AutoMovieEngineLoftSection.phase` and `.jet` with the complete generating shape", (): void => {
    function constant(value: number): IAutoMovieViewSectionField.IStationJet {
      return [value, 0, 0];
    }
    function circle(
      mode: "plain" | "touch" | "splits" | "pieces",
    ): IAutoMovieLoftViewRead.IJets {
      const cx: number = mode === "touch" ? 0.2 : 0;
      const cy: number = mode === "touch" ? 0.1 : 0;
      const arcs: number = mode === "splits" ? 2 : mode === "pieces" ? 3 : 1;
      const weight: number = Math.cos(Math.PI / (4 * arcs));
      const shoulder: number = weight / (1 + weight);
      const inputs: IAutoMovieLoftViewRead.IJets = {
        extents: [2 + cx, 2 + cy, 2 - cx, 2 - cy].map(constant),
        shoulders: [shoulder, shoulder, shoulder, shoulder].map(constant),
      };
      if (mode === "touch") inputs.touch = [cy, cx, cy, cx].map(constant);
      if (arcs === 1) return inputs;
      const quarters: IAutoMovieViewSectionField.IStationJet[][][] = [
        0, 1, 2, 3,
      ].map((q: number) =>
        Array.from({ length: arcs - 1 }, (_: unknown, j: number) => {
          const angle: number = ((q + (j + 1) / arcs) * Math.PI) / 2;
          return [
            constant(2 * Math.cos(angle)),
            constant(2 * Math.sin(angle)),
            constant(angle + Math.PI / 2),
            constant(shoulder),
          ];
        }),
      );
      if (mode === "splits") inputs.splits = quarters.map((points) => points[0]!);
      else inputs.pieces = quarters;
      return inputs;
    }
    function analytic(
      phi: number,
      cx: number,
      cy: number,
    ): IAutoMovieLoftSectionPhase {
      const c: number = Math.cos(phi);
      const s: number = Math.sin(phi);
      const a: number = cx * c + cy * s;
      const d: number = -cx * s + cy * c;
      const b: number = Math.sqrt(4 - cx * cx - cy * cy + a * a);
      const r: number = a + b;
      const r1: number = d + (a * d) / b;
      const r2: number = -a + (d * d - a * a) / b - (a * a * d * d) / (b * b * b);
      return {
        p: [r * c, r * s],
        t: [r1 * c - r * s, r1 * s + r * c],
        tt: [(r2 - r) * c - 2 * r1 * s, (r2 - r) * s + 2 * r1 * c],
      };
    }

    // 1.
    for (const mode of ["plain", "touch", "splits", "pieces"] satisfies (
      | "plain"
      | "touch"
      | "splits"
      | "pieces"
    )[]) {
      const inputs: IAutoMovieLoftViewRead.IJets = circle(mode);
      const chain: IAutoMovieLoftChain = {
        name: `captured-${mode}`,
        basis: "spline",
        order: 4,
        rule: "polar",
        samples: 16,
        layers: [0, 10].map(
          (y: number): IAutoMovieLoftChain.ILayer => ({
            y,
            coefficients: [2, 0, -2, 0, 0, 2, 0, -2],
            slopes: new Array<number>(8).fill(0),
            curvatures: new Array<number>(8).fill(0),
          }),
        ),
      };
      for (const layer of chain.layers)
        layer.sectionSource = AutoMovieEngineLoftSectionSource.bind(layer, {
          kind: "native",
          inputs,
        });
      for (const [copy, owner] of [
        ["chain", chain],
        ["clone", structuredClone(chain)],
      ] satisfies [string, IAutoMovieLoftChain][])
        for (const station of [0, 10]) {
          const phase = AutoMovieEngineLoftSection.phase(owner, station);
          const jet = AutoMovieEngineLoftSection.jet(owner, station);
          const label: string = `${mode} ${copy} ${station}`;
          assert.ok(phase.success && phase.value !== null && jet.success && jet.value !== null, `${label} owned`);
          assert.ok([-0.37, 0, 0.23, Math.PI / 2, 2.31, 2 * Math.PI].every(
              (phi: number): boolean => {
                const want: IAutoMovieLoftSectionPhase = analytic(
                  phi,
                  mode === "touch" ? 0.2 : 0,
                  mode === "touch" ? 0.1 : 0,
                );
                const got: IAutoMovieLoftSectionPhase = requireLoftSample(phase, phi);
                const full = requireLoftSample(jet, phi);
                return (["p", "t", "tt"] satisfies ("p" | "t" | "tt")[]).every(
                  (key) =>
                    [0, 1].every(
                      (axis: number): boolean =>
                        Math.abs(got[key][axis]! - want[key][axis]!) <= 1e-8 &&
                        Math.abs(full[key][axis]! - want[key][axis]!) <= 1e-8,
                    ),
                );
              },
            ), label);
        }
    }
  });

  /**
   * Bind only complete endpoint families and prepare representable native phase
   * interpolation. A valid basis and four-quarter native endpoint retain their
   * numeric data; out-of-domain endpoint or station data is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the two endpoint variants, the required rows, finite station conversion and explicit conic fixture.
   * @evidence contracts/development/testing.md#behavioral-verification Calls actual bind, endpoint and phase prepare/read with malformed families, copied invalid bindings, unrepresentable spacing and derivative maps, and verifies the admitted station's exact weights and point.
   * @evidence contracts/development/testing.md#independent-expectations Concentric circular sections of radii 8 and 12 have midpoint radius 10. Two natural knots give linear cardinal weights with slopes -1 and 1 and zero curvature; the supplied first and second coordinate derivatives scale those rows explicitly.
   */
  test("bind only complete endpoint families and prepare representable native phase interpolation", (): void => {
    const layer: IAutoMovieLoftChain.ILayer = {
      y: 1,
      coefficients: [1, 2],
      slopes: [3, 4],
      curvatures: [5, 6],
    };
    const basis: IAutoMovieLoftSectionSourceFamily = {
      kind: "basis",
      order: 1,
      rows: [
        [1, 2],
        [3, 4],
        [5, 6],
      ],
    };
    const extents: IAutoMovieViewSectionField.IStationJet[] = [
      [8, 1, -1],
      [9, 2, -2],
      [10, 3, -3],
      [11, 4, -4],
    ];
    const shoulders: IAutoMovieViewSectionField.IStationJet[] = [
      [0.5, 0.1, -0.1],
      [0.4, 0.1, -0.1],
      [0.3, 0.1, -0.1],
      [0.2, 0.1, -0.1],
    ];
    const native: IAutoMovieLoftSectionSourceFamily = {
      kind: "native",
      inputs: { extents, shoulders },
    };
    for (const family of [basis, native]) {
      const sectionSource = AutoMovieEngineLoftSectionSource.bind(layer, family);
      const endpoint = AutoMovieEngineLoftSectionSource.endpoint({ ...layer, sectionSource }, 2);
      assert.ok(endpoint.success && endpoint.value !== null);
      assert.deepEqual(endpoint.value.field, family, "bound finite endpoint family");
      assert.ok(sectionSource.field !== family &&
          sectionSource.snapshot !== sectionSource.field, "field and snapshot are independent copies");
    }

    for (const family of [
      { ...basis, order: 0, rows: [[], [], []] },
      {
        ...basis,
        rows: [
          [1, 2, 3],
          [3, 4],
          [5, 6],
        ],
      },
      { ...native, inputs: { extents: [[8], ...extents.slice(1)], shoulders } },
      {
        ...native,
        inputs: {
          extents,
          shoulders: [[1, 0, 0], ...shoulders.slice(1)],
        },
      },
    ] as unknown as IAutoMovieLoftSectionSourceFamily[])
      assert.ok(throwsError(
          () => AutoMovieEngineLoftSectionSource.bind(layer, family),
          "actual complete generating family",
        ), "invalid endpoint data of family " + family.kind + " is rejected");

    const curves: IAutoMovieViewConic.ICurve[] = [8, 12].map((radius) => {
      const shoulder: number = Math.SQRT2 - 1;
      const curvature: number = AutoMovieEngineConicArc.curvature(
        radius,
        radius,
        shoulder,
      );
      return AutoMovieEngineViewConic.create(
        new Array<number>(4).fill(radius),
        new Array<number>(4).fill(shoulder),
        new Array<number>(4).fill(curvature),
      );
    });
    const prepared: IAutoMovieResult<IAutoMovieLoftPhaseSource.ISource, IAutoMovieGeometryError, null> =
      AutoMovieEngineLoftPhaseSource.prepare([0, 1], curves);
    if (!prepared.success) throw new Error(readGeometryFailureReason(prepared));
    const station: IAutoMovieLoftPhaseSource.IStation =
      AutoMovieEngineLoftPhaseSource.station(prepared.value, 0.5, [0.5, 2]);
    const expected: number[][] = [
      [0.5, 0.5],
      [-0.5, 0.5],
      [-2, 2],
    ];
    assert.ok(
      station.weights.length === expected.length &&
        station.weights.every(
          (row: readonly number[], k: number): boolean =>
            row.length === 2 &&
            row.every((w: number, j: number): boolean =>
              nclose(w, expected[k]![j]!, 1e-12),
            ),
        ),
      "linear cardinal weights after a station reparameterization",
    );
    const midpoint = AutoMovieEngineLoftPhaseSource.point(station, 0);
    assert.ok(
      nclose(midpoint[0]!, 10, 1e-12) && nclose(midpoint[1]!, 0, 1e-12),
      "the midpoint of radius 8 and 12 at phase zero",
    );

    for (const coordinates of [
      [1, 0],
      [-Number.MAX_VALUE, Number.MAX_VALUE],
      [0, Number.MIN_VALUE],
    ])
      assert.ok(!AutoMovieEngineLoftPhaseSource.prepare(coordinates, curves).success, "source refuses impossible physical cardinal data for " + coordinates);

    const brokenCurve: IAutoMovieViewConic.ICurve = {
      ...curves[0]!,
      quarters: curves[0]!.quarters.map((quarter, index) =>
        index === 0 ? { ...quarter, extents: [0, 8] } : quarter,
      ),
    };
    assert.deepEqual(readGeometryRefusal(AutoMovieEngineLoftPhaseSource.prepare([0, 1], [brokenCurve, curves[1]!])), "native phase source has malformed quarter data", "source refuses a zero half extent");

    for (const [q, change, reason] of [
      [2, undefined, "no in-domain coordinate"],
      [-1, [1, 0], "no in-domain coordinate"],
    ] as const)
      assert.ok(throwsError(
          () => AutoMovieEngineLoftPhaseSource.station(prepared.value, q, change),
          reason,
        ), "station refuses " + q + " with change " + change);

    const steep: IAutoMovieResult<IAutoMovieLoftPhaseSource.ISource, IAutoMovieGeometryError, null> =
      AutoMovieEngineLoftPhaseSource.prepare([0, 0.5], curves);
    if (!steep.success) throw new Error(readGeometryFailureReason(steep));
    assert.ok(throwsError(
        () =>
          AutoMovieEngineLoftPhaseSource.station(steep.value, 0.25, [
            Number.MAX_VALUE,
            0,
          ]),
        "finite interpolation weights",
      ), "finite change coefficients can still overflow the interpolation weights");
  });
});
