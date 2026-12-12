import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypePayStation } from "../../architecture/AutoMovieArchetypePayStation";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { PAY_STATION_HEAD as HEAD } from "./PAY_STATION_HEAD";
import type { IServiceCabinetCabinet } from "./IServiceCabinetCabinet";
import { beginServiceCabinet } from "./beginServiceCabinet";
import { facesServiceCabinet } from "./facesServiceCabinet";

/**
 * A parking pay station with a raised control head, a front contact and a side
 * contact.
 */
export function createPayStationArchetype(
  params: AutoMovieArchetypePayStation.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePayStation.Affordance,
  AutoMovieArchetypePayStation.Dimension
> {
  const admitted = beginServiceCabinet<AutoMovieArchetypePayStation.Affordance>("payStation", "pay station", "#2b5797", params, seed);
  if (!admitted.success) return admitted;
  const cabinet = admitted.value;
  const {
    builder,
    width,
    height,
    depth,
  }: IServiceCabinetCabinet<AutoMovieArchetypePayStation.Affordance> =
    cabinet;
  builder.box(
    "spacer",
    AutoMovieEngineVector3.create(width, HEAD.spacer, depth),
    AutoMovieEngineVector3.create(0, height + HEAD.spacer / 2, 0),
    { color: "#2b5797" },
  );
  builder.box(
    "head",
    AutoMovieEngineVector3.create(HEAD.width, HEAD.height, HEAD.depth),
    AutoMovieEngineVector3.create(0, height + HEAD.spacer + HEAD.height / 2, 0),
    { color: "#2b5797" },
  );
  facesServiceCabinet(cabinet);
  return { success: true, value: cabinet.builder.build(cabinet.mass) };
}
