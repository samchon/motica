import type { IAutoMovieFurnishingLayout } from "@automovie/interface";

import type { IArchetypeErrorInput } from "../seeded-parameters/IArchetypeErrorInput";
import type { IFurnishRoomOverrideEntry } from "./IFurnishRoomOverrideEntry";
import type { IFurnishingRectRect } from "./IFurnishingRectRect";

/** Room geometry shared across placements of the same furnishing module. */
export interface IPreparedFurnishRoomLayout {
  width: number;
  depth: number;
  aisle: number;
  /** Independent findings to address once the occurrence id is known. */
  refusals: readonly Omit<IArchetypeErrorInput, "archetype">[];
  room: IFurnishingRectRect;
  keepClear: ReadonlyMap<string, IFurnishingRectRect>;
  overrides: IAutoMovieFurnishingLayout["overrides"];
  overrideEntries: readonly IFurnishRoomOverrideEntry[];
}
