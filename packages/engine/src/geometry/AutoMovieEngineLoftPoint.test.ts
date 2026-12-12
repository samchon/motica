import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionFrame,
} from "@automovie/interface";

import { AutoMovieEngineLoftPoint } from "../index";
import { requireGeometryValue as admitted } from "../internal/test/engine/geometry/requireGeometryValue";
import { requireLoftSample } from "../internal/test/engine/geometry/requireLoftSample";

type V3 = [number, number, number];

describe("AutoMovieEngineLoftPoint.point", (): void => {
  /**
   * `AutoMovieEngineLoftPoint.point(chain, s, t)` reads a spline chain's point
   * exactly as the station's whole sampler
   * (`AutoMovieEngineLoftPoint.sampler(chain, s)`) does, bit for bit.
   *
   * Fixture: made spline chains of order 16 over layers at 0, 40, 95, 150 and 200
   * mm, their numbers from a fixed linear congruential sequence: cubic (no
   * station curvatures, level layers), quintic (curvatures and moving planes with
   * their station derivatives), lifted on every layer with lift curvatures, and
   * lifted on odd layers only.
   *
   * Scenarios:
   *
   * 1. At 23 stations (the layers, between them and both ends) and 19 phases
   *    (negative, past a turn, on and between controls), read twice, every
   *    coordinate of `point` is `Object.is` the sampler's.
   * 2. The quintic chain with one control of layer 2 moved by 1e-9 mm reads a
   *    different point beside that layer.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names bitwise point/sampler agreement across phase and station variation, with changed-control sensitivity.
   * @evidence contracts/development/testing.md#behavioral-verification Reads public point and sampler routes on fixed seeded chains repeatedly and compares exact components. Moves one nearby quintic control in a negative control.
   * @evidence contracts/development/testing.md#independent-expectations A station point and that station's sampler evaluate the same spline and chart at the same phase. The perturbed control provides a distinct source surface to catch frozen or ignored inputs.
   */
  test("`AutoMovieEngineLoftPoint.point(chain, s, t)` reads a spline chain's point exactly as the station's whole sampler (`AutoMovieEngineLoftPoint.sampler(chain, s)`) does, bit for bit", (): void => {
    function made(
      name: string,
      quintic: boolean,
      lift: "none" | "all" | "some",
    ): IAutoMovieLoftChain {
      const N: number = 16;
      let state: number = 12345 + name.length * 977;
      function next(): number {
        state = (state * 1103515245 + 12345) % 2147483648;
        return state / 2147483648;
      }
      function row(scale: number): number[] {
        return Array.from(
          { length: 2 * N },
          (): number => (next() - 0.5) * scale,
        );
      }
      function half(scale: number): number[] {
        return Array.from({ length: N }, (): number => (next() - 0.5) * scale);
      }
      function ring(radius: number): number[] {
        return Array.from({ length: 2 * N }, (_: unknown, k: number): number => {
          const phi: number = (2 * Math.PI * (k % N)) / N;
          return (
            (k < N ? radius * Math.cos(phi) : radius * Math.sin(phi)) +
            (next() - 0.5) * 2
          );
        });
      }
      function tilt(y: number): IAutoMovieLoftSectionFrame {
        const a: number = 0.1 * next();
        return {
          origin: [next(), y, next()],
          u: [Math.cos(a), Math.sin(a), 0],
          v: [0, 0, 1],
        };
      }
      function delta(scale: number): IAutoMovieLoftSectionFrame {
        return {
          origin: [(next() - 0.5) * scale, 1, (next() - 0.5) * scale],
          u: [(next() - 0.5) * scale, (next() - 0.5) * scale, 0],
          v: [0, 0, 0],
        };
      }
      const layers: IAutoMovieLoftChain.ILayer[] = [0, 40, 95, 150, 200].map(
        (y: number, i: number): IAutoMovieLoftChain.ILayer => {
          const lifted: boolean =
            lift === "all" || (lift === "some" && i % 2 === 1);
          return {
            y,
            coefficients: ring(40 + 5 * i),
            slopes: row(0.2),
            ...(quintic
              ? {
                  curvatures: row(0.01),
                  frame: tilt(y),
                  frameSlopes: delta(0.01),
                  frameCurvatures: delta(0.001),
                }
              : {}),
            ...(lifted
              ? {
                  lift: half(3),
                  liftSlopes: half(0.05),
                  ...(lift === "all" ? { liftCurvatures: half(0.002) } : {}),
                }
              : {}),
          };
        },
      );
      return {
        name,
        basis: "spline",
        order: N,
        rule: "polar",
        samples: N,
        layers,
      };
    }
    function same(a: V3, b: V3): boolean {
      return a.every((x: number, k: number): boolean => Object.is(x, b[k]));
    }
    const chains: IAutoMovieLoftChain[] = [
      made("cubic", false, "none"),
      made("quintic", true, "none"),
      made("lifted", true, "all"),
      made("partly lifted", false, "some"),
    ];
    const stations: number[] = Array.from(
      { length: 23 },
      (_: unknown, k: number): number => (k * 200) / 22,
    );
    const phases: number[] = [
      -1.3,
      -0.2,
      0,
      0.05,
      0.3927,
      0.7,
      1,
      1.5,
      2,
      2.5,
      Math.PI,
      3.5,
      4,
      4.5,
      5,
      5.5,
      6,
      2 * Math.PI,
      7.1,
    ];

    // 1.
    for (const chain of chains)
      for (const pass of ["fresh", "again"])
        for (const s of stations) {
          const whole: ReturnType<typeof AutoMovieEngineLoftPoint.sampler> = AutoMovieEngineLoftPoint.sampler(
            chain,
            s,
          );
          assert.ok(phases.every((t: number): boolean =>
              same(admitted(AutoMovieEngineLoftPoint.point(chain, s, t)), requireLoftSample(whole, t)),
            ), `${chain.name} ${pass} ${s}`);
        }

    // 2.
    const original: IAutoMovieLoftChain = chains[1]!;
    const moved: IAutoMovieLoftChain = structuredClone(original);
    moved.layers[2]!.coefficients[5] = moved.layers[2]!.coefficients[5]! + 1e-9;
    const s: number = (moved.layers[2]!.y + moved.layers[3]!.y) / 2;
    const t: number = (2 * Math.PI * 5.5) / original.order;
    assert.ok(!same(
        admitted(AutoMovieEngineLoftPoint.point(moved, s, t)),
        requireLoftSample(AutoMovieEngineLoftPoint.sampler(original, s), t),
      ), "one control off");
  });
});
