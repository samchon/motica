import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftRelief,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../../geometry/AutoMovieEngineSolidVector";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { field } from "./field";

/** Read the direction field and its partials. */
export function bearing(
  relief: IAutoMovieLoftRelief,
  s: number,
  t: number,
): IAutoMovieResult<IAutoMovieLoftRelief.IBearingJet, IAutoMovieGeometryError, null> {
  const declared: IAutoMovieLoftRelief.IBearing | undefined = relief.bearing;
  const b: AutoMovieVector3Tuple | undefined = relief.turn;
  const size: number = relief.rows * relief.columns;
  if (declared === undefined || b === undefined)
    return refuseGeometry(
      "surface",
      `relief ${relief.name}: a direction field needs its turn direction`,
      { path: "$input.relief.turn", value: b },
    );
  if (
    declared.turn.length !== size ||
    (declared.tilt !== undefined && declared.tilt.length !== size)
  )
    return refuseGeometry(
      "surface",
      `relief ${relief.name}: a direction field's nets hold ${size} values each`,
      { path: "$input.relief.bearing", value: declared },
    );
  const a: AutoMovieVector3Tuple = relief.axis;
  const c: AutoMovieVector3Tuple = [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  // Read inside the window as the heights are; outside it the height is zero and the direction unread.
  const phi: number[] = field(relief, declared.turn, s, t);
  const psi: number[] =
    declared.tilt === undefined
      ? [0, 0, 0, 0, 0, 0]
      : field(relief, declared.tilt, s, t);
  const [cf, sf, cp, sp] = [
    Math.cos(phi[0]!),
    Math.sin(phi[0]!),
    Math.cos(psi[0]!),
    Math.sin(psi[0]!),
  ];
  const g: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.combine([
    [cf, a],
    [sf, b],
  ]);
  const h: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.combine([
    [-sf, a],
    [cf, b],
  ]);
  // Partials in order: station 1, phase 2; second partials ss 3, st 4, tt 5.
  const first = (x: number): AutoMovieVector3Tuple =>
    AutoMovieEngineSolidVector.combine([
      [-sp * psi[x]!, g],
      [cp * phi[x]!, h],
      [cp * psi[x]!, c],
    ]);
  const second = (x: number, y: number, xy: number): AutoMovieVector3Tuple =>
    AutoMovieEngineSolidVector.combine([
      [-cp * (psi[x]! * psi[y]! + phi[x]! * phi[y]!) - sp * psi[xy]!, g],
      [cp * phi[xy]! - sp * (psi[x]! * phi[y]! + psi[y]! * phi[x]!), h],
      [cp * psi[xy]! - sp * psi[x]! * psi[y]!, c],
    ]);
  return {
    success: true,
    value: {
      direction: AutoMovieEngineSolidVector.combine([
        [cp, g],
        [sp, c],
      ]),
      station: first(1),
      phase: first(2),
      stationSecond: second(1, 1, 3),
      stationPhase: second(1, 2, 4),
      phaseSecond: second(2, 2, 5),
    },
  };
}
