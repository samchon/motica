import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieFurnishingWall,
  IAutoMovieArchetypeError,
  IAutoMovieResult,
  IAutoMovieFurnishingOverride,
  IAutoMovieFurnishingRelationFacing,
  IAutoMovieFurnishingRelationWall,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { IFurnishingRectPlacement } from "./IFurnishingRectPlacement";
import type { IFurnishingRun } from "./IFurnishingRun";
import type { IFurnishingWallFrame } from "./IFurnishingWallFrame";
import type { IResolveFurnishingPiecesPiece } from "./IResolveFurnishingPiecesPiece";
import type { IResolveFurnishingPiecesProps } from "./IResolveFurnishingPiecesProps";
import type { IResolveFurnishingPiecesResult } from "./IResolveFurnishingPiecesResult";
import { claimFurnishingRect } from "./claimFurnishingRect";
import { furnishingWallFrame } from "./furnishingWallFrame";
import { locateFurnishingRect } from "./locateFurnishingRect";
import { reserveFurnishingClearances } from "./reserveFurnishingClearances";

/**
 * Place a room's individually related pieces in record order and reserve the
 * floor each keeps clear.
 *
 * Each piece's measured rest box is turned and placed by its relation, then
 * claimed against the room and the blocked rectangles: `keepClear` areas,
 * overridden grid roles, earlier pieces and their clearances. Its own clearance
 * rectangles are then checked against the room and every blocked box and
 * keep-out, and blocked in turn, so later pieces and grid groups stay out.
 * Clearances may share floor with one another, as the work aisle in front of
 * neighbouring counters does. A clearance is labelled `<role>/clear/<name>`,
 * its name defaulting to its side. A layout override of a piece's role places
 * it at the override instead. A `wall` piece's origin is solved in the wall's
 * run coordinates `(u, v)`: its box starts at the offset, or `gap` past its
 * `after` piece's box, along the run, which is the piece's local +X, and its
 * back face rests on the wall at `v = 0`.
 *
 * @param props The occurrence id, room, aisle, overrides, pieces and the
 *   rectangles already blocked, which this call extends.
 * @returns Each piece's placement in record order and the wall of each piece a
 *   `wall` relation placed, or the relation, role or clearance that prevents
 *   placing the complete layout.
 */
