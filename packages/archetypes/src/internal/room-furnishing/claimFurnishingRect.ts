import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { FURNISHING_RECT_EPSILON } from "./FURNISHING_RECT_EPSILON";
import type { IFurnishingRectOrigin } from "./IFurnishingRectOrigin";
import type { IFurnishingRectPlacement } from "./IFurnishingRectPlacement";
import type { IFurnishingRectRect } from "./IFurnishingRectRect";
import { furnishingRectRange } from "./furnishingRectRange";
import { nearestClearFurnishingRect } from "./nearestClearFurnishingRect";
import { obstructionFurnishingRect } from "./obstructionFurnishingRect";
import { planFurnishingRect } from "./planFurnishingRect";
import { projectFurnishingRect } from "./projectFurnishingRect";
import { withinFurnishingRect } from "./withinFurnishingRect";

/**
 * Accept a placement only when its box fits the room and enters no blocked
 * rectangle, then block its box under its label.
 *
 * Both refusals are `site` refusals of the occurrence at `axis`, the override
 * or generated role, valued at the requested origin `{ x, z }`. A box leaving
 * the room gives, at `<axis>.x` or `<axis>.z` for the first coordinate out of
 * range, that coordinate's range keeping the box inside the room, and its fix
 * gives both ranges. A box entering a blocked rectangle names that rectangle,
 * and its fix gives the nearest clear origin at the same heading, or says
 * that the room has none.
 *
 * @param id Occurrence id the refusal names as its archetype.
 * @param label The blocked-rectangle label the accepted box takes.
 * @param axis The override or generated role the refusal names.
 * @param placed The placement to accept.
 * @param room The useful room.
 * @param blocked Rectangles already blocked, extended on acceptance.
 * @returns The placement admission or a finding naming the blocked rectangle.
 */
export function claimFurnishingRect(
  id: string,
  label: string,
  axis: string,
  placed: IFurnishingRectPlacement,
  room: IFurnishingRectRect,
  blocked: Map<string, IFurnishingRectRect>,
): IAutoMovieResult<null, IAutoMovieArchetypeError> {
  const local: IFurnishingRectRect = projectFurnishingRect(
    planFurnishingRect(placed.bounds),
    placed.rotation,
  );
  const value: IFurnishingRectOrigin = { x: placed.x, z: placed.z };
  if (!withinFurnishingRect(placed.rect, room)) {
    const xMinimum: number = room.minX - local.minX;
    const xMaximum: number = room.maxX - local.maxX;
    const zMinimum: number = room.minZ - local.minZ;
    const zMaximum: number = room.maxZ - local.maxZ;
    const offX: boolean =
      placed.rect.minX < room.minX - FURNISHING_RECT_EPSILON ||
      placed.rect.maxX > room.maxX + FURNISHING_RECT_EPSILON;
    const fits: boolean = xMaximum >= xMinimum && zMaximum >= zMinimum;
    return refuseArchetypeOperation({
      kind: "site",
      archetype: id,
      axis: `${axis}.${offX ? "x" : "z"}`,
      value,
      feasible: fits
        ? offX
          ? furnishingRectRange(xMinimum, xMaximum)
          : furnishingRectRange(zMinimum, zMaximum)
        : null,
      reason: "the box is outside the usable room",
      fix: fits
        ? `place its origin with x from ${xMinimum} to ${xMaximum} and z from ${zMinimum} to ${zMaximum} at this heading`
        : "turn it or enlarge the room, because its box is wider than the room at this heading",
    });
  }
  const conflict: string | undefined = obstructionFurnishingRect(
    placed.rect,
    blocked,
  );
  if (conflict !== undefined) {
    const nearest: IFurnishingRectOrigin | null = nearestClearFurnishingRect(
      local,
      room,
      blocked,
      value,
    );
    return refuseArchetypeOperation({
      kind: "site",
      archetype: id,
      axis,
      value,
      reason: `the box overlaps ${conflict}`,
      fix:
        nearest === null
          ? "turn it, free a blocked area or enlarge the room, because no clear origin exists in the room at this heading"
          : `move its origin to x ${nearest.x}, z ${nearest.z}, the nearest clear origin at this heading`,
    });
  }
  blocked.set(label, placed.rect);
  return { success: true, value: null };
}
