import {
  IAutoMovieSurface,
  IAutoMovieVector3,
  type AutoMovieRingPlacement,
  type IAutoMovieAffordanceSupportContacts,
  type IAutoMovieFootprint,
  type IAutoMovieFootprintInteriorPoint,
  type IAutoMovieFootprintRing,
  type IAutoMovieHeightSurface,
  type IAutoMoviePlanarPoint,
  type IAutoMoviePreparedSpace,
  type IAutoMoviePreparedSurface,
  type IAutoMovieSpace,
  type IAutoMovieTransform,
} from "@automovie/interface";

import { AutoMovieEnginePlanarGeometry } from "../architecture/AutoMovieEnginePlanarGeometry";
import { planarCross } from "../internal/planar-intersection/planarCross";
import { planarRegionFailure } from "../internal/planar-region/planarRegionFailure";
import { footprintRing as footprintRingOf } from "../internal/space-footprint/footprintRing";
import { prepareSurfaceGround } from "../internal/surface-ground/prepareSurfaceGround";
import { AutoMovieEngineMath } from "../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion } from "../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../math/AutoMovieEngineVector3";
import { AutoMovieEngineFootprintEpsilon } from "./AutoMovieEngineFootprintEpsilon";

/** Canonical operations over authored space footprints. */
export namespace AutoMovieEngineSpace {
  /** Plan area in square metres, with hole areas subtracted. */
  export function footprintArea(footprint: IAutoMovieFootprint): number {
    return footprint.holes.reduce(
      (area: number, hole: IAutoMovieFootprintRing): number =>
        area - Math.abs(hole.doubleArea) / 2,
      Math.abs(footprint.outer.doubleArea) / 2,
    );
  }
  /** Prepare whether an XZ point lies on the closed footprint surface. */
  export function prepareFootprintContains(
    footprint: IAutoMovieFootprint,
  ): (x: number, z: number) => boolean {
    if (footprint.outer.doubleArea === 0) return (): boolean => false;
    const outer: (x: number, z: number) => AutoMovieRingPlacement =
      prepareFootprintRingPlacement(footprint.outer);
    const holes: ((x: number, z: number) => AutoMovieRingPlacement)[] =
      footprint.holes.map(prepareFootprintRingPlacement);
    return (x: number, z: number): boolean =>
      outer(x, z) !== "outside" &&
      holes.every(
        (hole: (x: number, z: number) => AutoMovieRingPlacement): boolean =>
          hole(x, z) !== "inside",
      );
  }
  /** Decompose a footprint into the existing ordered convex pieces. */
  export function footprintConvexPieces(
    footprint: IAutoMovieFootprint,
  ): IAutoMovieVector3[][] {
    const failure = planarRegionFailure(
      {
        outer: footprint.outer.plan,
        holes: footprint.holes.map(
          (hole: IAutoMovieFootprintRing): readonly IAutoMoviePlanarPoint[] =>
            hole.plan,
        ),
      },
      "footprint",
    );
    if (failure !== null) return [];
    if (footprint.outer.doubleArea === 0) return [];
    if (footprint.holes.length === 0 && isConvexRing(footprint.outer)) {
      const hull: IAutoMovieVector3[] = AutoMovieEngineMath.prepareConvexHull2D()(
        footprint.outer.points,
      );
      return [hull];
    }
    return slabPieces(footprint);
  }
  /** Choose an anchor from the widest convex piece. */
  export function footprintInteriorPoint(
    footprint: IAutoMovieFootprint,
  ): IAutoMovieFootprintInteriorPoint.IResult {
    let best: IAutoMovieVector3[] | null = null;
    let bestArea: number = 0;
    for (const piece of footprintConvexPieces(footprint)) {
      const area: number = Math.abs(footprintRing(piece).doubleArea);
      if (area > bestArea) {
        best = piece;
        bestArea = area;
      }
    }
    if (best === null) return null;
    const sum: IFootprintInteriorPointSum = best.reduce(
      (
        total: { x: number; z: number },
        point: IAutoMovieVector3,
      ): { x: number; z: number } => ({
        x: total.x + point.x,
        z: total.z + point.z,
      }),
      { x: 0, z: 0 },
    );
    return { x: sum.x / best.length, z: sum.z / best.length };
  }
  /** Prepare a borrowed world ring and its owned XZ projection. */
  export function footprintRing(
    points: readonly IAutoMovieVector3[],
  ): IAutoMovieFootprintRing {
    return footprintRingOf(points);
  }
  /** Prepare the place of an XZ query against a ring, including its rim. */
  export function prepareFootprintRingPlacement(
    ring: IAutoMovieFootprintRing,
  ): (x: number, z: number) => AutoMovieRingPlacement {
    if (ring.points.length < 3) return (): AutoMovieRingPlacement => "outside";
    let minX: number = Infinity;
    let minZ: number = Infinity;
    let maxX: number = -Infinity;
    let maxZ: number = -Infinity;
    let shortest: number = Infinity;
    let longest: number = 0;
    const nearest: readonly ((
      probe: IFootprintRingPlacementProbe,
    ) => IAutoMovieVector3)[] = ring.points.map(
      (
        point: IAutoMovieVector3,
        index: number,
      ): ((probe: IFootprintRingPlacementProbe) => IAutoMovieVector3) => {
        const next: IAutoMovieVector3 =
          ring.points[(index + 1) % ring.points.length]!;
        const start: IFootprintRingPlacementProbe = {
          x: point.x,
          y: 0,
          z: point.z,
        };
        const end: IFootprintRingPlacementProbe = { x: next.x, y: 0, z: next.z };
        const dx: number = end.x - start.x;
        const dz: number = end.z - start.z;
        const span: number = Math.max(Math.abs(dx), Math.abs(dz));
        if (span > 0) shortest = Math.min(shortest, span);
        longest = Math.max(longest, span);
        // The witness uses the same rounded interpolation even at t = 1.
        const endX: number = start.x + dx;
        const endZ: number = start.z + dz;
        minX = Math.min(minX, start.x, endX);
        minZ = Math.min(minZ, start.z, endZ);
        maxX = Math.max(maxX, start.x, endX);
        maxZ = Math.max(maxZ, start.z, endZ);
        return AutoMovieEngineMath.prepareClosestPointOnSegmentXZ(start, end);
      },
    );
    // The raw differences are at most twice this limit. Their planar norm
    // stays finite, and the largest component of a nonzero span scales to
    // at least 2 * sqrt(Number.MIN_VALUE), so its square stays nonzero.
    const safeMagnitude: number = Math.min(
      Number.MAX_VALUE / 4,
      shortest / (4 * Math.sqrt(Number.MIN_VALUE)),
    );
    const bounded: boolean =
      Math.max(
        longest,
        Math.abs(minX),
        Math.abs(minZ),
        Math.abs(maxX),
        Math.abs(maxZ),
      ) <= safeMagnitude;
    return (x: number, z: number): AutoMovieRingPlacement => {
      const missesRim: boolean =
        bounded &&
        (minX - x > AutoMovieEngineFootprintEpsilon ||
          x - maxX > AutoMovieEngineFootprintEpsilon ||
          minZ - z > AutoMovieEngineFootprintEpsilon ||
          z - maxZ > AutoMovieEngineFootprintEpsilon) &&
        Math.max(Math.abs(x), Math.abs(z)) <= safeMagnitude;
      if (!missesRim) {
        const probe: IFootprintRingPlacementProbe = { x, y: 0, z };
        for (const closest of nearest) {
          const near: IAutoMovieVector3 = closest(probe);
          if (Math.hypot(x - near.x, z - near.z) <= AutoMovieEngineFootprintEpsilon)
            return "boundary";
        }
      }
      return AutoMovieEnginePlanarGeometry.pointInPolygon(
        { x, y: z },
        ring.plan,
      )
        ? "inside"
        : "outside";
    };
  }
  /** Project a surface's outer ring and holes into a footprint record. */
  export function surfaceFootprint(
    surface: IAutoMovieSurface,
  ): IAutoMovieFootprint {
    return {
      outer: footprintRing(surface.polygon),
      holes: (surface.holes ?? []).map(
        (hole: IAutoMovieSurface["polygon"]): IAutoMovieFootprintRing =>
          footprintRing(hole),
      ),
    };
  }

