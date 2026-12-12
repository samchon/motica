import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieConstructionSkinCut,
  IAutoMovieConstructionSplit,
  IAutoMovieConstructionSplitCompose,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineLoftChain } from "../../geometry/AutoMovieEngineLoftChain";
import { CONSTRUCTION_VIEWS_SCALE } from "../solid-construction/CONSTRUCTION_VIEWS_SCALE";
import type { IConstructionSplitRealizeFace } from "./IConstructionSplitRealizeFace";
import type { IConstructionSplitRealizeRail } from "./IConstructionSplitRealizeRail";
import { cutConstructionSplitCompose } from "./cutConstructionSplitCompose";

/*
 * A child's rail from its declaration: its own cut, else the composed end's,
 * else its one station; or the refusal.
 */
export function constructionSplitRealizeRailOf(
  child: IAutoMovieConstructionSplit.IChild,
  face: IConstructionSplitRealizeFace,
  derived: IAutoMovieConstructionSkinCut.ICut | undefined,
  hostBasis: IAutoMovieConstructionSplitCompose.IBasis | null,
  count: number,
): IAutoMovieResult<IConstructionSplitRealizeRail, IAutoMovieGeometryError, null> {
  const [first, last]: IConstructionSplitRealizeFace["domain"] = face.domain;
  if (child.cut === undefined && derived === undefined) {
    const station: number =
      AutoMovieEngineLoftChain.station(face.chain, child.partEnd) +
      face.into * child.rail * CONSTRUCTION_VIEWS_SCALE;
    if (station <= first || station >= last)
      return refuseGeometry("construction", `the child face ${child.partFace}'s rail at station ${station} mm lies outside its domain [${first}, ${last}] mm`, {
        path: "$input.child.rail",
        value: child.rail,
        expected: `A rail whose station lies strictly inside (${first}, ${last}) mm.`,
        fix: "Choose a rail distance inside the child face.",
      });
    return {
      success: true,
      value: {
        station,
        at: (): ReturnType<IConstructionSplitRealizeRail["at"]> => ({ success: true, value: station }),
      },
    };
  }
  let made: IAutoMovieConstructionSkinCut.ICut | undefined = derived;
  let warnings: readonly IAutoMovieGeometryError[] | undefined;
  if (child.cut !== undefined) {
    if (hostBasis === null || face.read === null)
      return refuseGeometry("construction", `the child face ${child.partFace}'s cut has no frame to stand in`, {
        path: "$input.child.cut.frame",
        value: child.cut.frame,
        expected: "The admitted host and child frames.",
        fix: "Supply the end frames for the declared cut.",
      });
    const own: ReturnType<typeof cutConstructionSplitCompose> = cutConstructionSplitCompose(
      child.cut,
      hostBasis,
      face.read,
      count,
    );
    if (!own.success) return own;
    warnings = own.warnings;
    made = own.value;
  }
  const rail: IAutoMovieConstructionSkinCut.ICut = made!;
  if (rail.reach.minimum <= first || rail.reach.maximum >= last)
    return {
      ...refuseGeometry("construction", `the child face ${child.partFace}'s rail at stations ${rail.reach.minimum} to ${rail.reach.maximum} mm leaves its domain [${first}, ${last}] mm`, {
        path: "$input.cut.reach",
        value: rail.reach,
        expected: `A cut strictly inside (${first}, ${last}) mm.`,
        fix: "Move the cut away from the ends of the child face.",
      }),
      ...(warnings === undefined ? {} : { warnings }),
    };
  return {
    success: true,
    ...(warnings === undefined ? {} : { warnings }),
    value: {
      station: (rail.reach.minimum + rail.reach.maximum) / 2,
      at(psi: number): ReturnType<IConstructionSplitRealizeRail["at"]> {
        const root: ReturnType<typeof rail.at> = rail.at(psi);
        return root.success ? { ...root, value: root.value.station } : root;
      },
      cut: rail,
    },
  };
}
