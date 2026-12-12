import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanConicLoft,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { AutoMovieHumanConicLoft } from "../../../generation/AutoMovieHumanConicLoft";
import { AutoMovieHumanConicSection } from "../../../generation/AutoMovieHumanConicSection";

/** Build a circular cylinder loft part along an arbitrary straight segment. */
export function makeCylinderPart(
  name: string,
  start: AutoMovieVector3Tuple,
  end: AutoMovieVector3Tuple,
  up: AutoMovieVector3Tuple,
  radiusMm: number,
  knots: readonly number[],
): IAutoMovieViewPart {
  const rho: number = Math.SQRT2 - 1;
  const values: number[][] = [
    knots.map((): number => radiusMm),
    knots.map((): number => 0),
    knots.map((): number => 0),
    knots.map((): number => radiusMm),
    knots.map((): number => -radiusMm),
    knots.map((): number => 0),
    knots.map((): number => 0),
    knots.map((): number => -radiusMm),
    knots.map((): number => rho),
    knots.map((): number => rho),
    knots.map((): number => rho),
    knots.map((): number => rho),
  ];
  const family: IAutoMovieHumanConicLoft.IFamily = {
    name,
    centres: [start, end],
    halves: [],
    up,
    layout: AutoMovieHumanConicSection.limb(0),
    knots: [...knots],
    values,
  };
  return AutoMovieHumanConicLoft.part(family, [...knots]);
}
