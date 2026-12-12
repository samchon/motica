import assert from "node:assert/strict";
import { requireGeometryValue as admitted } from "../internal/test/engine/geometry/requireGeometryValue";
import { readGeometryRefusal } from "../internal/test/engine/geometry/readGeometryRefusal";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieLoftChain,
  IAutoMovieLoftViewSource,
  IAutoMovieViewPart,
} from "@automovie/interface";

import {
  AutoMovieEngineLoftPoint,
  AutoMovieEngineViewAxis,
  AutoMovieEngineViewLoft,
  AutoMovieEngineViewSection,
} from "../index";

function add(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale(a: AutoMovieVector3Tuple, k: number): AutoMovieVector3Tuple {
  return [a[0] * k, a[1] * k, a[2] * k];
}

function norm(a: AutoMovieVector3Tuple): number {
  return Math.hypot(a[0], a[1], a[2]);
}

describe("AutoMovieEngineViewLoft.create", (): void => {
  /**
   * A mixed span blends two view laws (`IAutoMovieLoftSectionConnectSpanMixed` with view sources on both sides): with its native law
   * inside (`nativeEnd: "inside"`), the native law owns the span's core, the other law both its ends, and over each taper the two are
   * blended at equal phase by the quintic weight. So a feature line on its own station domain is one span on the plain family's chain.
   *
   * Fixture: two made families lofted round one horizontal path from station 0 to 100 mm (`AutoMovieEngineViewLoft`): the plain one a
   * cone of radius `20 + 0.1 s` mm, the line an ellipse of half axes `24 + 0.1 s` and `17 + 0.05 s` mm. The plain chain carries one
   * mixed span from 30 to 70 mm, the line's source inside, the plain source outside, with a 10 mm taper at each end.
   *
   * Scenarios:
   *
   * 1. On the core, stations 40, 50 and 60 mm, the chain reads the line's own chain within 1e-9 mm at every phase read.
   * 2. Outside the span, stations 10, 25, 75 and 90 mm, it reads the plain chain within 1e-9 mm.
   * 3. At each taper's middle, stations 35 and 65 mm, it reads the mean of the two within 1e-9 mm: the quintic is a half there.
   * 4. At the four joints, stations 30, 40, 60 and 70 mm, its first and second station derivatives read from either side agree:
   *    the blend is C2 there.
   * 5. A span whose inside law has no taper is refused where it is read.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Each scenario reads the public chain reader (`AutoMovieEngineLoftPoint.point`) on lofted chains against the two families' own chains, independently lofted.
   * @evidence contracts/development/testing.md#independent-expectations The core and the outside are the two families exactly; the taper's middle is their mean by the quintic's symmetry; continuity is read by one-sided differences on each side, which a linear or a cubic weight fails at the second derivative.
   * @evidence contracts/development/common.md#meaningful-documentation The comment states the contract, the fixture and each scenario's expectation.
   */
  test("a mixed span blends two view laws (`IAutoMovieLoftSectionConnectSpanMixed` with view sources on both sides)", (): void => {
    function family(name: string, front: (s: number) => number, side: (s: number) => number): IAutoMovieLoftChain {
      const outline = (f: (s: number) => number, sign: number): IAutoMovieViewPart.IOutline => ({
        knots: [
          { site: "bottom", station: 0, value: f(0) * sign },
          { site: "top", station: 100, value: f(100) * sign },
        ],
      });
      const part: IAutoMovieViewPart = {
        name,
        axis: AutoMovieEngineViewAxis.horizontal(),
        stations: [0, 25, 50, 75, 100],
        front: { positive: outline(front, 1), negative: outline(front, -1) },
        side: { positive: outline(side, 1), negative: outline(side, -1) },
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
      const chain: IAutoMovieLoftChain | null = AutoMovieEngineViewLoft.create(
        part,
      ).chain;
      if (chain === null || chain.nativeSource === undefined) throw new Error(`the made ${name} did not loft with its own source`);
      return chain;
    }
    const plain: IAutoMovieLoftChain = family(
      "plain",
      (s: number): number => 20 + 0.1 * s,
      (s: number): number => 20 + 0.1 * s,
    );
    const line: IAutoMovieLoftChain = family(
      "line",
      (s: number): number => 24 + 0.1 * s,
      (s: number): number => 17 + 0.05 * s,
    );
    const source = (chain: IAutoMovieLoftChain): IAutoMovieLoftViewSource.ISource => chain.nativeSource!.data;
    const blended: IAutoMovieLoftChain = {
      ...plain,
      sectionSpans: [
        {
          kind: "mixed",
          from: 30,
          to: 70,
          nativeEnd: "inside",
          taper: 10,
          native: source(line),
          basis: source(plain),
        },
      ],
    };
    const at = (chain: IAutoMovieLoftChain, s: number, t: number): AutoMovieVector3Tuple =>
      admitted(AutoMovieEngineLoftPoint.point(chain, s, t));
    const phases: number[] = [0, 0.7, 2, -1.2, Math.PI];

    // 1.
    assert.ok([40, 50, 60].every((s: number): boolean =>
        phases.every(
          (t: number): boolean => norm(sub(at(blended, s, t), at(line, s, t))) < 1e-9,
        ),
      ), "the core is the line");

    // 2.
    assert.ok([10, 25, 75, 90].every((s: number): boolean =>
        phases.every(
          (t: number): boolean => norm(sub(at(blended, s, t), at(plain, s, t))) < 1e-9,
        ),
      ), "outside, the plain");

    // 3.
    assert.ok([35, 65].every((s: number): boolean =>
        phases.every(
          (t: number): boolean => norm(sub(at(blended, s, t), scale(add(at(plain, s, t), at(line, s, t)), 0.5))) < 1e-9,
        ),
      ), "the taper's middle is the mean");

    // 4.
    const h: number = 0.01;
    for (const s of [30, 40, 60, 70])
      for (const t of phases) {
        const p = (k: number): AutoMovieVector3Tuple => at(blended, s + k * h, t);
        // Second-order one-sided first derivatives, and first-order one-sided second derivatives, from each side.
        const ahead: AutoMovieVector3Tuple = scale(
          add(add(scale(p(0), -3), scale(p(1), 4)), scale(p(2), -1)),
          1 / (2 * h),
        );
        const behind: AutoMovieVector3Tuple = scale(
          add(add(scale(p(0), 3), scale(p(-1), -4)), p(-2)),
          1 / (2 * h),
        );
        const aheadTwice: AutoMovieVector3Tuple = scale(
          add(
            add(scale(p(0), 2), scale(p(1), -5)),
            add(scale(p(2), 4), scale(p(3), -1)),
          ),
          1 / (h * h),
        );
        const behindTwice: AutoMovieVector3Tuple = scale(
          add(
            add(scale(p(0), 2), scale(p(-1), -5)),
            add(scale(p(-2), 4), scale(p(-3), -1)),
          ),
          1 / (h * h),
        );
        assert.ok(norm(sub(ahead, behind)) < 1e-4, `C1 at station ${s} phase ${t}`);
        assert.ok(norm(sub(aheadTwice, behindTwice)) < 2e-2, `C2 at station ${s} phase ${t}`);
      }

    // 5.
    assert.match(readGeometryRefusal(
      AutoMovieEngineLoftPoint.point(
        {
          ...plain,
          sectionSpans: [
            {
              kind: "mixed",
              from: 30,
              to: 70,
              nativeEnd: "inside",
              native: source(line),
              basis: source(plain),
            },
          ],
        },
        50,
        0,
      )), /needs a positive taper/, "an inside law with no taper is refused");
  });
});
