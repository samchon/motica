import type { IAutoMovieFurnishingOverride } from "@automovie/interface";

/** An authored override bound to its furnishing role. */
export interface IFurnishRoomOverrideEntry {
  role: string;
  override: IAutoMovieFurnishingOverride;
}
