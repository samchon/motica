import type {
  IAutoMovieAssertWorldPlacements,
  IAutoMovieConstraintError,
  IAutoMovieGroundQueryPoint,
  IAutoMovieModel,
  IAutoMoviePlanarPoint,
  IAutoMovieResult,
  IAutoMovieVector3,
  IAutoMovieWorldBlock,
  IAutoMovieWorldGroundSample,
  IAutoMovieWorldHeightfield,
  IAutoMovieWorldRamp,
  IAutoMovieWorldRoute,
  IAutoMovieWorldSurface,
  IAutoMovieWorldTerrain,
} from "@automovie/interface";

import { AutoMovieEnginePlanarGeometry } from "../architecture/AutoMovieEnginePlanarGeometry";
import { AutoMovieEngineSupportTolerance } from "../architecture/AutoMovieEngineSupportTolerance";
import { productionRuntimeModelId } from "../internal/production-model/productionRuntimeModelId";
import { clipAxisAlignedInterval } from "../internal/segment-geometry/clipAxisAlignedInterval";
import { prepareReadGroundHeight } from "../internal/world-surface-height/prepareReadGroundHeight";
import { prepareReadGroundSample } from "../internal/world-surface-height/prepareReadGroundSample";
import { prepareSurfaceContainsPoint } from "../internal/world-surface-height/prepareSurfaceContainsPoint";
import { prepareWorldSurfaceHeight } from "../internal/world-surface-height/prepareWorldSurfaceHeight";
import { prepareWorldHeightfield } from "../internal/world-surface-height/prepareWorldHeightfield";
import { AutoMovieEngineMath } from "../math/AutoMovieEngineMath";
import { AutoMovieEngineTransform } from "../math/AutoMovieEngineTransform";

/*
 * Largest vertical gap, in metres, between a block base and its support.
 */
const SUPPORT_TOLERANCE: number = 1e-6;

