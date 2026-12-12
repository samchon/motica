import {
  AutoMovieEngineGeometry,
  AutoMovieEngineMotionBound,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3 as vector,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMovieMeshQueryBudget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePropBox,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_KEY_FINEST } from "../action-preparation/HUMAN_KEY_FINEST";
import { prepareBone as humanHandPrepareBone } from "../hand-placement/human-hand/prepareBone";
import type { IHumanTravel } from "../prepared-motion-travel/IHumanTravel";
import { prepareTravelHumanBone } from "../prepared-motion-travel/prepareTravelHumanBone";
import type { IHumanGloveMaterialKey } from "./IHumanGloveMaterialKey";
import type { IHumanGloveProbe } from "./IHumanGloveProbe";
import { capGloveStallEntrance } from "./capGloveStallEntrance";
import { DIGITS } from "./prepare-human-glove-stalls/DIGITS";
import type { IProps } from "./prepare-human-glove-stalls/IProps";
import type { IStall } from "./prepare-human-glove-stalls/IStall";
import type { IStallPassage } from "./prepare-human-glove-stalls/IStallPassage";
import { gap } from "./prepare-human-glove-stalls/gap";
import { mesh } from "./prepare-human-glove-stalls/mesh";
import { refuse } from "./prepare-human-glove-stalls/refuse";
import { prepareHumanGloveJointBounds } from "./prepareHumanGloveJointBounds";

/**
 * Bind the closed ends of five named glove stalls and certify their passage.
 *
 * Each directed seam selects one manifold cloth patch. Reversing a triangulated
 * entrance caps the patch for winding tests. FCL's conservative advancement
 * accepts a separation that exceeds the summed travel of both sides, refining
 * only unresolved spans of the already prepared motion.
 *
 * @see https://github.com/flexible-collision-library/fcl/blob/ae86ecde788086110f8a4cea54ae1949df8a21d3/include/fcl/narrowphase/detail/traversal/distance/shape_conservative_advancement_traversal_node-inl.h#L75-L95
 */