export function resolveFurnishingPieces(
  props: IResolveFurnishingPiecesProps,
): IAutoMovieResult<IResolveFurnishingPiecesResult, IAutoMovieArchetypeError, null> {
  const { id, room, aisle, blocked }: IResolveFurnishingPiecesProps = props;
  const width: number = room.maxX - room.minX;
  const depth: number = room.maxZ - room.minZ;
  const roles: string[] = Object.keys(props.pieces);
  const placed: Map<string, IFurnishingRectPlacement> = new Map();
  const headings: Map<string, number> = new Map();
  const runs: Map<string, IFurnishingRun> = new Map();
  const walls: Map<string, AutoMovieFurnishingWall> = new Map();
  const clearances: Set<string> = new Set();

  // Name why a relation's reference to another role cannot be read yet.
  function earlier(
    role: string,
    field: string,
    name: string,
  ): IAutoMovieResult<IFurnishingRectPlacement, IAutoMovieArchetypeError, null> {
    const found: IFurnishingRectPlacement | undefined = placed.get(name);
    if (found !== undefined) return { success: true, value: found };
    return invalidRelation(
      role,
      field,
      name,
      roles.includes(name)
        ? `${id} ${role} place.${field} "${name}" is a later piece; a relation names only an earlier one`
        : `${id} ${role} place.${field} "${name}" names no piece of the room`,
      "Name a piece that is placed earlier in the room.",
    );
  }

  function invalidRelation(
    role: string,
    field: string,
    value: unknown,
    reason: string,
    fix: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: id,
      axis: `${role}.place.${field}`,
      value,
      reason,
      fix,
    });
  }

  for (const role of roles) {
    const piece: IResolveFurnishingPiecesPiece =props.pieces[role]!;
    const override: IAutoMovieFurnishingOverride | undefined =
      props.overrides?.[role];
    let placement: IFurnishingRectPlacement;
    let heading: number;
    if (override !== undefined) {
      heading = override.heading ?? 0;
      placement = locateFurnishingRect(
        piece.model,
        piece.bounds,
        override.at.x,
        override.at.z,
        heading,
      );
    } else if (piece.place.kind === "at") {
      heading = piece.place.heading ?? 0;
      placement = locateFurnishingRect(
        piece.model,
        piece.bounds,
        piece.place.at.x,
        piece.place.at.z,
        heading,
      );
    } else if (piece.place.kind === "facing") {
      const place: IAutoMovieFurnishingRelationFacing = piece.place;
      const offset: number = place.offset ?? 0;
      if (place.distance < 0)
        return invalidRelation(
          role, "distance", place.distance,
          `${id} ${role} place.distance needs a nonnegative distance`,
          "Give the distance from the target in nonnegative metres.",
        );
      const located = earlier(
        role,
        "target",
        place.target,
      );
      if (!located.success) return located;
      const target: IFurnishingRectPlacement = located.value;
      heading = (headings.get(place.target)! + 180) % 360;

      // In the target's frame this piece's local axes are reversed, so its
      // front face, at its local max Z, lies at origin Z minus that max Z.
      const local: IAutoMovieVector3 = {
        x:
          (target.bounds.min.x + target.bounds.max.x) / 2 +
          offset +
          (piece.bounds.min.x + piece.bounds.max.x) / 2,
        y: 0,
        z: target.bounds.max.z + place.distance + piece.bounds.max.z,
      };
      const turned: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        target.rotation,
        local,
      );
      placement = locateFurnishingRect(
        piece.model,
        piece.bounds,
        target.x + turned.x,
        target.z + turned.z,
        heading,
      );
    } else {
      const place: IAutoMovieFurnishingRelationWall = piece.place;
      const frame: IFurnishingWallFrame = furnishingWallFrame(
        place.wall,
        width,
        depth,
      );
      const gap: number = place.gap ?? 0;
      const offset: number = place.offset ?? 0;
      const lowest: number = piece.bounds.min.y;
      const elevation: number = place.elevation ?? (lowest > 0 ? lowest : 0);
      if (elevation < 0)
        return invalidRelation(
          role, "elevation", elevation,
          `${id} ${role} place needs an offset, a gap and a nonnegative elevation`,
          "Place the piece at or above the room floor.",
        );
      let start: number = offset;
      if (place.after !== undefined) {
        if (place.offset !== undefined)
          return invalidRelation(
            role, "offset", place.offset,
            `${id} ${role} place.offset applies only without place.after; use place.gap`,
            "Use gap to set the distance from the earlier piece.",
          );
        const located = earlier(role, "after", place.after);
        if (!located.success) return located;
        const run: IFurnishingRun | undefined = runs.get(place.after);
        if (run === undefined || run.wall !== place.wall)
          return invalidRelation(
            role, "after", place.after,
            `${id} ${role} place.after "${place.after}" is not on wall ${place.wall}`,
            "Name an earlier piece on the same wall.",
          );
        start = run.end + gap;
      } else if (place.gap !== undefined)
        return invalidRelation(
          role, "gap", place.gap,
          `${id} ${role} place.gap applies only with place.after; use place.offset`,
          "Use offset to set the distance from the start of the wall.",
        );
      heading = frame.heading;
      const [x, z]: readonly [x: number, z: number] = frame.at(
        start - piece.bounds.min.x,
        -piece.bounds.min.z,
      );
      placement = {
        ...locateFurnishingRect(piece.model, piece.bounds, x, z, heading),
        y: elevation - lowest,
      };
      runs.set(role, {
        wall: place.wall,
        end: start + piece.bounds.max.x - piece.bounds.min.x,
      });
      walls.set(role, place.wall);
    }
    const claimed = claimFurnishingRect(
      id,
      role,
      override === undefined ? role : `overrides.${role}`,
      placement,
      room,
      blocked,
    );
    if (!claimed.success) return claimed;
    placed.set(role, placement);
    headings.set(role, heading);
    const reserved = reserveFurnishingClearances(
      id,
      role,
      piece,
      placement,
      aisle,
      room,
      blocked,
      clearances,
    );
    if (!reserved.success) return reserved;
  }
  return { success: true, value: { placed, walls } };
}