  /**
   * The world-space support contacts of a `"stack-top"` affordance: its extent
   * corners carried through the affordance frame and the parent's world
   * transform, in exactly the shape {@link detectSupportToppling} and
   * {@link prepareSupportContacts} consume.
   *
   * A placed crate is stable when its center of mass projects inside these
   * contacts' hull and topples when it overhangs. The object supplies its own
   * authored support face for the same judgment as a floor or table surface.
   *
   * Each extent corner is a point in the affordance frame's XZ plane (`y`
   * ignored, per {@link IAutoMovieAffordance.extent}): it is lifted into the model
   * frame through the affordance `frame`, then into world through `parentWorld`
   * Scale in either transform is ignored by this helper. Non-unit scales
   * therefore do not describe the same contacts as full affine placement.
   *
   * Throws on a non-`stack-top` kind or a missing extent: feeding a handle to the
   * support judgment is a mis-wired pipeline, not a skippable frame
   * ({@link validateModel} rejects such data before it gets here).
   */
  export function affordanceSupportContacts(
    props: IAutoMovieAffordanceSupportContacts.IProps,
  ): IAutoMovieVector3[] {
    const { affordance, parentWorld }: typeof props = props;
    if (affordance.kind !== "stack-top")
      throw new Error(
        `affordanceSupportContacts: "${affordance.id}" is a "${affordance.kind}", not a "stack-top"`,
      );
    if (affordance.extent === null)
      throw new Error(
        `affordanceSupportContacts: stack-top "${affordance.id}" has no extent`,
      );

    const frame: IAutoMovieTransform = affordance.frame;
    return affordance.extent.map(
      (corner: IAutoMovieVector3): IAutoMovieVector3 => {
        const inModel: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          frame.translation,
          AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
            x: corner.x,
            y: 0,
            z: corner.z,
          }),
        );
        return AutoMovieEngineVector3.add(
          parentWorld.translation,
          AutoMovieEngineQuaternion.rotateVector(parentWorld.rotation, inModel),
        );
      },
    );
  }

  /** Adapt a scalar ground height or preserve a supplied ground callback. */
  export function groundFunction(
    ground: number | ((x: number, z: number) => number),
  ): (x: number, z: number) => number {
    return typeof ground === "number" ? (): number => ground : ground;
  }

  /**
   * Prepare the topmost walkable surface height of a space, null over absent or
   * no-go tops.
   */
  export function prepareHeightAt(
    space: IAutoMovieSpace,
    prepared: IAutoMoviePreparedSpace = AutoMovieEngineSpace.prepareSpace(
      space,
    ),
  ): (x: number, z: number) => number | null {
    const topmost: (x: number, z: number) => ITopmostSurface<boolean> | null =
      prepareTopmostSurface(prepared, (surface: IAutoMovieSurface): boolean =>
        space.walkable.includes(surface.id),
      );
    return (x: number, z: number): number | null => {
      const top: ITopmostSurface<boolean> | null = topmost(x, z);
      return top === null || !top.tag ? null : top.height;
    };
  }

  /**
   * Prepare whether the canonical walking-height query returns a height.
   */
  export function prepareIsWalkable(
    space: IAutoMovieSpace,
    prepared: IAutoMoviePreparedSpace = AutoMovieEngineSpace.prepareSpace(
      space,
    ),
  ): (x: number, z: number) => boolean {
    const height: (x: number, z: number) => number | null = prepareHeightAt(
      space,
      prepared,
    );
    return (x: number, z: number): boolean => height(x, z) !== null;
  }

  /** Prepare every authored surface's rings and areas for repeated space queries. */
  export function prepareSpace(space: IAutoMovieSpace): IAutoMoviePreparedSpace {
    return {
      space,
      surfaces: space.surfaces.map(prepareSurface),
    } satisfies IAutoMoviePreparedSpace;
  }

  /** Prepare one borrowed surface and its actual outer-and-hole footprint. */
  export function prepareSurface(
    surface: IAutoMovieSurface,
  ): IAutoMoviePreparedSurface {
    return {
      surface,
      footprint: surfaceFootprint(surface),
    };
  }

  /**
   * Prepare a space once and expose its walking height as a ground callback.
   */
  export function spaceGround(
    space: IAutoMovieSpace,
    fallback: number = 0,
  ): (x: number, z: number) => number {
    const height: (x: number, z: number) => number | null =
      prepareHeightAt(space);
    return (x: number, z: number): number => height(x, z) ?? fallback;
  }

  /**
   * Prepare the projection of footprint points onto the topmost authored
   * support surface.
   */
  export function prepareSupportContacts(
    space: IAutoMovieSpace,
  ): (footprint: readonly IAutoMovieVector3[]) => IAutoMovieVector3[] {
    const topmost: (x: number, z: number) => ITopmostSurface<null> | null =
      prepareTopmostSurface(
        AutoMovieEngineSpace.prepareSpace(space),
        (): null => null,
      );
    return (footprint: readonly IAutoMovieVector3[]): IAutoMovieVector3[] => {
      const contacts: IAutoMovieVector3[] = [];
      for (const point of footprint) {
        const top: ITopmostSurface<null> | null = topmost(point.x, point.z);
        if (top === null) continue;
        contacts.push({ x: point.x, y: top.height, z: point.z });
      }
      return contacts;
    };
  }

  /**
   * Prepare the topmost surface of a space at an XZ query, including
   * non-walkable surfaces.
   */
  export function prepareSurfaceAt(
    space: IAutoMovieSpace,
    prepared: IAutoMoviePreparedSpace = AutoMovieEngineSpace.prepareSpace(
      space,
    ),
  ): (x: number, z: number) => IAutoMovieSurface | null {
    const topmost: (x: number, z: number) => ITopmostSurface<null> | null =
      prepareTopmostSurface(prepared, (): null => null);
    return (x: number, z: number): IAutoMovieSurface | null => {
      const top: ITopmostSurface<null> | null = topmost(x, z);
      return top === null ? null : top.surface;
    };
  }

  /** Prepare a surface's actual outer-and-hole footprint for horizontal queries. */
  export function prepareSurfaceContains(
    surface: IAutoMovieSurface,
  ): (x: number, z: number) => boolean {
    return prepareFootprintContains(prepareSurface(surface).footprint);
  }

  /**
   * Prepare a surface's height in metres at finite world XZ points.
   *
   * Supply an admitted height rule or the legacy anchor and ramp inputs. A
   * height rule takes precedence when present. The lattice reader interpolates
   * between stored knots and clamps coordinates outside its extent. If a
   * lattice sample is missing, it contributes zero to the interpolation.
   * Use `prepareSurfaceContains` separately when the query must lie in a
   * footprint.
   */
  export function prepareSurfaceHeightAt(
    surface: IAutoMovieHeightSurface,
  ): (x: number, z: number) => number {
    return prepareSurfaceGround(surface);
  }
}

