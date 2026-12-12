import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieLoftChain,
  IAutoMovieLoftRelief,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftSurfaceJet,
  IAutoMovieLoftViewFullSource,
  IAutoMovieSolidSurface,
  IAutoMovieViewAxisJet,
  IAutoMovieViewPart,
} from "@automovie/interface";

import {
  AutoMovieEngineLoftChain,
  AutoMovieEngineLoftJet,
  AutoMovieEngineLoftPoint,
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEngineViewAxis,
  AutoMovieEngineViewLoft,
  AutoMovieEngineViewSection,
} from "../index";
import {
  ConstructionNativeContinuation as Made,
} from "../internal/test/engine/construction/ConstructionNativeContinuation";
import { requireGeometryValue } from "../internal/test/engine/geometry/requireGeometryValue";

function add(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale(a: AutoMovieVector3Tuple, k: number): AutoMovieVector3Tuple {
  return [a[0] * k, a[1] * k, a[2] * k];
}

function dot(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function norm(a: AutoMovieVector3Tuple): number {
  return Math.hypot(a[0], a[1], a[2]);
}

function unit(a: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  return scale(a, 1 / norm(a));
}

describe("AutoMovieEngineLoftJet.at", (): void => {
  /**
   * A loft chain of the polynomial circle r(y) = 3 + y + y^2 (a circle about the
   * y axis whose radius is that polynomial in the station y, authored with exact
   * first and second station derivatives) is read by `AutoMovieEngineLoftChain`,
   * `AutoMovieEngineLoftJet` and `AutoMovieEngineLoftPoint` against the closed
   * form
   *
   * P = (r cos t, y, r sin t), p_s = (r' cos t, 1, r' sin t), p_t = (-r sin t, 0,
   * r cos t), p_ss = (2 cos t, 0, 2 sin t), p_st = (-r' sin t, 0, r' cos t), p_tt
   * = (-r cos t, 0, -r sin t), with r' = 1 + 2y,
   *
   * Every component within 2e-8.
   *
   * Chain: stations 0, 0.5 and 1, section order 64, 40 samples.
   *
   * Scenarios:
   *
   * 1. `AutoMovieEngineLoftChain.bracket` of 0.25 is the layers [0, 1] and of 0.75
   *    the layers [1, 2].
   * 2. `AutoMovieEngineLoftJet.at` at stations 0, 0.125, 0.5, 0.9, 1 and phases
   *    -0.31, 0, 0.77, 3.7 equals the closed form in all six vectors.
   * 3. `AutoMovieEngineLoftPoint.point` and `AutoMovieEngineLoftPoint.point` equal
   *    the closed point, and `AutoMovieEngineLoftPoint.sampler` of a station at
   *    several phases gives the same points as `point`.
   * 4. Original-source reads agree with the same closed form across repeated and
   *    shuffled stations. A retained point reader keeps its station, and direct
   *    reads continue to obtain their own world axis.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names full second-order jets, knot brackets and consistent point/sampler routes.
   * @evidence contracts/development/testing.md#behavioral-verification Reads the six derivative vectors and public samplers on a polynomial-radius chain and its original source at authored and interior stations. The source case shuffles stations, retains a point reader, and counts calls to the supplied world axis.
   * @evidence contracts/development/testing.md#independent-expectations Differentiating (r cos φ, y, r sin φ) with r = 3+y+y² gives the six expected vectors. The three stated layer stations separately determine the two brackets.
   */
  test("a loft chain of the polynomial circle r(y) = 3 + y + y^2 (a circle about the y axis whose radius is that polynomial in the station y, authored with exact first and second station derivatives) is read by `AutoMovieEngineLoftChain`, `AutoMovieEngineLoftJet` and `AutoMovieEngineLoftPoint` against the closed form", (): void => {
    const source: IAutoMovieViewPart = Made.source("circle", 64, 40, 0);
    const chain: IAutoMovieLoftChain = Made.chain(source);
    function near(
      actual: readonly number[],
      expected: readonly number[],
    ): boolean {
      return (
        actual.length === expected.length &&
        actual.every((value: number, index: number): boolean =>
          nclose(value, expected[index]!, 2e-8),
        )
      );
    }

    assert.deepEqual(AutoMovieEngineLoftChain.bracket(chain, 0.25), [0, 1], "bracket low");
    assert.deepEqual(AutoMovieEngineLoftChain.bracket(chain, 0.75), [1, 2], "bracket high");

    const keys: (keyof IAutoMovieLoftSurfaceJet)[] = [
      "p",
      "s",
      "t",
      "ss",
      "st",
      "tt",
    ];
    const stations: number[] = [0, 0.125, 0.5, 0.9, 1];
    const phases: number[] = [-0.31, 0, 0.77, 3.7];
    for (const s of stations)
      for (const phi of phases) {
        const expected: IAutoMovieLoftSurfaceJet = Made.oracle(s, phi, 1);
        const actual: IAutoMovieLoftSurfaceJet = requireGeometryValue(AutoMovieEngineLoftJet.at(
          chain,
          s,
          phi,
        ));
        for (const key of keys)
          assert.ok(near(actual[key], expected[key]), `jet ${key} at ${s}/${phi}`);
        const point = requireGeometryValue(AutoMovieEngineLoftPoint.point(chain, s, phi));
        assert.ok(near(point, expected.p), `chain point at ${s}/${phi}`);
      }
    for (const s of stations) {
      const read = requireGeometryValue(AutoMovieEngineLoftPoint.sampler(chain, s));
      for (const phi of phases)
        assert.deepEqual(requireGeometryValue(read(phi)), requireGeometryValue(AutoMovieEngineLoftPoint.point(chain, s, phi)), `sampler at ${s}/${phi}`);
    }

    let valueReads: number = 0;
    let jetReads: number = 0;
    const reader: IAutoMovieLoftViewFullSource.IReader =
      requireGeometryValue(AutoMovieEngineLoftViewFullSource.create({
        ...source,
        axis: {
          at: (s: number): IAutoMovieLoftSectionFrame => {
            ++valueReads;
            return source.axis.at(s);
          },
          jet: (s: number): IAutoMovieViewAxisJet.IJet | null => {
            ++jetReads;
            return source.axis.jet!(s);
          },
        },
      }));
    const held = requireGeometryValue(reader.pointAt(0.5));
    const queries: [number, number][] = [
      [0.5, 0.77],
      [0.5, -0.31],
      [0.125, 3.7],
      [0.5, 0.77],
    ];
    for (const [s, phase] of queries) {
      const expected: IAutoMovieLoftSurfaceJet = Made.oracle(s, phase, 1);
      const actual: IAutoMovieSolidSurface.IJet = requireGeometryValue(reader.jet(s, phase));
      const vectors: readonly AutoMovieVector3Tuple[] = [
        actual.p,
        actual.u,
        actual.v,
        actual.uu,
        actual.uv,
        actual.vv,
      ];
      for (const [index, key] of keys.entries())
        assert.ok(near(vectors[index]!, expected[key]), `original jet ${key} at ${s}/${phase}`);
      assert.ok(near(requireGeometryValue(reader.point(s, phase)), expected.p), `original point at ${s}/${phase}`);
      // A caller can edit a returned vector without affecting later samples.
      actual.p[0] = -100;
    }
    assert.ok(near(requireGeometryValue(held(0.77)), Made.oracle(0.5, 0.77, 1).p), "retained original point");
    assert.deepEqual(valueReads, queries.length + 1, "axis values read");
    assert.deepEqual(jetReads, queries.length, "axis jets read");
  });
});

describe("AutoMovieEngineLoftJet.carries", (): void => {
  /**
   * A relief whose height stands along a direction field of its window
   * (`IAutoMovieLoftRelief.bearing`) stands that height off its wall where one
   * axis, or one axis turned with the phase, cannot.
   *
   * Fixture: a cone lofted round a horizontal path, radius 20 + 0.1 s mm from
   * station 0 to 100, so its outward normal leans back from the radial by
   * `atan(0.1)` at every phase. One relief over stations 20..80 and phases
   * -0.8..0.8, 13 by 13 controls, its inner 7 by 7 at 1 mm, so the height is
   * exactly 1 mm over stations 38..62 and phases -0.32..0.32 (the uniform cubic's
   * partition of unity). Its axis and turn are the radial directions at phases 0
   * and pi / 2; its turn net holds each column's Greville abscissa as a phase
   * from the window's middle, which the uniform cubic reproduces exactly, so
   * `phi = t`, and its tilt net holds the cone's lean everywhere, both built
   * here and not by the engine.
   *
   * Scenarios:
   *
   * 1. The lofted wall is the cone: its radius at stations 40, 50 and 60 is 20 +
   *    0.1 s within 1e-9 mm, and its phase is the polar angle from the radial
   *    at phase 0 toward the radial at pi / 2, the premises of the closed forms
   *    below.
   * 2. At stations 40, 50, 60 and phases -0.3, -0.1, 0, 0.2, 0.3 the relief moves
   *    the wall's point by exactly the closed-form direction, `cos(psi) (cos(t)
   *    a + sin(t) b) + sin(psi) (a x b)`, and the moved point stands 1 mm off
   *    the cone, read in its meridian plane. The same net turned by the window's
   *    rule alone (`turn`, no field) stands `1 / sqrt(1.01)` off it.
   * 3. The relieved skin's jet (`AutoMovieEngineLoftJet.at`) agrees with central
   *    differences of its points in all five derivatives.
   * 4. A field without its turn direction, or with a net of another size than
   *    the heights, is refused where the height is read.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Each scenario reads the public chain readers against an independent closed form; a field ignored, read at the wrong phase, missing its station derivatives in the jet, or admitted without its frame is caught.
   */
  test("a relief whose height stands along a direction field of its window (`IAutoMovieLoftRelief.bearing`) stands that height off its wall where one axis, or one axis turned with the phase, cannot", (): void => {
    const outline = (sign: number): IAutoMovieViewPart.IOutline => ({
      knots: [
        { site: "bottom", station: 0, value: 20 * sign },
        { site: "top", station: 100, value: 30 * sign },
      ],
    });
    const cone: IAutoMovieViewPart = {
      name: "made-cone",
      axis: AutoMovieEngineViewAxis.horizontal(),
      stations: [0, 25, 50, 75, 100],
      front: { positive: outline(1), negative: outline(-1) },
      side: { positive: outline(1), negative: outline(-1) },
      fullness: {
        kind: "shoulder",
        shoulder: {
          knots: [
            {
              site: "bottom",
              station: 0,
              value: AutoMovieEngineViewSection.ELLIPSE,
            },
            {
              site: "top",
              station: 100,
              value: AutoMovieEngineViewSection.ELLIPSE,
            },
          ],
        },
      },
      order: 16,
      samples: 16,
    };
    const bare: IAutoMovieLoftChain | null = AutoMovieEngineViewLoft.create(
      cone,
    ).chain;
    if (bare === null) throw new Error("the made cone did not loft");
    const at = (chain: IAutoMovieLoftChain, s: number, t: number): AutoMovieVector3Tuple =>
      requireGeometryValue(AutoMovieEngineLoftPoint.point(chain, s, t));
    const centre = (s: number): AutoMovieVector3Tuple => scale(
      add(at(bare, s, 0), at(bare, s, Math.PI)),
      0.5,
    );

    // 1.
    for (const s of [40, 50, 60])
      assert.ok(Math.abs(norm(sub(at(bare, s, 0), centre(s))) - (20 + 0.1 * s)) < 1e-9, `the wall's radius at station ${s} is the cone's`);

    // The relief, its field built from the uniform cubic's Greville abscissae: control j of n stands at parameter j - 1 of [0, n - 3].
    const n: number = 13;
    const window = { start: -0.8, end: 0.8 };
    const a: AutoMovieVector3Tuple = unit(sub(at(bare, 50, 0), centre(50)));
    const b: AutoMovieVector3Tuple = unit(
      sub(at(bare, 50, Math.PI / 2), centre(50)),
    );
    for (const s of [40, 50, 60])
      for (const t of [-0.3, 0.2])
        assert.ok(norm(
            sub(
              sub(at(bare, s, t), centre(s)),
              scale(add(scale(a, Math.cos(t)), scale(b, Math.sin(t))), 20 + 0.1 * s),
            ),
          ) < 1e-9, `the wall's phase is its polar angle at station ${s} phase ${t}`);
    const path: AutoMovieVector3Tuple = unit(sub(centre(51), centre(50)));
    const side: number = Math.sign(dot(cross(a, b), path));
    const lean: number = -side * Math.atan(0.1);
    const heights: number[] = Array.from(
      { length: n * n },
      (_: unknown, k: number): number => {
        const [i, j] = [Math.floor(k / n), k % n];
        return i >= 3 && i <= n - 4 && j >= 3 && j <= n - 4 ? 1 : 0;
      },
    );
    const turns: number[] = Array.from(
      { length: n * n },
      (_: unknown, k: number): number => window.start + (((k % n) - 1) / (n - 3)) * (window.end - window.start),
    );
    const fielded: IAutoMovieLoftRelief = {
      name: "fielded",
      stations: { start: 20, end: 80 },
      phases: window,
      axis: a,
      turn: b,
      bearing: { turn: turns, tilt: new Array<number>(n * n).fill(lean) },
      rows: n,
      columns: n,
      heights,
    };
    const relieved: IAutoMovieLoftChain = { ...bare, reliefs: [fielded] };
    const turned: IAutoMovieLoftChain = {
      ...bare,
      reliefs: [{ ...fielded, bearing: undefined }],
    };

    // The distance of a point from the cone, in its meridian plane.
    const off = (q: AutoMovieVector3Tuple, s: number): number => {
      const d: AutoMovieVector3Tuple = sub(q, centre(s));
      const along: number = dot(d, path);
      const rho: number = norm(sub(d, scale(path, along)));
      return (rho - (20 + 0.1 * (s + along))) / Math.sqrt(1.01);
    };

    // 2.
    for (const s of [40, 50, 60])
      for (const t of [-0.3, -0.1, 0, 0.2, 0.3]) {
        const expected: AutoMovieVector3Tuple = add(
          scale(add(scale(a, Math.cos(t)), scale(b, Math.sin(t))), Math.cos(lean)),
          scale(cross(a, b), Math.sin(lean)),
        );
        const moved: AutoMovieVector3Tuple = sub(
          at(relieved, s, t),
          at(bare, s, t),
        );
        assert.ok(norm(sub(moved, expected)) < 1e-12, `the field moves the wall along its closed form at station ${s} phase ${t}`);
        assert.ok(Math.abs(off(at(relieved, s, t), s) - 1) < 1e-9, `a 1 mm height stands 1 mm off the cone at station ${s} phase ${t}`);
        assert.ok(Math.abs(off(at(turned, s, t), s) - 1 / Math.sqrt(1.01)) < 1e-9, `the window's turn alone stands 1 / sqrt(1.01) off it at station ${s} phase ${t}`);
      }

    // 3.
    assert.ok(AutoMovieEngineLoftJet.carries(relieved), "the made cone carries jets");
    const d: number = 1e-3;
    for (const [s, t] of [
      [30, -0.6],
      [45, 0.25],
      [55, -0.1],
      [70, 0.5],
    ] as [number, number][]) {
      const jet: IAutoMovieLoftSurfaceJet = requireGeometryValue(AutoMovieEngineLoftJet.at(
        relieved,
        s,
        t,
      ));
      const p = (x: number, y: number): AutoMovieVector3Tuple => at(
        relieved,
        x,
        y,
      );
      const differences: [string, AutoMovieVector3Tuple, AutoMovieVector3Tuple][] = [
        ["s", jet.s, scale(sub(p(s + d, t), p(s - d, t)), 1 / (2 * d))],
        ["t", jet.t, scale(sub(p(s, t + d), p(s, t - d)), 1 / (2 * d))],
        [
          "ss",
          jet.ss,
          scale(
            add(sub(p(s + d, t), scale(p(s, t), 2)), p(s - d, t)),
            1 / (d * d),
          ),
        ],
        [
          "tt",
          jet.tt,
          scale(
            add(sub(p(s, t + d), scale(p(s, t), 2)), p(s, t - d)),
            1 / (d * d),
          ),
        ],
        [
          "st",
          jet.st,
          scale(
            sub(
              sub(p(s + d, t + d), p(s + d, t - d)),
              sub(p(s - d, t + d), p(s - d, t - d)),
            ),
            1 / (4 * d * d),
          ),
        ],
      ];
      for (const [name, exact, approximate] of differences)
        assert.ok(norm(sub(exact, approximate)) <= 1e-4 * Math.max(1, norm(exact)), `the jet's ${name} at station ${s} phase ${t} agrees with its central difference`);
    }

    // 4.
    assert.equal(
      AutoMovieEngineLoftPoint.point(
        { ...bare, reliefs: [{ ...fielded, turn: undefined }] },
        50,
        0,
      ).success, false, "a field without its turn direction is refused");
    assert.equal(
        AutoMovieEngineLoftPoint.point(
          {
            ...bare,
            reliefs: [{ ...fielded, bearing: { turn: turns.slice(1) } }],
          },
          50,
          0,
        ).success, false, "a field net of another size than the heights is refused");
  });
});
