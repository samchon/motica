import type { IAutoMovieFurnishingLayout, IAutoMovieFurnishingOverride } from "@automovie/interface";

import type { IFurnishRoomOverrideEntry } from "./IFurnishRoomOverrideEntry";
import { FURNISH_ROOM_DEFAULT_AISLE } from "./FURNISH_ROOM_DEFAULT_AISLE";
import type { IFurnishRoomGrid } from "./IFurnishRoomGrid";
import type { IFurnishingRectRect } from "./IFurnishingRectRect";
import type { IPreparedFurnishRoomLayout } from "./IPreparedFurnishRoomLayout";
import { withinFurnishingRect } from "./withinFurnishingRect";

/** Prepare the room-frame geometry shared by every placement of a kit. */
export function prepareFurnishRoomLayout(
  layout: IAutoMovieFurnishingLayout,
  grid?: Pick<IFurnishRoomGrid, "count" | "capacity">,
): IPreparedFurnishRoomLayout {
  const { width, depth }: IAutoMovieFurnishingLayout["room"] = layout.room;
  const aisle: number = layout.aisle ?? FURNISH_ROOM_DEFAULT_AISLE;
  const room: IFurnishingRectRect = {
    minX: -width / 2,
    maxX: width / 2,
    minZ: -depth / 2,
    maxZ: depth / 2,
  };
  const keepClear: Map<string, IFurnishingRectRect> = new Map();
  const refusals: IPreparedFurnishRoomLayout["refusals"][number][] = [];
  if (width <= 0 || depth <= 0 || aisle <= 0)
    refusals.push({
      kind: "parameter",
      axis: "room",
      value: { width, depth, aisle },
      reason: "room and aisle need positive dimensions",
      fix: "Give the room and its aisle positive dimensions.",
    });
  if (grid !== undefined && grid.count < 1)
    refusals.push({
      kind: "parameter",
      axis: grid.capacity,
      value: grid.count,
      feasible: { kind: "range", minimum: 1, maximum: null, unit: "" },
      reason: "the count needs a positive integer",
      fix: `set ${grid.capacity} to 1 or more`,
    });
  for (const [id, area] of Object.entries(layout.keepClear ?? {})) {
    const { x, z }: typeof area = area;
    const box: IFurnishingRectRect = {
      minX: x,
      maxX: x + area.width,
      minZ: z,
      maxZ: z + area.depth,
    };
    if (box.maxX <= x || box.maxZ <= z ||
      (width > 0 && depth > 0 && !withinFurnishingRect(box, room))) {
      refusals.push({
        kind: "parameter",
        axis: `keepClear.${id}`,
        value: area,
        reason: "the area needs a positive rectangle within the room",
        fix: width <= 0 || depth <= 0
          ? "give it a positive width and depth"
          : `give it a positive width and depth with x from ${room.minX} to ${room.maxX} and z from ${room.minZ} to ${room.maxZ}, the useful room's bounds`,
      });
      continue;
    }
    keepClear.set(`keepClear.${id}`, box);
  }
  const overrideEntries: [string, IAutoMovieFurnishingOverride][] = refusals.length === 0
    ? Object.entries(layout.overrides ?? {})
    : [];
  return {
    width,
    depth,
    aisle,
    refusals,
    room,
    keepClear,
    overrides: layout.overrides === undefined ? undefined : Object.fromEntries(overrideEntries),
    overrideEntries: overrideEntries.map(
      ([role, override]: [string, IAutoMovieFurnishingOverride]): IFurnishRoomOverrideEntry => ({ role, override }),
    ),
  };
}