/*
 * The topmost surface of a prepared space at one point.
 */
interface ITopmostSurface<Tag> {
  /*
   * The surface.
   */
  surface: IAutoMovieSurface;

  /*
   * What the caller read of the surface once, when preparing.
   */
  tag: Tag;

  /*
   * Its height there, metres.
   */
  height: number;
}

/*
 * A prepared surface with the readers of its footprint and its height.
 */
interface ISurfaceReader<Tag> {
  /*
   * The surface.
   */
  surface: IAutoMovieSurface;

  /*
   * What the caller read of the surface once.
   */
  tag: Tag;

  /*
   * Whether an XZ point lies on its footprint.
   */
  contains: (x: number, z: number) => boolean;

  /*
   * Its height at an XZ point, metres.
   */
  height: (x: number, z: number) => number;
}

/*
 * Prepare a space for its topmost surface at an XZ query. `tag` reads each
 * surface once.
 */
function prepareTopmostSurface<Tag>(
  prepared: IAutoMoviePreparedSpace,
  tag: (surface: IAutoMovieSurface) => Tag,
): (x: number, z: number) => ITopmostSurface<Tag> | null {
  const readers: readonly ISurfaceReader<Tag>[] = prepared.surfaces.map(
    ({
      surface,
      footprint,
    }: IAutoMoviePreparedSurface): ISurfaceReader<Tag> => ({
      surface,
      tag: tag(surface),
      contains: AutoMovieEngineSpace.prepareFootprintContains(footprint),
      height: prepareSurfaceGround(surface),
    }),
  );
  return (x: number, z: number): ITopmostSurface<Tag> | null => {
    let best: ISurfaceReader<Tag> | null = null;
    let bestHeight: number = -Infinity;
    for (const reader of readers) {
      if (!reader.contains(x, z)) continue;
      const height: number = reader.height(x, z);
      if (height > bestHeight) {
        best = reader;
        bestHeight = height;
      }
    }
    return best === null
      ? null
      : { surface: best.surface, tag: best.tag, height: bestHeight };
  };
}

