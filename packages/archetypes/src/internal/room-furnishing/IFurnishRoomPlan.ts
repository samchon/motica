import type { IFurnishingRectPlacement } from "./IFurnishingRectPlacement";
import type { IResolveFurnishingPiecesResult } from "./IResolveFurnishingPiecesResult";

/** All local placements of a room after capacity and clearances are admitted. */
export interface IFurnishRoomPlan {
  related: IResolveFurnishingPiecesResult;
  gridPlaced: Map<string, IFurnishingRectPlacement>;
}
