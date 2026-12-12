import {
  AutoMovieEngineNaturalSpline,
  AutoMovieEngineViewAxis,
  AutoMovieEngineViewAxisJet,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieHumanConicLoft,
  IAutoMovieHumanConicRecentre,
  IAutoMovieLoftSectionFrame,
  IAutoMovieNaturalCubicSpline,
  IAutoMovieGeometryError,
  IAutoMovieViewAxis,
  IAutoMovieViewAxisJet,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanConicRecentreAxis } from "../conic-recentre/humanConicRecentreAxis";
import { humanConicLoftEased } from "./humanConicLoftEased";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * The part's path as the engine reads it, its chart turned by the part's
 * roll and its origin on the part's origin line.
 *
 * The origin line is applied last, in the rolled chart the section values are
 * written in. Absent, or with every shift zero, the result is the path's
 * own axis object, so a family without a line reads exactly as before the
 * line existed.
 */
export function humanConicLoftAxis(
  family: Pick<
    IAutoMovieHumanConicLoft.IFamily,
    "centres" | "halves" | "up" | "roll" | "native"
  > &
    Partial<Pick<IAutoMovieHumanConicLoft.IFamily, "origin" | "knots">>,
): IAutoMovieViewAxis.IAxis {
  if (family.native !== undefined) return family.native.axis;
  const base: IAutoMovieViewAxis.IAxis = carried(family);
  const line: IAutoMovieHumanConicRecentre.ILine | undefined = family.origin;
  if (
    line === undefined ||
    (line.u.every((x: number): boolean => x === 0) &&
      line.v.every((x: number): boolean => x === 0))
  )
    return base;
  if (family.knots === undefined)
    throw new Error("path: an origin line needs the family's knots");
  return humanConicRecentreAxis(base, family.knots, line);
}

/**
 * The path through the centres with its chart turned by the roll: the line
 * the origin line is measured from.
 */
function carried(
  family: Pick<
    IAutoMovieHumanConicLoft.IFamily,
    "centres" | "halves" | "up" | "roll"
  >,
): IAutoMovieViewAxis.IAxis {
  const madeResult: IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> =
    AutoMovieEngineViewAxis.jointed(family.centres, family.halves, family.up);
  if (!madeResult.success) throw new Error("path: " + humanResultReason(madeResult));
  const made: IAutoMovieViewAxis.IAxis = madeResult.value;
  if (family.roll === undefined) return made;
  const base: IAutoMovieViewAxis.IAxis = made;
  const read: (station: number) => [number, number, number] =
    family.roll.eases !== undefined
      ? humanConicLoftEased(family.roll)
      : (
          (spline: IAutoMovieNaturalCubicSpline) =>
          (station: number): [number, number, number] =>
            AutoMovieEngineNaturalSpline.read(spline, station)
        )(
          AutoMovieEngineNaturalSpline.create(
            family.roll.knots,
            family.roll.values,
          ),
        );
  // With c = cos(a) and s = sin(a): u' = c u + s v and v' = c v - s u, so with the angle's derivatives a' and a'' along the station,
  // u'_1 = c u_1 + s v_1 + a' v', v'_1 = c v_1 - s u_1 - a' u', and
  // u'_2 = c u_2 + s v_2 + 2 a' (c v_1 - s u_1) + a'' v' - a'^2 u', v'_2 = c v_2 - s u_2 - 2 a' (c u_1 + s v_1) - a'' u' - a'^2 v'.
  function turn(
    u: readonly number[],
    v: readonly number[],
    c: number,
    s: number,
  ): [AutoMovieVector3Tuple, AutoMovieVector3Tuple] {
    return [
      [0, 1, 2].map(
        (k: number): number => c * u[k]! + s * v[k]!,
      ) as AutoMovieVector3Tuple,
      [0, 1, 2].map(
        (k: number): number => c * v[k]! - s * u[k]!,
      ) as AutoMovieVector3Tuple,
    ];
  }
  return {
    at: (station: number): IAutoMovieLoftSectionFrame => {
      const frame: IAutoMovieLoftSectionFrame = base.at(station);
      const angle: number = read(station)[0];
      const [u, v]: [AutoMovieVector3Tuple, AutoMovieVector3Tuple] = turn(
        frame.u,
        frame.v,
        Math.cos(angle),
        Math.sin(angle),
      );
      return { origin: frame.origin, u, v };
    },
    ...(base.jet === undefined
      ? {}
      : {
          jet: (
            station: number,
            parameter?: IAutoMovieConstructionOutlineParameter,
          ): IAutoMovieViewAxisJet.IJet | null => {
            const jet: IAutoMovieViewAxisJet.IJet | null = base.jet!(station);
            if (jet === null) return null;
            const [a, a1, a2]: [number, number, number] = read(station);
            const [c, s]: [number, number] = [Math.cos(a), Math.sin(a)];
            const [u, v]: [AutoMovieVector3Tuple, AutoMovieVector3Tuple] =
              turn(jet.value.u, jet.value.v, c, s);
            const [u1, v1]: [AutoMovieVector3Tuple, AutoMovieVector3Tuple] =
              turn(jet.first.u, jet.first.v, c, s);
            const [u2, v2]: [AutoMovieVector3Tuple, AutoMovieVector3Tuple] =
              turn(jet.second.u, jet.second.v, c, s);
            const rolled: IAutoMovieViewAxisJet.IJet = {
              value: { origin: jet.value.origin, u, v },
              first: {
                origin: jet.first.origin,
                u: [0, 1, 2].map(
                  (k: number): number => u1[k]! + a1 * v[k]!,
                ) as AutoMovieVector3Tuple,
                v: [0, 1, 2].map(
                  (k: number): number => v1[k]! - a1 * u[k]!,
                ) as AutoMovieVector3Tuple,
              },
              second: {
                origin: jet.second.origin,
                u: [0, 1, 2].map(
                  (k: number): number =>
                    u2[k]! + 2 * a1 * v1[k]! + a2 * v[k]! - a1 * a1 * u[k]!,
                ) as AutoMovieVector3Tuple,
                v: [0, 1, 2].map(
                  (k: number): number =>
                    v2[k]! - 2 * a1 * u1[k]! - a2 * u[k]! - a1 * a1 * v[k]!,
                ) as AutoMovieVector3Tuple,
              },
            };
            return AutoMovieEngineViewAxisJet.parameter(
              rolled,
              parameter,
              station,
            );
          },
        }),
  };
}