/*
 * An admitted simple ring is convex when every nonzero turn follows its
 * winding.
 */
function isConvexRing(ring: IAutoMovieFootprintRing): boolean {
  for (let index: number = 0; index < ring.plan.length; ++index) {
    const turn: number = planarCross(
      ring.plan[index]!,
      ring.plan[(index + 1) % ring.plan.length]!,
      ring.plan[(index + 2) % ring.plan.length]!,
    );
    if (ring.doubleArea > 0 ? turn < 0 : turn > 0) return false;
  }
  return true;
}

/*
 * One ring edge crossing a slab, kept with the edge that produced it.
 */
interface ISlabCrossing {
  /*
   * Plan `z` where the edge crosses the slab's own mid-abscissa.
   */
  z: number;

  /*
   * The crossing edge's start, in world XZ.
   */
  from: IAutoMovieVector3;

  /*
   * The crossing edge's end, in world XZ.
   */
  to: IAutoMovieVector3;
}

/*
 * Decompose a region into trapezoids by sweeping vertical slabs.
 *
 * No vertex falls strictly inside a slab, so every edge that crosses the slab's
 * midline spans the whole slab, and the band between two consecutive crossings
 * is bounded left and right by those two edges alone. Sorting the crossings by
 * `z` and taking them in pairs is the even-odd rule, which is why a hole needs
 * no separate treatment: its two rims are simply the crossings that close one
 * band and open the next.
 */
