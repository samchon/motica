import type { AutoMovieArchetypeAtm } from "../../architecture/AutoMovieArchetypeAtm";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { atmFascia } from "./atmFascia";
import { beginServiceCabinet } from "./beginServiceCabinet";
import { facesServiceCabinet } from "./facesServiceCabinet";

/**
 * A cash machine with a shelf, keypad button, card, cash and receipt sockets
 * and an exposed touchscreen.
 */
export function createAtmArchetype(
  params: AutoMovieArchetypeAtm.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeAtm.Affordance,
  AutoMovieArchetypeAtm.Dimension
> {
  const admitted = beginServiceCabinet<AutoMovieArchetypeAtm.Affordance>("atm", "cash machine", "#b3202a", params, seed);
  if (!admitted.success) return admitted;
  const cabinet = admitted.value;
  atmFascia(cabinet.builder, cabinet.width, cabinet.depth);
  facesServiceCabinet(cabinet);
  return { success: true, value: cabinet.builder.build(cabinet.mass) };
}
