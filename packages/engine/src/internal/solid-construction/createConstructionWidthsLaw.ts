import type {
  IAutoMovieResult,
  IAutoMovieConstructionWidth,
  IAutoMovieConstructionWidths,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { CONSTRUCTION_VIEWS_SCALE } from "./CONSTRUCTION_VIEWS_SCALE";
import type { CreateConstructionWidthsWidthLaw } from "./CreateConstructionWidthsWidthLaw";
import type { ICreateConstructionWidthsLawContact } from "./ICreateConstructionWidthsLawContact";
import { createConstructionWidthsAcross } from "./createConstructionWidthsAcross";
import { createConstructionWidthsConcave } from "./createConstructionWidthsConcave";
import { createConstructionWidthsFailure } from "./createConstructionWidthsFailure";
import { createConstructionWidthsPeriodic } from "./createConstructionWidthsPeriodic";
import { createConstructionWidthsToward } from "./createConstructionWidthsToward";
import { createConstructionWidthsTurn } from "./createConstructionWidthsTurn";
import { readSolidFoldContactChords } from "./readSolidFoldContactChords";

/*
 * One side's law in millimetres; `square` says whether that side's rail
 * offsets square to the curve, where the curvature law also bounds the chord
 * by the curve's own bend toward the rail (`bend`).
 */
export function createConstructionWidthsLaw(
  width: Exclude<IAutoMovieConstructionWidth, { type: "station" }>,
  side: "part" | "host",
  square: boolean,
  curve: IAutoMovieConstructionWidths.ITraced | null,
): IAutoMovieResult<CreateConstructionWidthsWidthLaw, IAutoMovieGeometryError, null> {
  switch (width.type) {
    case "chord":
      if (width.value <= 0)
        return createConstructionWidthsFailure(`the ${side} chord ${width.value} m is not positive`);
      return {
        success: true,
        value: (): number => width.value * CONSTRUCTION_VIEWS_SCALE,
      };
    case "chords": {
      if (
        width.values.length < 4 ||
        !width.values.every((v: number): boolean => v > 0)
      )
        return createConstructionWidthsFailure(
          `the ${side} chord table needs at least four positive values`,
        );
      const table: CreateConstructionWidthsWidthLaw = createConstructionWidthsPeriodic(
        width.values.map((v: number): number => v * CONSTRUCTION_VIEWS_SCALE),
        0,
      );
      if (width.clock !== "phase") return { success: true, value: table };
      if (curve === null)
        return createConstructionWidthsFailure("the chord table has no traced curve");
      return {
        success: true,
        value: createConstructionWidthsPeriodic(
          curve.curve.points.map(
            (p: IAutoMovieSolidIntersection.IPoint): number => table(p.phi),
          ),
          curve.curve.points[0]!.t,
        ),
      };
    }
    case "fold": {
      if (width.radius <= 0 || width.cap <= 0)
        return createConstructionWidthsFailure(
          `the ${side} fold radius ${width.radius} m and cap ${width.cap} m must be positive`,
        );
      if (width.reach !== undefined && width.reach <= 0)
        return createConstructionWidthsFailure(
          `the ${side} fold reach ${width.reach} m must be positive`,
        );
      if (
        width.radii !== undefined &&
        (width.radii.length < 3 ||
          !width.radii.every((x: number): boolean => x > 0))
      )
        return createConstructionWidthsFailure(
          `the ${side} fold radii need at least three positive values`,
        );
      if (curve === null)
        return createConstructionWidthsFailure("the fold width has no traced curve");
      const reach: number | undefined = width.reach;

      // The rolling radius at a parameter: the one radius, or the periodic cubic through the table's values.
      const radius: (t: number) => number =
        width.radii === undefined
          ? (): number => width.radius
          : createConstructionWidthsPeriodic(width.radii, 0);
      const values: number[] = [];
      for (const p of curve.curve.points) {
        const R: number = radius(p.t);
        if (R <= 0)
          return createConstructionWidthsFailure(
            `the ${side} fold radius read between its table's values is not positive at parameter ${p.t}`,
          );
        const turn = createConstructionWidthsTurn(curve, p);
        if (!turn.success) return turn;
        const beta: number = turn.value;
        const ball: number = R * Math.tan(beta / 2);

        // Without a reach, the ball's tangent length alone, cut at the cap.
        if (reach === undefined) {
          values.push(Math.min(width.cap, ball) * CONSTRUCTION_VIEWS_SCALE);
          continue;
        }

        // A cleft: the ball touches the walls past the cap, so it does not fit between them within the reach the author allows.
        if (ball > width.cap)
          return createConstructionWidthsFailure(
            `cleft: the walls turn ${beta} rad at parameter ${p.t}, so a ball of radius ${R * CONSTRUCTION_VIEWS_SCALE} mm touches them ${ball * CONSTRUCTION_VIEWS_SCALE} mm from their line, past the cap ${width.cap * CONSTRUCTION_VIEWS_SCALE} mm; they face each other as two sheets in contact, not as a fold`,
          );

        // A ball that governs the chord must fit both surfaces: its radius under the radius each turns toward the fold (`concave`).
        if (ball >= reach) {
          const concave = createConstructionWidthsConcave(curve, p, side);
          if (!concave.success) return concave;
          const bend: number = concave.value;
          if (R * CONSTRUCTION_VIEWS_SCALE * bend >= 1)
            return createConstructionWidthsFailure(
              `fold radius: the ${side}'s surface turns toward the fold on a radius of ${1 / bend} mm at parameter ${p.t}, under the fold radius ${R * CONSTRUCTION_VIEWS_SCALE} mm, so a ball of that radius cannot touch it there`,
            );
        }

        // The ball's contact on this side's wall as its circle of curvature across the curve; the wedge's tangent length where the
        // walls make no fold to solve. The two in quadrature with the reach: the fold's term runs out as the surfaces come tangent.
        const sampled = readSolidFoldContactChords(
          curve.part,
          curve.host.faces[p.face]!,
          curve.diff,
          p,
          R * CONSTRUCTION_VIEWS_SCALE,
        );
        if (!sampled.success) return sampled;
        const contact: ICreateConstructionWidthsLawContact | null = sampled.value;
        const chord: number = contact === null
          ? ball
          : contact[side] / CONSTRUCTION_VIEWS_SCALE;
        values.push(
          Math.min(width.cap, Math.hypot(reach, chord)) * CONSTRUCTION_VIEWS_SCALE,
        );
      }
      return {
        success: true,
        value: createConstructionWidthsPeriodic(
          values,
          curve.curve.points[0]!.t,
        ),
      };
    }
    case "curvature": {
      if (width.share <= 0 || width.share >= 1 || width.cap <= 0)
        return createConstructionWidthsFailure(
          `the ${side} curvature share ${width.share} must lie inside (0, 1) and its cap ${width.cap} m be positive`,
        );
      if (width.end !== null && (width.end <= 0 || width.end >= 1))
        return createConstructionWidthsFailure(
          `the ${side} curvature end share ${width.end} must lie inside (0, 1)`,
        );
      if (
        width.caps !== undefined &&
        (width.caps.length < 4 ||
          !width.caps.every((x: number): boolean => x > 0))
      )
        return createConstructionWidthsFailure(
          `the ${side} curvature caps need at least four positive values`,
        );
      if (curve === null)
        return createConstructionWidthsFailure("the curvature width has no traced curve");

      // The cap at a parameter: the one cap, or the periodic cubic through the table's values.
      const capAt: CreateConstructionWidthsWidthLaw =
        width.caps === undefined
          ? (): number => width.cap
          : createConstructionWidthsPeriodic(width.caps, 0);
      const values: number[] = [];
      for (const p of curve.curve.points) {
          const sampled =
            side === "part"
              ? curve.part.jet(p.s, p.phi)
              : curve.host.faces[p.face]!.jet(p.y, p.theta);
          if (!sampled.success) return sampled;
          const k: number = createConstructionWidthsAcross(sampled.value, p.tangent);
          // The end bound: a share of the station distance to the rail surface's nearer end, so a rail near a pole stays on the surface.
          const surface: IAutoMovieSolidSurface =
            side === "part" ? curve.part : curve.host.faces[p.face]!;
          const station: number = side === "part" ? p.s : p.y;
          const reach: number =
            surface.domain === undefined || width.end === null
              ? Infinity
              : width.end *
                Math.min(
                  station - surface.domain[0],
                  surface.domain[1] - station,
                );
          const cap: number = Math.min(
            capAt(width.clock === "phase" ? p.phi : p.t) *
              CONSTRUCTION_VIEWS_SCALE,
            Math.max(0, reach),
          );

          // The tighter of the two radii the rail must stay inside: the surface's turn across the curve and, for a square
          // offset, the curve's own turn toward the rail. Where the curve's is not the tighter, `bend` is `k` itself.
          const inward = square ? createConstructionWidthsToward(curve, p, side) : undefined;
          if (inward !== undefined && !inward.success) return inward;
          const bend: number = inward === undefined ? k : Math.max(k, inward.value);
          values.push(bend > 0 ? Math.min(cap, width.share / bend) : cap);
      }
      return {
        success: true,
        value: createConstructionWidthsPeriodic(
          values,
          curve.curve.points[0]!.t,
        ),
      };
    }
  }
}
