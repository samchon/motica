import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfileSource,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieEngineConstruction,
  AutoMovieEngineConstructionProfile,
  AutoMovieEngineConstructionProfileGrid,
} from "../index";

describe("AutoMovieEngineConstructionProfileGrid.create", (): void => {
  /**
   * Admit numeric addresses and source readings of an original piecewise profile,
   * then read finite station, derivative and inspection results.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the authored and queried addresses, borrowed original callbacks, world derivative orders and sampling counts verified by the test.
   * @evidence contracts/development/testing.md#behavioral-verification Runs profile preparation and its returned readers, the original grid builder, and the public inspection sampler with finite controls and malformed or unrepresentable operands. Verifies named admission errors, false or null where the reader returns an absence, and source exception identity.
   * @evidence contracts/development/testing.md#independent-expectations A radius-two circle makes one turn in four original clock units. At its quarter turn the point is two millimetres along the frame's z direction, its tangent is minus four pi along x per normalized coordinate, and its second derivative is minus eight pi squared along z. The inspection fixture converts ten millimetres to 0.01 metres on a straight tube.
   */
  test("admit numeric addresses and source readings of an original piecewise profile, then read finite station, derivative and inspection results", (): void => {
    const problems: string[] = [];
    function check(description: string, holds: boolean): void {
      if (!holds) problems.push(description);
    }
    function refuses(
      description: string,
      read: () => IAutoMovieResult<unknown, IAutoMovieGeometryError, null>,
      reason: string,
    ): void {
      const result = read();
      check(
        description,
        !result.success && result.value === null &&
          result.errors.some((error: IAutoMovieGeometryError): boolean =>
            error.domain === "geometry" && error.reason.includes(reason)),
      );
    }
    function value<T>(result: IAutoMovieResult<T, IAutoMovieGeometryError, null>): T {
      assert.ok(result.success, JSON.stringify(result));
      return result.value;
    }
    function close(value: number, expected: number): boolean {
      return Math.abs(value - expected) < 1e-12;
    }
    function point(_station: number, clock: number): IAutoMovieConstructionProfileSource.ILocalVector {
      const angle = (Math.PI / 2) * clock;
      return { u: 2 * Math.cos(angle), v: 2 * Math.sin(angle) };
    }
    const phase: NonNullable<
      IAutoMovieConstructionProfileSource.ICurve["phase"]
    > = (station, clock) => {
      const p = point(station, clock);
      return { success: true, value: {
        p,
        t: { u: -(Math.PI / 2) * p.v, v: (Math.PI / 2) * p.u },
        tt: { u: -(Math.PI ** 2 / 4) * p.u, v: -(Math.PI ** 2 / 4) * p.v },
      } };
    };
    const curve: IAutoMovieConstructionProfileSource.ICurve = {
      domain: { start: -1, end: 3 },
      clock: { start: 0, end: 4 },
      period: 4,
      point: (station, clock) => ({ success: true, value: point(station, clock) }),
      phase,
      jet: (station, clock) => {
        const reading = value(phase(station, clock));
        return { success: true, value: {
          ...reading, tt: reading.tt!,
          s: { u: 0, v: 0 }, ss: { u: 0, v: 0 }, st: { u: 0, v: 0 },
        } };
      },
    };
    const source: IAutoMovieConstructionProfileSource = {
      definition: {
        name: "circle",
        domain: { start: 0, end: 0.002 },
        plane: "plane",
        loops: [
          {
            id: "outer",
            kind: "outer",
            orientation: 1,
            domain: { start: 0, end: 0.002 },
            pieces: [
              {
                id: "ring",
                source: "original",
                clock: { start: 0, end: 4 },
                direction: 1,
                branch: "outer",
              },
            ],
          },
        ],
        guides: [{ id: "front", piece: "ring", clock: 0 }],
        regions: [
          {
            id: "skin",
            logicalParts: ["circle"],
            pieces: ["ring"],
            material: "material",
            binding: "binding",
          },
        ],
        revisions: {
          source: "source",
          constraints: "constraints",
          topology: "topology",
        },
      },
      plane: {
        id: "plane",
        axis: {
          at: (station) => ({
            origin: [3, station, 5],
            u: [1, 0, 0],
            v: [0, 0, 1],
          }),
        },
      },
      curves: new Map([["original", curve]]),
    };
    function withCurve(
      change: Partial<IAutoMovieConstructionProfileSource.ICurve>,
    ): IAutoMovieConstructionProfileSource {
      return {
        ...source,
        curves: new Map([["original", { ...curve, ...change }]]),
      };
    }
    const prepare = AutoMovieEngineConstructionProfile.create;
    const valid = value(prepare(source));
    const retained = valid.surfaces.get("ring")!;
    const original = valid.originals.get("ring")!;
    const cardinal = value(valid.phase("ring", 1, 0.25));
    check(
      "closed physical interval section endpoints",
      value(valid.section(0))[0] === "outer" && value(valid.section(2))[0] === "outer",
    );
    check(
      "independent cardinal millimetres and phase derivatives",
      close(cardinal.p.x, 3) &&
        cardinal.p.y === 1 &&
        close(cardinal.p.z, 7) &&
        close(cardinal.t.x, -4 * Math.PI) &&
        cardinal.t.y === 0 &&
        close(cardinal.t.z, 0) &&
        cardinal.tt !== null &&
        close(cardinal.tt.x, 0) &&
        cardinal.tt.y === 0 &&
        close(cardinal.tt.z, -8 * Math.PI ** 2),
    );
    const alias = value(retained.point!(0, 1.25));
    check(
      "finite periodic alias remains readable",
      value(valid.atlas.kept(0, 0, 1.25)) &&
        close(alias[0]!, 3) &&
        alias[1] === 0 &&
        close(alias[2]!, 7),
    );
    check(
      "retained membership includes both finite chart corners",
      value(valid.contains("skin", "ring", 0, 0)) &&
        value(valid.contains("skin", "ring", 2, 1)),
    );
    check(
      "finite original station beyond retained end",
      value(original.point!(3, 0))[1] === 3,
    );
    refuses(
      "point remains available when the same chart has no frame total2",
      () => retained.jet(0, 1.25),
      "requires actual complete plane2",
    );
    check(
      "finite nonperiodic next boundary maps to first clock",
      value(value(prepare(withCurve({ period: undefined }))).atlas.across(0, 1, 1.1))?.v === 0,
    );
    const unjoined = value(prepare(withCurve({
      period: undefined,
      point: (station, clock) => {
        const local = point(station, clock);
        return { success: true, value: { u: local.u + clock, v: local.v } };
      },
    })));
    refuses(
      "a chart crossing refuses a mismatched unperiodic seam",
      () => unjoined.atlas.across(0, 1, 1.1),
      "mismatched actual boundary query",
    );
    const grid = value(AutoMovieEngineConstructionProfileGrid.create(valid, 0.25));
    check(
      "finite grid keeps both endpoints and the quarter mark",
      grid.length === 1 &&
        grid[0]!.stations[0] === 0 &&
        grid[0]!.stations.at(-1) === 2 &&
        grid[0]!.phases.get("ring")!.includes(0.25),
    );
    const refusedPoint: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> = {
      success: false,
      value: null,
      errors: [
        {
          domain: "geometry", kind: "surface", severity: "error",
          path: "curve.origin", value: null,
          expected: "A local point from the retained datum.",
          reason: "The original curve lost its datum.",
          fix: "Restore the authored station datum.",
        },
        {
          domain: "geometry", kind: "surface", severity: "error",
          path: "curve.axis", value: null,
          expected: "A local chart axis.",
          reason: "The original curve lost its axis.",
          fix: "Restore the authored chart axis.",
        },
      ],
    };
    const refusedGrid = value(prepare(withCurve({ point: () => refusedPoint })));
    assert.deepEqual(AutoMovieEngineConstructionProfileGrid.create(refusedGrid, 0.25), refusedPoint);
    const nullable = value(prepare(
      withCurve({ phase: () => ({ success: true, value: {
        p: { u: 2, v: 0 }, t: { u: 0, v: Math.PI }, tt: null,
      } }) }),
    ));
    const partial = value(nullable.phase("ring", 1, 0));
    check(
      "null second derivative remains available as null",
      partial.tt === null && partial.t.z === 4 * Math.PI,
    );

    const unrepresentable: IAutoMovieConstructionProfile["domain"][] = [
      { start: -Number.MAX_VALUE, end: Number.MAX_VALUE },
      { start: 0, end: Number.MAX_VALUE },
    ];
    for (const domain of unrepresentable)
      refuses(
        "unrepresentable retained millimetre domain " + JSON.stringify(domain),
        () =>
          prepare({
            ...source,
            definition: { ...source.definition, domain },
          }),
        "has no retained domain",
      );
    refuses(
      "guide clock outside its piece",
      () =>
        prepare({
          ...source,
          definition: {
            ...source.definition,
            guides: [{ id: "front", piece: "ring", clock: 5 }],
          },
        }),
      "Original guide front",
    );
    refuses(
      "nonpositive borrowed original period",
      () => prepare(withCurve({ period: 0 })),
      "positive declared period",
    );
    refuses(
      "section station outside the retained domain",
      () => valid.section(5),
      "outside its retained domain",
    );
    refuses(
      "phase station outside the piece chart",
      () => valid.phase("ring", 5, 0),
      "outside its actual piece chart",
    );
    const overflow = value(prepare(
      withCurve({
        point: () => ({ success: true, value: { u: Number.MAX_VALUE, v: 0 } }),
        phase: () => ({ success: true, value: {
          p: { u: 2, v: 0 }, t: { u: Number.MAX_VALUE, v: 0 }, tt: null,
        } }),
      }),
    ));
    refuses(
      "finite phase coefficients can overflow world derivatives",
      () => overflow.phase("ring", 1, 0),
      "unrepresentable world result",
    );
    const overflowingPoint = value(prepare({
      ...withCurve({ point: () => ({ success: true, value: { u: Number.MAX_VALUE, v: 0 } }) }),
      plane: {
        id: "plane",
        axis: {
          at: (station) => ({
            origin: [Number.MAX_VALUE, station, 5],
            u: [1, 0, 0],
            v: [0, 0, 1],
          }),
        },
      },
    }));
    refuses(
      "finite point operands can overflow world millimetres",
      () => overflowingPoint.surfaces.get("ring")!.point!(1, 0),
      "point is not representable",
    );
    const narrowClock: IAutoMovieConstructionProfileSource.ICurve["clock"] = {
      start: 0,
      end: Number.MIN_VALUE,
    };
    refuses(
      "finite source period and width can overflow the normalized period",
      () => {
        const tiny = withCurve({ period: 4, clock: narrowClock });
        return prepare({
          ...tiny,
          definition: {
            ...tiny.definition,
            loops: tiny.definition.loops.map((loop) => ({
              ...loop,
              pieces: loop.pieces.map((piece) => ({
                ...piece,
                clock: narrowClock,
              })),
            })),
          },
        });
      },
      "period is not representable",
    );
    const fallback = value(value(prepare(withCurve({ phase: undefined }))).phase("ring", 1, 0.25));
    check(
      "missing phase callback keeps original jet fallback",
      close(fallback.t.x, -4 * Math.PI) &&
        close(fallback.tt!.z, -8 * Math.PI ** 2),
    );
    const foreign = new Error("original point failure");
    const throwing = value(prepare(
      withCurve({
        point: () => {
          throw foreign;
        },
      }),
    ));
    let seen: unknown;
    try {
      throwing.surfaces.get("ring")!.point!(1, 0);
    } catch (error) {
      seen = error;
    }
    check("foreign callback exception identity", seen === foreign);
    refuses(
      "grid requires a positive tolerance",
      () => AutoMovieEngineConstructionProfileGrid.create(valid, 0),
      "positive millimetre chord tolerance",
    );

    const chain: IAutoMovieLoftChain = {
      name: "tube",
      order: 1,
      rule: "polar",
      samples: 8,
      layers: [
        { y: 0, coefficients: [10, 0, 0], slopes: [0, 0, 0] },
        { y: 20, coefficients: [10, 0, 0], slopes: [0, 0, 0] },
      ],
    };
    const sampled = AutoMovieEngineConstruction.sampleConstructionCurves(
      {
        chains: [chain],
        surfaces: [
          {
            name: "tube",
            orientation: 1,
            domain: [0, 20],
            point: (station, angle) => ({ success: true, value: [
              10 * Math.cos(angle),
              station,
              10 * Math.sin(angle),
            ] }),
            jet: (station, angle) => ({ success: true, value: {
              p: [10 * Math.cos(angle), station, 10 * Math.sin(angle)],
              u: [0, 1, 0],
              v: [-10 * Math.sin(angle), 0, 10 * Math.cos(angle)],
              uu: [0, 0, 0],
              uv: [0, 0, 0],
              vv: [-10 * Math.cos(angle), 0, -10 * Math.sin(angle)],
            } }),
          },
        ],
        diagnostics: [],
      },
      { phases: 8, steps: 2 },
    );
    assert.ok(sampled.success);
    const curves = sampled.value;
    check(
      "inspection preserves seven curves and metre samples",
      curves.length === 7 &&
        curves[0]?.kind === "section" &&
        curves[0].points.length === 24 &&
        curves[0].points[0] === 0.01 &&
        curves[0].points[1] === 0 &&
        curves[0].points[2] === 0 &&
        curves[2]?.kind === "guide" &&
        curves[2].points[4] === 0.01 &&
        curves[6]?.kind === "axis" &&
        curves[6].points[7] === 0.02,
    );
    for (const options of [{ steps: 0 }, { phases: 4 }, { phases: 10 }]) {
      const rejected = AutoMovieEngineConstruction.sampleConstructionCurves(
        { chains: [], surfaces: [], diagnostics: [] },
        options,
      );
      const field = options.steps === undefined ? "phases" : "steps";
      check(
        "sampling rejects invalid " +
          field +
          ": " +
          (options.steps ?? options.phases),
        !rejected.success && rejected.value.length === 0 &&
          rejected.errors.some((error: IAutoMovieGeometryError): boolean =>
            error.reason.includes("sampleAutoMovieConstructionCurves: " + field)),
      );
    }
    assert.deepEqual(problems, [], "original profile numeric admission and finite controls");
  });
});
