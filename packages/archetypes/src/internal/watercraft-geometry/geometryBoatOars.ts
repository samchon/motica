import type { AutoMovieArchetypeBoat } from "../../vehicles/AutoMovieArchetypeBoat";
import { BOAT_OARS_CLEAR } from "./BOAT_OARS_CLEAR";
import { BOAT_OARS_INBOARD } from "./BOAT_OARS_INBOARD";
import { BOAT_OARS_RATIO } from "./BOAT_OARS_RATIO";
import { BOAT_RECIPE_LOCK } from "./BOAT_RECIPE_LOCK";
import type { IBoatOarsGeometry } from "./IBoatOarsGeometry";
import { anglesBoatBlade } from "./anglesBoatBlade";

/**
 * An oar's measures and its lift's angles for a rowboat's dimensions.
 *
 * @param d The rowboat's drawn dimensions.
 * @returns The geometry.
 */
export function geometryBoatOars(
  d: Readonly<Partial<Record<AutoMovieArchetypeBoat.Dimension, number>>>,
): IBoatOarsGeometry {
  const span: number = d.beam!;
  const pivot: number = d.depth! - d.draft! + BOAT_RECIPE_LOCK;
  const inboard: number = span / 2 + BOAT_OARS_INBOARD;
  const outboard: number = inboard * BOAT_OARS_RATIO - inboard;
  const half: number = d.bladeWidth! / 2;
  const root: number = outboard - d.bladeLength!;
  const absolute = anglesBoatBlade(pivot, outboard, root, half, BOAT_OARS_CLEAR);
  const rest: number = -absolute.working;
  return {
    span,
    pivot,
    inboard,
    outboard,
    rest,
    touch: rest + absolute.touch,
    clear: rest + absolute.clear,
  };
}
