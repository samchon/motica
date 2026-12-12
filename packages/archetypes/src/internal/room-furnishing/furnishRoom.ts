import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineText,
} from "@automovie/engine";
import type {
  AutoMovieFurnishingWall,
  IAutoMovieArchetypeError,
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
  IAutoMovieModel,
  IAutoMoviePropSpec,
  IAutoMovieResult,
  IAutoMovieStageSetPiece,
  IAutoMovieTransform,
  IAutoMovieWallMount,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { FURNISH_ROOM_WALL_FACES } from "./FURNISH_ROOM_WALL_FACES";
import type { IFurnishRoomGroupPart } from "./IFurnishRoomGroupPart";
import type { IFurnishRoomItem } from "./IFurnishRoomItem";
import type { IFurnishRoomParams } from "./IFurnishRoomParams";
import type { IFurnishRoomPlan } from "./IFurnishRoomPlan";
import type { IFurnishingRectPlacement } from "./IFurnishingRectPlacement";
import type { IFurnishingRectRect } from "./IFurnishingRectRect";
import type { IResolveFurnishingPiecesPiece } from "./IResolveFurnishingPiecesPiece";
import { claimFurnishingRect } from "./claimFurnishingRect";
import { createEnvironmentProp } from "./createEnvironmentProp";
import { furnishRoomRole } from "./furnishRoomRole";
import { locateFurnishingRect } from "./locateFurnishingRect";
import { placeFurnishRoomGrid } from "./placeFurnishRoomGrid";
import { resolveFurnishingPieces } from "./resolveFurnishingPieces";

/**
 * Furnish a rectangular room with related pieces and a grid of repeated prop
 * groups.
 *
 * The room checks run in the host frame, so a yawed room does not enlarge its
 * furniture footprints for fit. Named keep-outs are blocked first, then
 * overrides of grid roles are claimed where given, then the related pieces
 * resolve in record order (`resolveFurnishingPieces`), reserving their
 * clearances. A grid slot reserves the full box of its group, with an aisle
 * between slots and at the room edge, and takes the first slot clear of every
 * blocked rectangle. Models keep their measured underside on the floor unless a
 * wall relation hangs them higher. Authored overrides stay where given when a
 * different seed changes a prototype's dimensions. An infeasible layout names
 * the role or capacity that failed and never stages a partial room; where a
 * value works, the refusal is an `IAutoMovieArchetypeError` carrying it: the
 * count that fits, the furnished roles, the room's bounds for a `keepClear`
 * area, or `claimFurnishingRect`'s range or nearest clear origin.
 *
 * @param context The room's resolved world frame and occurrence id.
 * @param params The useful room, related pieces and any repeated group.
 * @returns Models, prop specs, stage placements, each role's anchors and the
 *   wall each wall piece stands on, or the finding that prevents the room
 *   from fitting.
 */
export function furnishRoom(
  context: IAutoMovieEnvironmentModule.IContext,
  params: IFurnishRoomParams,
): IAutoMovieEnvironmentModule.IResult {
  const layout = params.layout;
  const { width, depth } = layout;
  const planned = planRoom(context.id, params);
  if (!planned.success) return planned;
  const { related, gridPlaced } = planned.value;

  const anchors: Record<string, IAutoMovieTransform> = {};
  const models: IAutoMovieModel[] = [];
  const set: IAutoMovieStageSetPiece[] = [];
  const props: IAutoMoviePropSpec[] = [];
  const mounts: IAutoMovieWallMount[] = [];
  const errors: IAutoMovieError[] = [];
  const warnings: IAutoMovieError[] = [];
  const uses: Map<IAutoMovieModel, ReturnType<typeof createEnvironmentProp>> = new Map();
  for (const [role, placement] of [...related.placed, ...gridPlaced]) {
    const p: IFurnishingRectPlacement = related.placed.get(role) ?? placement;
    const frame: IAutoMovieTransform = AutoMovieArchetypeFrame.move(
      context.frame,
      {
        translation: { x: p.x, y: p.y, z: p.z },
        rotation: p.rotation,
        scale: AutoMovieArchetypeFrame.UNIT,
      },
    );
    let use = uses.get(p.model);
    if (use === undefined) {
      use = createEnvironmentProp({ model: p.model });
      uses.set(p.model, use);
    }
    const contribution = use({
      ...context,
      id: `${context.id}/${role}`,
      frame,
    });
    warnings.push(...(contribution.warnings ?? []));
    if (!contribution.success) errors.push(...contribution.errors);
    const built = contribution.value;
    if (built === null) continue;
    models.push(...(built.models ?? []));
    set.push(...(built.set ?? []));
    props.push(...(built.props ?? []));
    anchors[role] = frame;
    for (const [name, target] of Object.entries(built.anchors ?? {}))
      anchors[`${role}/${name}`] = target;
    const wall: AutoMovieFurnishingWall | undefined = related.walls.get(role);
    if (wall !== undefined) {
      const [point, normal] = FURNISH_ROOM_WALL_FACES[wall](width, depth);
      mounts.push({
        node: `${context.id}/${role}`,
        wall: `${context.id}/walls/${wall}`,
        point: AutoMovieArchetypeFrame.point(context.frame, point),
        normal: AutoMovieEngineQuaternion.rotateVector(
          context.frame.rotation,
          normal,
        ),
      });
    }
  }
  const value = {
    anchors,
    models,
    set,
    props,
    ...(mounts.length !== 0 ? { mounts } : {}),
  };
  if (errors.length === 0) return { success: true, warnings, value };
  return {
    success: false,
    value: Object.keys(anchors).length === 0 ? null : value,
    errors,
    warnings,
  };
}

/** Fit the complete room before any room props are realized. */
function planRoom(id: string, params: IFurnishRoomParams): IAutoMovieResult<IFurnishRoomPlan, IAutoMovieArchetypeError, null> {
  const { layout, grid } = params;
  const { aisle, room } = layout;
  const blocked: Map<string, IFurnishingRectRect> = new Map(layout.keepClear);
  const prototype: IFurnishRoomGroupPart[] = (grid?.group ?? []).map(
    (item: IFurnishRoomItem): IFurnishRoomGroupPart => ({
      role: item.role,
      placement: locateFurnishingRect(item.model, item.bounds, item.x, item.z, item.heading),
    }),
  );
  const parts: Map<string, IFurnishRoomGroupPart> | undefined = layout.overrideEntries.length === 0
    ? undefined
    : new Map(prototype.map((part) => [part.role, part]));
  const pieces: Readonly<Record<string, IResolveFurnishingPiecesPiece>> = params.pieces ?? {};
  const overrides: Map<string, IFurnishingRectPlacement> = new Map();
  for (const { role, override } of layout.overrideEntries) {
    if (Object.hasOwn(pieces, role)) continue;
    const original: IFurnishRoomGroupPart | undefined = groupPart(role);
    if (original === undefined)
      return refuseArchetypeOperation({
        kind: "parameter",
        archetype: id,
        axis: `overrides.${role}`,
        value: role,
        feasible: {
          kind: "alternatives",
          values: [...Object.keys(pieces), ...gridRoleNames()].sort(
            AutoMovieEngineText.compareCodeUnits,
          ),
        },
        reason: "the role names no furnished prop",
        fix: "override one of the furnished roles",
      });
    const candidate: IFurnishingRectPlacement = locateFurnishingRect(
      original.placement.model,
      original.placement.bounds,
      override.at.x,
      override.at.z,
      override.heading ?? 0,
    );
    const claimed = claimFurnishingRect(id, `overrides.${role}`, `overrides.${role}`, candidate, room, blocked);
    if (!claimed.success) return claimed;
    overrides.set(role, candidate);
  }

  const related = resolveFurnishingPieces({
    id,
    room,
    aisle,
    overrides: layout.overrides,
    pieces,
    blocked,
  });
  if (!related.success) return related;
  if (grid === undefined) return { success: true, value: { related: related.value, gridPlaced: overrides } };
  const gridPlaced = placeFurnishRoomGrid(id, grid, prototype, room, aisle, blocked, overrides);
  return gridPlaced.success
    ? { success: true, value: { related: related.value, gridPlaced: gridPlaced.value } }
    : gridPlaced;

  function groupPart(role: string): IFurnishRoomGroupPart | undefined {
    if (grid === undefined || !role.startsWith(`${grid.prefix}-`)) return undefined;
    const suffix: string = role.slice(grid.prefix.length + 1);
    const slash: number = suffix.indexOf("/");
    const ordinal: string = slash === -1 ? suffix : suffix.slice(0, slash);
    const index: number = Number(ordinal);
    if (!Number.isSafeInteger(index) || index < 1 || index > grid.count)
      return undefined;
    const part: string = slash === -1 ? "" : suffix.slice(slash + 1);
    if (furnishRoomRole(grid.prefix, index, part) !== role) return undefined;
    return parts?.get(part);
  }

  function gridRoleNames(): Set<string> {
    const names: Set<string> = new Set();
    if (grid !== undefined)
      for (let index: number = 1; index <= grid.count; ++index)
        for (const part of prototype)
          names.add(furnishRoomRole(grid.prefix, index, part.role));
    return names;
  }
}
