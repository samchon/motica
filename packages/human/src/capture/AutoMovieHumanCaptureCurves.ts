import {
  AutoMovieEngineConstruction,
  AutoMovieEngineLoftPoint,
} from "@automovie/engine";
import type {
  IAutoMovieConstructionCurve,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanF1,
  IAutoMovieMark,
  IAutoMovieViewLoft,
} from "@automovie/interface";

import { AutoMovieHumanConicLoft } from "../generation/AutoMovieHumanConicLoft";

/**
 * Builds construction-curve inspection marks for a Human capture figure.
 */
export namespace AutoMovieHumanCaptureCurves {
  /*
   * The authored figure data used to build the construction marks.
   */
  export interface IInput {
    /*
     * The person's name and scene path.
     */
    person: string;

    /*
     * The person's authored families and their mirroring.
     */
    members: readonly IAutoMovieHumanF1.IMember[];
  }

  /*
   * The generated construction-curve marks.
   */
  export type IOutput = IAutoMovieResult<IAutoMovieMark[], IAutoMovieGeometryError>;

  /*
   * The construction of a person as inspection marks: each authored family's
   * section rings at its knots, its four guide rails and its axis, so
   * `marks=curve/*` draws what the figure is lofted from.
   *
   * Each family is lofted alone through `AutoMovieHumanConicLoft` at its knots
   * and at stations at most 4 mm apart between them, as it is before the
   * generator sews it into the body, and the curves are read only at those
   * stations. A section is the closed ring of 48 samples at one authored knot; a
   * guide is the rail at one quarter phase through every station; the axis joins
   * the mean of each station's ring. A sample the chain cannot evaluate is left
   * out and flags its curve, as does a diagnostic of the family's loft, and a
   * curve left with fewer than two points is dropped. A mirrored family's curves
   * are emitted again reflected in the median plane `z = 0` under the twin's
   * name, `<family>.mirror`, the name its surface piece has. Points are metres in
   * the figure's frame.
   *
   * The marks are anchored to the person's object at path `person`, so a curve's
   * path is the person, the family and the curve, such as `f1/arm/section/2` or
   * `f1/arm.mirror/guide/0`. A sewn family's surface is part of the person's
   * `body` piece, so its curves are the only paths that name it apart.
   * Parameter input: The person and its authored families.
   * Returns: The marks, family by family.
   */
  export function mark(input: IInput): IOutput {
    const { person, members }: IInput = input;
    const errors: IAutoMovieGeometryError[] = [];
    const warnings: IAutoMovieGeometryError[] = [];
    const curves: IAutoMovieConstructionCurve[] = [];
    for (const { family, mirrored } of members) {
      // Stations: every knot, and enough between consecutive knots to keep them at most STEP apart.
      const stations: number[] = [];
      family.knots.forEach((knot: number, i: number): void => {
        stations.push(knot);
        const next: number | undefined = family.knots[i + 1];
        if (next === undefined) return;
        const count: number = Math.ceil((next - knot) / STEP);
        for (let k: number = 1; k < count; k++)
          stations.push(knot + ((next - knot) * k) / count);
      });
      const loft: IAutoMovieViewLoft.IResult = AutoMovieHumanConicLoft.create(
        family,
        stations,
      );
      if (loft.chain === null) continue;
      const chain: NonNullable<IAutoMovieViewLoft.IResult["chain"]> = loft.chain;

      // One ring per station, millimetres converted to metres; a sample the chain refuses is null.
      let flagged: boolean = loft.diagnostics.length !== 0;
      const rings: (number[] | null)[][] = [];
      for (const station of stations) {
        const source: ReturnType<typeof AutoMovieEngineLoftPoint.sampler> =
          AutoMovieEngineLoftPoint.sampler(chain, station);
        if (source.warnings !== undefined) warnings.push(...source.warnings);
        if (!source.success) {
          errors.push(...source.errors);
          flagged = true;
          rings.push(new Array<null>(PHASES).fill(null));
          continue;
        }
        const ring: (number[] | null)[] = [];
        for (let j: number = 0; j < PHASES; ++j) {
          const sample: ReturnType<typeof source.value> = source.value((2 * Math.PI * j) / PHASES);
          if (sample.warnings !== undefined) warnings.push(...sample.warnings);
          if (!sample.success) {
            errors.push(...sample.errors);
            flagged = true;
            ring.push(null);
            continue;
          }
          const [x, y, z]: typeof sample.value = sample.value;
          ring.push([x / 1000, y / 1000, z / 1000]);
        }
        rings.push(ring);
      }
      const own: IAutoMovieConstructionCurve[] = [];
      function curve(
        id: string,
        kind: IAutoMovieConstructionCurve.Kind,
        closed: boolean,
        points: (number[] | null)[],
      ): void {
        const kept: number[][] = points.filter(
          (p: number[] | null): p is number[] => p !== null,
        );
        if (kept.length >= 2)
          own.push({
            id: `${family.name}/${id}`,
            kind,
            part: family.name,
            closed,
            points: kept.flat(),
            flagged: flagged || kept.length !== points.length,
          });
      }
      family.knots.forEach((knot: number, i: number): void =>
        curve(`section/${i}`, "section", true, rings[stations.indexOf(knot)]!),
      );
      for (let quarter: number = 0; quarter < 4; quarter++)
        curve(
          `guide/${quarter}`,
          "guide",
          false,
          rings.map(
            (ring: (number[] | null)[]): number[] | null =>
              ring[(quarter * PHASES) / 4]!,
          ),
        );
      curve(
        "axis",
        "axis",
        false,
        rings.map((ring: (number[] | null)[]): number[] | null => {
          if (ring.some((p: number[] | null): boolean => p === null)) return null;
          const sum: number[] = [0, 0, 0];
          for (const p of ring as number[][])
            for (let c: number = 0; c < 3; c++) sum[c]! += p[c]! / PHASES;
          return sum;
        }),
      );
      curves.push(...own);
      if (mirrored)
        for (const original of own)
          curves.push({
            ...original,
            id: `${original.part}.mirror${original.id.slice(original.part.length)}`,
            part: `${original.part}.mirror`,
            points: original.points.map((value: number, i: number): number =>
              i % 3 === 2 ? -value : value,
            ),
          });
    }
    const value: IAutoMovieMark[] = AutoMovieEngineConstruction.markConstructionCurves(curves, person);
    return errors.length === 0
      ? { success: true, value, warnings }
      : { success: false, value, errors, warnings };
  }
}

/*
 * Samples round a section ring; a multiple of four, so the guides' quarter
 * phases are ring samples.
 */
const PHASES: number = 48;

/*
 * Largest gap in millimetres between two stations a guide and the axis pass
 * through.
 */
const STEP: number = 4;
