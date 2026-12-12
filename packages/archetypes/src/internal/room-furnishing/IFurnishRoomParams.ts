import type { IFurnishRoomGrid } from "./IFurnishRoomGrid";
import type { IPreparedFurnishRoomLayout } from "./IPreparedFurnishRoomLayout";
import type { IResolveFurnishingPiecesPiece } from "./IResolveFurnishingPiecesPiece";

/**
 * The room, its related pieces and any repeated group.
 */
export interface IFurnishRoomParams {
  /**
   * Room and override declarations.
   */
  layout: IPreparedFurnishRoomLayout;

  /**
   * Pieces placed by relation, by role, resolved in record order before the
   * grid.
   */
  pieces?: Readonly<Record<string, IResolveFurnishingPiecesPiece>>;

  /**
   * The repeated group, when the room has one.
   */
  grid?: IFurnishRoomGrid;
}