/** Construct, query, and check authored world geometry in metres with Y up. */
export namespace AutoMovieEngineWorld {
  /**
   * Build an unrotated block with a model group, placed node, and exact bounds.
   * The base is the bottom centre. Construction throws for an invalid sRGB
   * colour or dimensions that do not give representable bounds at that base.
   */
  export function block(
    input: IAutoMovieWorldBlock.IInput,
  ): IAutoMovieWorldBlock {
    for (const [name, value] of Object.entries(input.size))
      if (value <= 0)
        throw new Error(
          `World block "${input.id}" size.${name} must be positive.`,
        );
    const halfHeight: number = input.size.y / 2;
    const centerY: number = input.base.y + halfHeight;
    const bounds: IAutoMovieWorldBlock["bounds"] = {
      min: {
        x: input.base.x - input.size.x / 2,
        y: centerY - halfHeight,
        z: input.base.z - input.size.z / 2,
      },
      max: {
        x: input.base.x + input.size.x / 2,
        y: centerY + halfHeight,
        z: input.base.z + input.size.z / 2,
      },
    };
    for (const axis of ["x", "y", "z"] as const) {
      const span: number = bounds.max[axis] - bounds.min[axis];
      if (span <= 0 || span >= Infinity)
        throw new Error(
          `World block "${input.id}" bounds must span a representable positive distance on ${axis}.`,
        );
    }
    if (
      input.base.y >= centerY ||
      centerY >= input.base.y + input.size.y ||
      bounds.min.y >= centerY ||
      centerY >= bounds.max.y
    )
      throw new Error(
        `World block "${input.id}" needs a representable center above its base and below its top.`,
      );
    if (Math.abs(bounds.min.y - input.base.y) > AutoMovieEngineSupportTolerance)
      throw new Error(
        `World block "${input.id}" cannot place its bottom within ${AutoMovieEngineSupportTolerance} m of its base.`,
      );
    if (/^#[0-9a-f]{6}$/i.test(input.color) === false)
      throw new Error(`World block "${input.id}" color must be #RRGGBB.`);
    const model: IAutoMovieModel = {
      id: productionRuntimeModelId(input.id),
      name: null,
      origin: "generated",
      parts: [
        {
          id: "primitive",
          name: "primitive",
          geometry: {
            type: "primitive",
            shape: {
              type: "box",
              width: input.size.x,
              height: input.size.y,
              depth: input.size.z,
            },
          },
          material: "structure",
          attachedBone: null,
          transform: null,
        },
      ],
      skeleton: null,
      body: null,
      materials: [
        {
          id: "structure",
          name: "structure",
          baseColor: AutoMovieEngineMath.srgbHexToLinearColor(input.color),
          metallic: 0,
          roughness: 0.7,
          emissive: null,
          opacity: 1,
          baseColorTexture: null,
        },
      ],
      asset: null,
    };
    return {
      id: input.id,
      kind: input.kind,
      model,
      node: {
        id: input.id,
        model: model.id,
        transform: AutoMovieEngineTransform.of(
          {
            x: input.base.x,
            y: centerY,
            z: input.base.z,
          },
          { x: 0, y: 0, z: 0, w: 1 },
        ),
        motion: null,
        pose: null,
      },
      bounds,
    };
  }

  /**
   * Bake a world-height callback into a rectangular, row-major lattice. The
   * callback runs once per point in increasing Z row and X column order.
   * Invalid lattice dimensions, coordinates, or sampled heights throw.
   */
  export function heightfield(
    input: IAutoMovieWorldHeightfield.IInput,
  ): IAutoMovieWorldSurface {
    const result: ReturnType<typeof prepareWorldHeightfield> = prepareWorldHeightfield(input);
    if (result.success) return result.value;
    const first: IAutoMovieConstraintError = result.errors[0]!;
    if (first.path === "$input") throw new RangeError(first.reason);
    throw new Error(first.reason);
  }

  /**
   * Bake an authored world lattice and locate refused fields or sample cells.
   *
   * A lattice that cannot supply every height has no usable surface. The
   * height callback owns any exception it throws itself.
   */
  export function prepareHeightfield(
    input: IAutoMovieWorldHeightfield.IInput,
  ): IAutoMovieResult<IAutoMovieWorldSurface, IAutoMovieConstraintError, null> {
    return prepareWorldHeightfield(input);
  }

  /**
   * Build a rectangular planar ramp with the given centreline, width, and rise.
   * The two ends lie at the base height and base height plus rise. A collapsed
   * width, invalid centreline, or unrepresentable plane throws.
   */
  export function ramp(
    input: IAutoMovieWorldRamp.IInput,
  ): IAutoMovieWorldSurface {
    const dx: number = input.to.x - input.from.x;
    const dz: number = input.to.z - input.from.z;
    const length: number = Math.hypot(dx, dz);
    const halfWidth: number = input.width / 2;
    // A ramp's surface mesh needs bounded geometry, so an infinite width is refused.
    if (
      input.id.trim().length <= 0 ||
      length <= 0 ||
      length >= Infinity ||
      halfWidth <= 0 ||
      halfWidth >= Infinity
    )
      throw new Error(
        `World ramp "${input.id}" requires an id, distinct endpoints a representable distance apart, and a positive bounded width.`,
      );

    // Unit directions keep the width and slope independent of a squared span
    // that can overflow or underflow despite representable geometry.
    const ux: number = dx / length;
    const uz: number = dz / length;
    const ox: number = -uz * halfWidth;
    const oz: number = ux * halfWidth;
    const fromLeft: IAutoMovieWorldRamp.IInput["from"] = {
      x: input.from.x + ox,
      z: input.from.z + oz,
    };
    const toLeft: IAutoMovieWorldRamp.IInput["to"] = {
      x: input.to.x + ox,
      z: input.to.z + oz,
    };
    const toRight: IAutoMovieWorldRamp.IInput["to"] = {
      x: input.to.x - ox,
      z: input.to.z - oz,
    };
    const fromRight: IAutoMovieWorldRamp.IInput["from"] = {
      x: input.from.x - ox,
      z: input.from.z - oz,
    };

    const fromWidth: number =
      (fromRight.x - fromLeft.x) * uz + (fromLeft.z - fromRight.z) * ux;
    const toWidth: number =
      (toRight.x - toLeft.x) * uz + (toLeft.z - toRight.z) * ux;
    const grade: number = input.rise / length;
    const slopeX: number = grade * ux;
    const slopeZ: number = grade * uz;
    const originHeight: number =
      input.baseHeight - (slopeX * input.from.x + slopeZ * input.from.z);
    if (
      fromWidth <= 0 ||
      fromWidth >= Infinity ||
      toWidth <= 0 ||
      toWidth >= Infinity ||
      (grade === 0 && input.rise !== 0) ||
      Math.abs(originHeight) >= Infinity ||
      Math.abs(input.baseHeight + input.rise) >= Infinity
    )
      throw new Error(
        `World ramp "${input.id}" requires representable footprint widths and plane heights.`,
      );

    return {
      id: input.id,
      polygon: [fromLeft, toLeft, toRight, fromRight],
      height: {
        kind: "plane",
        originHeight,
        slopeX,
        slopeZ,
      },
      walkable: input.walkable,
    };
  }

  /** Build a flat surface at the supplied height, cloning its XZ footprint. */
  export function terrain(
    input: IAutoMovieWorldTerrain.IInput,
  ): IAutoMovieWorldSurface {
    return {
      id: input.id,
      polygon: structuredClone(input.polygon),
      height: { kind: "constant", value: input.height },
      walkable: input.walkable,
    };
  }

  /**
   * Check block overlap, base support, route clearance, and landmark access.
   * Box faces may touch. Routes are widened by half the formation width in XZ.
   * Throws an error naming the first contradiction in the order above.
   */
  export function assertPlacements(
    input: IAutoMovieAssertWorldPlacements.IInput,
  ): void {
    for (let left: number = 0; left < input.blocks.length; ++left)
      for (let right: number = left + 1; right < input.blocks.length; ++right)
        if (overlaps(input.blocks[left]!, input.blocks[right]!))
          throw new Error(
            `World blocks "${input.blocks[left]!.id}" and "${input.blocks[right]!.id}" overlap.`,
          );
    const supports: readonly ((block: IAutoMovieWorldBlock) => boolean)[] =
      input.surfaces.map(prepareSurfaceSupportsBlock);
    for (const block of input.blocks)
      if (
        supports.some(
          (supported: (block: IAutoMovieWorldBlock) => boolean): boolean =>
            supported(block),
        ) === false
      )
        throw new Error(
          `World block "${block.id}" floats or lacks a supporting surface at its base.`,
        );
    for (const route of input.routes)
      for (let index: number = 1; index < route.waypoints.length; ++index)
        for (const block of input.blocks)
          if (
            segmentIntersectsBounds(
              route.waypoints[index - 1]!,
              route.waypoints[index]!,
              block.bounds,
              route.allowedFormationWidth / 2,
            )
          )
            throw new Error(
              `World route "${route.id}" is blocked by "${block.id}".`,
            );
    const walkable: ((point: IAutoMovieGroundQueryPoint) => boolean)[] =
      input.surfaces
        .filter((surface: IAutoMovieWorldSurface): boolean => surface.walkable)
        .map(
          (
            surface: IAutoMovieWorldSurface,
          ): ((point: IAutoMovieGroundQueryPoint) => boolean) =>
            prepareSurfaceContainsPoint(surface.polygon),
        );
    const passages: readonly IPassage[] = input.routes.map(
      (route: IAutoMovieWorldRoute): IPassage => ({
        halfWidth: route.allowedFormationWidth / 2,
        segments: route.waypoints
          .slice(1)
          .map(
            (
              point: IAutoMovieWorldRoute["waypoints"][number],
              index: number,
            ): ((
              position: IAutoMovieGroundQueryPoint,
            ) => IAutoMovieVector3) =>
              AutoMovieEngineMath.prepareClosestPointOnSegmentXZ(
                route.waypoints[index]!,
                point,
              ),
          ),
      }),
    );
    for (const landmark of input.landmarks) {
      const onWalkable: boolean = walkable.some(
        (contains: (point: IAutoMovieGroundQueryPoint) => boolean): boolean =>
          contains(landmark.position),
      );
      const byRoute: boolean = passages.some(
        ({ halfWidth, segments }: IPassage): boolean =>
          segments.some(
            (
              closest: (
                position: IAutoMovieGroundQueryPoint,
              ) => IAutoMovieVector3,
            ): boolean => {
              const nearest: IAutoMovieVector3 = closest(landmark.position);
              return (
                Math.hypot(
                  landmark.position.x - nearest.x,
                  landmark.position.z - nearest.z,
                ) <=
                landmark.radius + halfWidth
              );
            },
          ),
      );
      if (onWalkable === false && byRoute === false)
        throw new Error(
          `World landmark "${landmark.id}" is unreachable from walkable terrain and declared routes.`,
        );
    }
  }

  /**
   * Prepare the index of the first declared surface whose footprint contains an
   * XZ point. Footprint edges count as inside. The reader returns -1 when no
   * surface contains it.
   */
  export function prepareGroundSurfaceIndex(
    surfaces: readonly IAutoMovieWorldSurface[],
  ): (point: IAutoMovieGroundQueryPoint) => number {
    const contains: ((point: IAutoMovieGroundQueryPoint) => boolean)[] =
      surfaces.map(
        (
          surface: IAutoMovieWorldSurface,
        ): ((point: IAutoMovieGroundQueryPoint) => boolean) =>
          prepareSurfaceContainsPoint(surface.polygon),
      );
    return (point: IAutoMovieGroundQueryPoint): number => {
      let index: number = 0;
      while (index < contains.length && !contains[index]!(point)) ++index;
      return index < contains.length ? index : -1;
    };
  }

  /**
   * Prepare the first declared surface whose footprint contains an XZ point.
   * Footprint edges count as inside. The reader returns null when no surface
   * contains it.
   */
  export function prepareGroundSurface(
    surfaces: readonly IAutoMovieWorldSurface[],
  ): (point: IAutoMovieGroundQueryPoint) => IAutoMovieWorldSurface | null {
    const readers: readonly {
      surface: IAutoMovieWorldSurface;
      contains: (point: IAutoMovieGroundQueryPoint) => boolean;
    }[] = surfaces.map(
      (
        surface: IAutoMovieWorldSurface,
      ): {
        surface: IAutoMovieWorldSurface;
        contains: (point: IAutoMovieGroundQueryPoint) => boolean;
      } => ({
        surface,
        contains: prepareSurfaceContainsPoint(surface.polygon),
      }),
    );
    return (point: IAutoMovieGroundQueryPoint): IAutoMovieWorldSurface | null =>
      readers.find(
        ({
          contains,
        }: {
          contains: (point: IAutoMovieGroundQueryPoint) => boolean;
        }): boolean => contains(point),
      )?.surface ?? null;
  }

  /**
   * Prepare world Y at an XZ point from the first containing surface, null when
   * no surface contains the point.
   */
  export function prepareGroundHeight(
    surfaces: readonly IAutoMovieWorldSurface[],
  ): (point: IAutoMovieGroundQueryPoint) => number | null {
    return prepareReadGroundHeight(surfaces);
  }

  /**
   * Prepare world height and the upward normal from the first containing
   * surface. Return null when no footprint contains the XZ position. On a heightfield
   * seam, the normal uses the same cell as the height lookup. An axis clamped
   * beyond the lattice contributes zero slope.
   *
   * @param surfaces Authored world surfaces in declaration order.
   * @returns A reader of the height and normal of the selected support at a
   *   world plan position in metres.
   */
  export function prepareGroundSample(
    surfaces: readonly IAutoMovieWorldSurface[],
  ): (point: IAutoMovieGroundQueryPoint) => IAutoMovieWorldGroundSample | null {
    return prepareReadGroundSample(surfaces);
  }

  /**
   * Prepare one surface's height rule independently of its footprint.
   * Heightfield reads interpolate between samples and clamp beyond the
   * lattice.
   */
  export function prepareSurfaceHeight(
    surface: IAutoMovieWorldSurface,
  ): (point: IAutoMovieGroundQueryPoint) => number {
    return prepareWorldSurfaceHeight(surface);
  }
}

/*
 * Whether two boxes share interior volume; touching faces do not count.
 */
function overlaps(
  left: IAutoMovieWorldBlock,
  right: IAutoMovieWorldBlock,
): boolean {
  return (
    left.bounds.min.x < right.bounds.max.x &&
    left.bounds.max.x > right.bounds.min.x &&
    left.bounds.min.y < right.bounds.max.y &&
    left.bounds.max.y > right.bounds.min.y &&
    left.bounds.min.z < right.bounds.max.z &&
    left.bounds.max.z > right.bounds.min.z
  );
}

/*
 * Prepare whether a surface carries a block's whole footprint at the block's
 * base.
 */
function prepareSurfaceSupportsBlock(
  surface: IAutoMovieWorldSurface,
): (block: IAutoMovieWorldBlock) => boolean {
  const contains: (point: IAutoMovieGroundQueryPoint) => boolean =
    prepareSurfaceContainsPoint(surface.polygon);
  const height: (point: IAutoMovieGroundQueryPoint) => number =
    AutoMovieEngineWorld.prepareSurfaceHeight(surface);
  return (block: IAutoMovieWorldBlock): boolean => {
    const footprint: IAutoMovieGroundQueryPoint[] = [
      { x: block.bounds.min.x, z: block.bounds.min.z },
      { x: block.bounds.max.x, z: block.bounds.min.z },
      { x: block.bounds.max.x, z: block.bounds.max.z },
      { x: block.bounds.min.x, z: block.bounds.max.z },
    ];
    if (
      footprint.some(
        (point: IAutoMovieGroundQueryPoint): boolean =>
          contains(point) === false ||
          Math.abs(height(point) - block.bounds.min.y) > SUPPORT_TOLERANCE,
      )
    )
      return false;

    // Four contained corners are insufficient for a concave surface whose notch
    // cuts through the block. A simple polygon has no holes, so a notch must
    // either put one of its vertices inside the rectangle or properly cross a
    // footprint edge.
    if (
      surface.polygon.some(
        (point: IAutoMovieGroundQueryPoint): boolean =>
          point.x > block.bounds.min.x &&
          point.x < block.bounds.max.x &&
          point.z > block.bounds.min.z &&
          point.z < block.bounds.max.z,
      )
    )
      return false;
    for (let index: number = 0; index < footprint.length; ++index)
      for (
        let surfaceIndex: number = 0;
        surfaceIndex < surface.polygon.length;
        ++surfaceIndex
      )
        if (
          AutoMovieEnginePlanarGeometry.segmentsCross(
            toPlanarPoint(footprint[index]!),
            toPlanarPoint(footprint[(index + 1) % footprint.length]!),
            toPlanarPoint(surface.polygon[surfaceIndex]!),
            toPlanarPoint(
              surface.polygon[(surfaceIndex + 1) % surface.polygon.length]!,
            ),
          )
        )
          return false;
    return true;
  };
}

/*
 * Whether a plan segment enters a block footprint widened by `padding`, by
 * clipping the segment's parameter range against the X and Z slabs.
 */
function segmentIntersectsBounds(
  from: IAutoMovieGroundQueryPoint,
  to: IAutoMovieGroundQueryPoint,
  bounds: IAutoMovieWorldBlock["bounds"],
  padding: number,
): boolean {
  return (
    clipAxisAlignedInterval<"x" | "z">(["x", "z"], from, to, bounds, {
      vector: "endpoint",
      limit: 1,
      padding,
      parallelTolerance: Number.EPSILON,
      parallelEquality: true,
      acceptsTouch: true,
    }) !== null
  );
}

/*
 * One route as the landmarks are checked against it: half its formation's
 * width, metres, and the nearest point of each of its segments to a position.
 */
interface IPassage {
  halfWidth: number;
  segments: readonly ((
    position: IAutoMovieGroundQueryPoint,
  ) => IAutoMovieVector3)[];
}

/*
 * Read world XZ in the planar ring predicate's XY coordinates.
 */
function toPlanarPoint(
  point: IAutoMovieGroundQueryPoint,
): IAutoMoviePlanarPoint {
  return { x: point.x, y: point.z };
}