function slabPieces(footprint: IAutoMovieFootprint): IAutoMovieVector3[][] {
  const rings: IAutoMovieFootprintRing[] = [
    footprint.outer,
    ...footprint.holes,
  ];
  const cuts: number[] = rings
    .flatMap((ring: IAutoMovieFootprintRing): number[] =>
      ring.points.map((point: IAutoMovieVector3): number => point.x),
    )
    .sort((left: number, right: number): number => left - right)
    .filter(
      (x: number, at: number, sorted: readonly number[]): boolean =>
        at === 0 || x !== sorted[at - 1],
    );
  const pieces: IAutoMovieVector3[][] = [];
  for (let index: number = 0; index + 1 < cuts.length; ++index) {
    const left: number = cuts[index]!;
    const right: number = cuts[index + 1]!;
    if (right <= left) continue;
    const middle: number = left / 2 + right / 2;
    const crossings: ISlabCrossing[] = [];
    for (const ring of rings)
      for (let edge: number = 0; edge < ring.points.length; ++edge) {
        const from: IAutoMovieVector3 = ring.points[edge]!;
        const to: IAutoMovieVector3 =
          ring.points[(edge + 1) % ring.points.length]!;
        if (Math.min(from.x, to.x) >= middle) continue;
        if (Math.max(from.x, to.x) <= middle) continue;
        crossings.push({ z: edgeZAt(from, to, middle), from, to });
      }
    crossings.sort((a: ISlabCrossing, b: ISlabCrossing): number => a.z - b.z);
    for (let pair: number = 0; pair + 1 < crossings.length; pair += 2) {
      const piece: IAutoMovieVector3[] = slabPiece(
        crossings[pair]!,
        crossings[pair + 1]!,
        left,
        right,
      );
      if (piece.length >= 3) pieces.push(piece);
    }
  }
  return pieces;
}

/*
 * Plan z of the edge from its first point to its second at abscissa x, which it
 * spans.
 */
function edgeZAt(
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
  x: number,
): number {
  return x === from.x
    ? from.z
    : x === to.x
      ? to.z
      : from.z + ((x - from.x) / (to.x - from.x)) * (to.z - from.z);
}

/*
 * The trapezoid between two crossings over one slab, wound positively.
 *
 * Either vertical side collapses when the two edges meet at that abscissa (the
 * apex of a triangle), so the duplicated corner is dropped rather than emitted
 * as a zero-length edge no consumer could clip against. A band that collapses
 * at both ends encloses nothing and comes back as the two points it is, which
 * the sweep drops.
 */
function slabPiece(
  lower: ISlabCrossing,
  upper: ISlabCrossing,
  left: number,
  right: number,
): IAutoMovieVector3[] {
  const lowerLeft: ISlabPieceLowerLeft = {
    x: left,
    y: 0,
    z: edgeZAt(lower.from, lower.to, left),
  };
  const lowerRight: ISlabPieceLowerRight = {
    x: right,
    y: 0,
    z: edgeZAt(lower.from, lower.to, right),
  };
  const upperRight: ISlabPieceUpperRight = {
    x: right,
    y: 0,
    z: edgeZAt(upper.from, upper.to, right),
  };
  const upperLeft: ISlabPieceUpperLeft = {
    x: left,
    y: 0,
    z: edgeZAt(upper.from, upper.to, left),
  };
  const piece: IAutoMovieVector3[] = [lowerLeft, lowerRight];
  if (upperRight.z !== lowerRight.z) piece.push(upperRight);
  if (upperLeft.z !== lowerLeft.z) piece.push(upperLeft);
  return piece;
}

interface ISlabPieceLowerLeft {
  x: number;
  y: number;
  z: number;
}

interface ISlabPieceLowerRight {
  x: number;
  y: number;
  z: number;
}

interface ISlabPieceUpperRight {
  x: number;
  y: number;
  z: number;
}

interface ISlabPieceUpperLeft {
  x: number;
  y: number;
  z: number;
}

interface IFootprintInteriorPointSum {
  x: number;
  z: number;
}

interface IFootprintRingPlacementProbe {
  x: number;
  y: number;
  z: number;
}
