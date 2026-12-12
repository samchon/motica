import type { IAutoMovieArchetypeError, IAutoMoviePropBox, IAutoMovieResult } from "@automovie/interface";

import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { IFurnishingRectPlacement } from "./IFurnishingRectPlacement";
import type { IFurnishingRectRect } from "./IFurnishingRectRect";
import type { IResolveFurnishingPiecesPiece } from "./IResolveFurnishingPiecesPiece";
import { overlapsFurnishingRect } from "./overlapsFurnishingRect";
import { projectFurnishingRect } from "./projectFurnishingRect";
import { shiftFurnishingRect } from "./shiftFurnishingRect";
import { withinFurnishingRect } from "./withinFurnishingRect";

/**
 * Check and block each clearance rectangle of a placed piece.
 *
 * A rectangle reaches `depth` out from the chosen face of the piece's local box
 * and runs `width` along it, centred, before the piece's turn and translation
 * project it into the room.
 *
 * @param id The occurrence id an error names.
 * @param role The piece's role; its clearances are labelled under it.
 * @param piece The piece and its clearances.
 * @param placement The piece's accepted placement.
 * @param aisle The default clearance width floor, metres.
 * @param room The useful room.
 * @param blocked The rectangles already blocked, extended with each clearance.
 * @param clearances The labels that are clearances, extended likewise.
 * @returns The reservations' admission or the first invalid clearance.
 */
export function reserveFurnishingClearances(
  id: string,
  role: string,
  piece: IResolveFurnishingPiecesPiece,
  placement: IFurnishingRectPlacement,
  aisle: number,
  room: IFurnishingRectRect,
  blocked: Map<string, IFurnishingRectRect>,
  clearances: Set<string>,
): IAutoMovieResult<null, IAutoMovieArchetypeError> {
  const { min, max }: IAutoMoviePropBox = piece.bounds;
  const names: Set<string> = new Set();
  const reserved: Map<string, IFurnishingRectRect> = new Map();
  for (const clear of piece.clear ?? []) {
    const side: "front" | "left" | "right" = clear.side ?? "front";
    const name: string = clear.name ?? side;
    const label: string = `${role}/clear/${name}`;
    const axis: string = `${role}.clear.${name}`;
    if (names.has(name))
      return refuseArchetypeOperation({
        kind: "parameter",
        archetype: id,
        axis,
        value: name,
        reason: `${id} ${role} names clearance "${name}" twice`,
        fix: "Give each clearance on the piece a distinct name.",
      });
    names.add(name);
    const front: boolean = side === "front";
    const face: number = front ? max.x - min.x : max.z - min.z;
    const span: number = clear.width ?? Math.max(face, aisle);
    if (clear.depth <= 0 || span <= 0)
      return refuseArchetypeOperation({
        kind: "parameter",
        archetype: id,
        axis,
        value: { depth: clear.depth, width: span },
        reason: `${id} ${role} ${name} clearance needs a positive depth and width`,
        fix: "Give the clearance positive dimensions.",
      });
    const centre: number = front ? (min.x + max.x) / 2 : (min.z + max.z) / 2;
    const local: IFurnishingRectRect = front
      ? {
          minX: centre - span / 2,
          maxX: centre + span / 2,
          minZ: max.z,
          maxZ: max.z + clear.depth,
        }
      : {
          minX: side === "left" ? min.x - clear.depth : max.x,
          maxX: side === "left" ? min.x : max.x + clear.depth,
          minZ: centre - span / 2,
          maxZ: centre + span / 2,
        };
    const rect: IFurnishingRectRect = shiftFurnishingRect(
      projectFurnishingRect(local, placement.rotation),
      placement.x,
      placement.z,
    );
    if (!withinFurnishingRect(rect, room))
      return refuseArchetypeOperation({
        kind: "site",
        archetype: id,
        axis,
        value: rect,
        reason: `${id} ${role} ${name} clearance is outside the usable room`,
        fix: "Move the piece or enlarge the room to fit the clearance.",
      });

    // Clearances may share floor with one another; only boxes and keep-outs
    // must stay out.
    for (const [other, box] of blocked)
      if (
        other !== role &&
        !clearances.has(other) &&
        overlapsFurnishingRect(rect, box)
      )
        return refuseArchetypeOperation({
          kind: "site",
          archetype: id,
          axis,
          value: other,
          reason: `${id} ${other} blocks ${role} ${name} clearance`,
          fix: "Move the piece or the obstruction to clear the required floor.",
        });
    reserved.set(label, rect);
  }
  for (const [label, rect] of reserved) {
    blocked.set(label, rect);
    clearances.add(label);
  }
  return { success: true, value: null };
}