export function prepareHumanGloveStalls({
  stalls, side, body, indices, clearance, samples, probes, place, palm, axis, offset, clear,
}: IProps): IAutoMovieResult<IStallPassage, IAutoMovieMotionError, null> {
  const selected: Set<number> = new Set();
  const bone = humanHandPrepareBone(side);
  const pockets: IStall[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const digit of DIGITS) {
    const seam: readonly number[] = stalls[digit];
    if (seam.some((vertex): boolean => clearance[vertex] === undefined)) {
      errors.push(refuse(digit, "an entrance vertex is outside the indexed cloth", offset + clear));
      continue;
    }
    const points: readonly IAutoMovieVector3[] = seam.map((vertex) => clearance[vertex]!);
    const point: IAutoMovieVector3 | undefined = points.length === 0
      ? undefined
      : vector.mean(points);
    const patch: ReturnType<typeof AutoMovieEngineGeometry.selectTriangleRegion> = AutoMovieEngineGeometry.selectTriangleRegion({ indices, boundary: seam });
    warnings.push(...locate(patch.warnings ?? [], digit, clear, point));
    if (!patch.success) {
      errors.push(...locate(patch.errors, digit, clear, point));
      continue;
    }
    const faces: NonNullable<typeof patch.value> = patch.value;
    if (faces.some((face): boolean => selected.has(face))) {
      errors.push(refuse(digit, "the stall reuses another digit's cloth patch", offset + clear, point));
      continue;
    }
    const surface: number[] = faces.flatMap((face): number[] =>
      indices.slice(3 * face, 3 * face + 3));
    const opening: ReturnType<typeof capGloveStallEntrance> = capGloveStallEntrance(seam, points);
    warnings.push(...locate(opening.warnings ?? [], digit, clear, point));
    if (!opening.success) {
      errors.push(...locate(opening.errors, digit, clear, point));
      continue;
    }
    const cap: NonNullable<typeof opening.value> = opening.value;
    const distal: AutoMovieHumanoidBone = bone(`${digit}Tip`);
    const solids: IHumanGloveProbe[] = probes.filter((probe): boolean => probe.bone === distal);
    if (solids.length === 0) {
      errors.push(refuse(digit, "the named digit needs a distal collision solid", offset + clear, point));
      continue;
    }
    for (const face of faces) selected.add(face);
    pockets.push({ digit, bone: distal, surface, cap, solids, near: furthest(cap), far: furthest(surface) });

    function furthest(triangles: readonly number[]): number {
      let depth: number = -Infinity;
      for (const vertex of triangles)
        depth = Math.max(depth, vector.dot(vector.subtract(clearance[vertex]!, palm), axis));
      return depth;
    }
  }
  const findings: { warnings?: typeof warnings } = warnings.length === 0 ? {} : { warnings };
  if (errors.length !== 0) return { success: false, value: null, errors, ...findings };
  const entrances = new Map(
    pockets.map(({ bone, cap }) => [bone, cap] as const),
  );
  const passage: IStallPassage = {
    depth(place, minimum): number | undefined {
      let near: number = minimum;
      let far: number = Infinity;
      for (const stall of pockets) {
        // Reorient the actual bounds through the world-to-cuff frame supplied by
        // the caller. The wider cap/closed end bound proposes a depth only.
        for (const probe of stall.solids) {
          const reach: IAutoMoviePropBox = probe.bounds(place(probe));
          near = Math.max(near, stall.near + gap - reach.min.z);
          far = Math.min(far, stall.far - gap - reach.max.z);
        }
      }
      return near <= far ? near + (far - near) / 2 : undefined;
    },
    admitClear(final, time): readonly IAutoMovieMotionError[] | undefined {
      const clearPositions: number[] = clearance.flatMap(vector.toTuple);
      const budget: IAutoMovieMeshQueryBudget = { remaining: Number.MAX_SAFE_INTEGER };
      // Every probe's bone frame comes from one placement of the final posture.
      const frames: IAutoMovieRigidTransform[] = place(final);
      for (const stall of pockets) {
        const cavity: IAutoMovieMesh = mesh(clearPositions, [...stall.surface, ...stall.cap]);
        const separates = AutoMovieEngineGeometry.createMeshSeparationQuery(cavity);
        if (!separates.success) return locate(separates.errors, stall.digit, time, palm);
        const winding: ReturnType<typeof AutoMovieEngineGeometry.createMeshWindingQuery> = AutoMovieEngineGeometry.createMeshWindingQuery(cavity);
        for (const probe of stall.solids) {
          const placed = AutoMovieEngineRigidTransform.preparePoint(
            AutoMovieEngineRigidTransform.prepareCompose(frames[probe.slot]!)(probe.local),
          );
          const centre = placed(vector.mean(probe.corners));
          if (winding(vector.toTuple(centre)).inside) {
            const gapAt: ReturnType<NonNullable<ReturnType<typeof AutoMovieEngineGeometry.createMeshSeparationQuery>["value"]>["separated"]> = separates.value.separated(probe.corners.map(placed), { clearance: gap, budget });
            if (!gapAt.success) return locate(gapAt.errors, stall.digit, time, centre);
            if (gapAt.value.certified) continue;
          }
          return [refuse(stall.digit, "the displayed distal solid misses its named stall at clear", offset + time, centre)];
        }
      }
      return undefined;
    },
    certifyPassage(tracks, read, clear): readonly IAutoMovieMotionError[] | undefined {
      const ranges = prepareHumanGloveJointBounds(body, tracks);
      const travellers = new Map<AutoMovieHumanoidBone, ReturnType<typeof prepareTravelHumanBone>>();
      for (const { bone } of probes)
        if (!travellers.has(bone))
          travellers.set(bone, prepareTravelHumanBone(body, tracks, [], bone));
      const budget: IAutoMovieMeshQueryBudget = { remaining: Number.MAX_SAFE_INTEGER };
      const vertexCount: number = clearance.length;
      const prepareCloth = AutoMovieEngineGeometry.prepareMeshSeparationQuery(
        vertexCount,
        indices,
      );
      if (!prepareCloth.success) {
        const time: number = samples[0]?.time ?? clear;
        return locate(prepareCloth.errors, time, time);
      }
      const bindCloth: NonNullable<typeof prepareCloth.value> = prepareCloth.value;
      const prepareCaps = new Map<
        AutoMovieHumanoidBone,
        ReturnType<typeof AutoMovieEngineGeometry.prepareMeshSeparationQuery>
      >();
      let stationary: ReturnType<typeof prepareSurfaces> | undefined;
      for (let index: number = 1; index < samples.length; ++index) {
        const first: IHumanGloveMaterialKey = samples[index - 1]!;
        const last: IHumanGloveMaterialKey = samples[index]!;
        let cloth: number = 0;
        for (const [i, point] of first.points.entries())
          cloth = Math.max(cloth, vector.distance(point, last.points[i]!));
        if (cloth !== 0) stationary = undefined;
        let start: number = first.time;
        while (start < last.time) {
          let surfaces: ReturnType<typeof prepareSurfaces>;
          if (cloth === 0)
            surfaces = stationary ??= prepareSurfaces(
              first.points.flatMap(vector.toTuple),
            );
          else {
            const fraction: number = (start - first.time) / (last.time - first.time);
            surfaces = prepareSurfaces(first.points.flatMap((point, i) =>
              vector.toTuple(vector.prepareLerp(point, last.points[i]!)(fraction)),
            ));
          }
          if (!surfaces.cloth.success) return locate(surfaces.cloth.errors, start, start);
          const posture: IAutoMovieMotionHumanPosture = read(start);
          // One placement gives every probe's bone frame at this second.
          const frames: IAutoMovieRigidTransform[] = place(posture);
          const vertices: readonly IAutoMovieVector3[][] = probes.map(
            (probe): IAutoMovieVector3[] =>
              probe.corners.map(
                AutoMovieEngineRigidTransform.preparePoint(
                  AutoMovieEngineRigidTransform.prepareCompose(frames[probe.slot]!)(
                    probe.local,
                  ),
                ),
              ),
          );
          let end: number = last.time;
          for (;;) {
            const withinRange: boolean = ranges(start, end);
            if (withinRange) {
              const drift: number = cloth * ((end - start) / (last.time - first.time));
              const travel = new Map<AutoMovieHumanoidBone, IHumanTravel>();
              let clears: boolean = true;
              for (const [i, probe] of probes.entries()) {
                let move: IHumanTravel | undefined = travel.get(probe.bone);
                if (move === undefined) {
                  move = travellers.get(probe.bone)!({ posture, start, end });
                  travel.set(probe.bone, move);
                }
                const clearance: number | undefined = AutoMovieEngineMotionBound.chainSpeed(
                  gap, [1, 1, move.turn], [drift, move.place, probe.lever],
                );
                if (clearance !== undefined) {
                  const options = { clearance, budget };
                  const separated: ReturnType<NonNullable<ReturnType<typeof AutoMovieEngineGeometry.createMeshSeparationQuery>["value"]>["separated"]> = surfaces.cloth.value.separated(vertices[i]!, options);
                  if (!separated.success)
                    return locate(separated.errors, start, start, vector.mean(vertices[i]!));
                  if (separated.value.certified) {
                    const entrance: ReturnType<typeof surfaces.entrance> | undefined = start < clear ? undefined : surfaces.entrance(probe.bone);
                    if (entrance?.success === false)
                      return locate(entrance.errors, start, start, vector.mean(vertices[i]!));
                    const cleared: ReturnType<NonNullable<ReturnType<typeof AutoMovieEngineGeometry.createMeshSeparationQuery>["value"]>["separated"]> | undefined = entrance?.value.separated(vertices[i]!, options);
                    if (cleared?.success === false)
                      return locate(cleared.errors, start, start, vector.mean(vertices[i]!));
                    if (cleared === undefined || cleared.value.certified) continue;
                  }
                  if (clearance - gap > gap) {
                    clears = false;
                    break;
                  }
                }
                // Further refinement below the film's spatial resolution cannot admit this span.
                return [refuse(start, "the displayed glove passage lacks certified clearance", offset + start, vector.mean(vertices[i]!))];
              }
              if (clears) break;
            }
            const split: number = start + (end - start) / 2;
            if (split <= start || split >= end ||
              (!withinRange && end - start <= Math.min(HUMAN_KEY_FINEST, last.time - first.time) / 2))
              return [refuse(start, withinRange
                ? "the displayed glove passage lacks certified clearance"
                : "the glove passage could not keep its prepared joints within the displayed range", offset + start)];
            end = split;
          }
          start = end;
        }
      }

      /** Bind moving positions while retaining each surface's index order. */
      function prepareSurfaces(positions: number[]): {
        cloth: ReturnType<typeof AutoMovieEngineGeometry.createMeshSeparationQuery>;
        entrance: (bone: AutoMovieHumanoidBone) => ReturnType<typeof AutoMovieEngineGeometry.createMeshSeparationQuery> | undefined;
      } {
        const cloth: ReturnType<typeof bindCloth> = bindCloth(positions);
        const caps: Map<AutoMovieHumanoidBone, ReturnType<typeof AutoMovieEngineGeometry.createMeshSeparationQuery>> = new Map<AutoMovieHumanoidBone, ReturnType<typeof AutoMovieEngineGeometry.createMeshSeparationQuery>>();
        return {
          cloth,
          entrance(bone) {
            const cap: readonly number[] | undefined = entrances.get(bone);
            if (cap === undefined) return undefined;
            const existing: ReturnType<typeof caps.get> = caps.get(bone);
            if (existing !== undefined) return existing;
            let prepare = prepareCaps.get(bone);
            if (prepare === undefined) {
              prepare = AutoMovieEngineGeometry.prepareMeshSeparationQuery(vertexCount, cap);
              prepareCaps.set(bone, prepare);
            }
            if (!prepare.success) return prepare;
            const query: ReturnType<typeof AutoMovieEngineGeometry.createMeshSeparationQuery> = prepare.value(positions);
            caps.set(bone, query);
            return query;
          },
        };
      }
      return undefined;
    },
  };
  return { success: true, value: passage, ...findings };

  function locate(
    findings: readonly (IAutoMovieGeometryError | IAutoMovieMotionError)[],
    value: string | number,
    localTime: number,
    point?: IAutoMovieVector3,
  ): readonly IAutoMovieMotionError[] {
    return findings.map((source) => ({
      ...refuse(value, source.reason, offset + localTime, point),
      severity: source.severity,
      source,
    }));
  }
}
