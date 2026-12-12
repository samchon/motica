import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_SURFACE_PROBE } from "../../arm-contact/surface/HUMAN_ARM_SURFACE_PROBE";
import { prepareEncodeHumanArm } from "../../arm-placement/prepareEncodeHumanArm";
import { preparePlaceHumanArm } from "../../arm-placement/preparePlaceHumanArm";
import {
  prepareHumanArmColliderReaders,
  readHumanArmShapeSegment,
} from "../../arm-shape/HumanArmShapes";
import { HUMAN_ARM_TRAJECTORY_DEPTH } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_DEPTH";
import { reference as autoMovieMotionHumanAuditTangleModelReference } from "../../body-kinematics/auto-movie-motion-human-audit-tangle-model/reference";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IRest as IHumanArmTrajectoryModelRest } from "../human-arm-trajectory-model/IRest";
import type { Segment as HumanArmTrajectoryModelSegment } from "../human-arm-trajectory-model/Segment";
import type { IHumanArmTrajectoryContextProblem } from "../kinematics/IHumanArmTrajectoryContextProblem";
import type { IHumanArmTrajectoryWaypoint } from "../kinematics/IHumanArmTrajectoryWaypoint";
import type { IHumanArmTrajectoryAllowancesReaders } from "./IHumanArmTrajectoryAllowancesReaders";
import type { IHumanArmTrajectoryAllowancesScope } from "./IHumanArmTrajectoryAllowancesScope";

/**
 * The pair readers of an arms' trajectory context
 * (`HumanArmTrajectoryModel.IContext`): each probe's and corner's allowance
 * against each shape, the declared rests and the grasp both hands share, read
 * from the context's problem, setups, audit model, waypoints, frames and
 * sites.
 *
 * Every allowance is computed here, once, for every pair the readers can be
 * asked at each waypoint (each probe of the arm against each shape of its frame
 * and each collider of the other arm, each body corner of the frame against
 * each of the arm's own colliders, and each grasping segment's depth where a
 * shared grasp closes or parts), and held in flat arrays indexed by the pair; a
 * reader only indexes them.
 * Parameter scope: What the context built the readers from.
 * Returns: The readers.
 */
export function HumanArmTrajectoryAllowances(
  scope: IHumanArmTrajectoryAllowancesScope,
): IHumanArmTrajectoryAllowancesReaders {
  const {
    problem,
    setups,
    model,
    points,
    frames,
    sites,
  }: IHumanArmTrajectoryAllowancesScope = scope;
  const anyRests: boolean = problem.arms.some(
    (arm: Arm): boolean => (arm.rests ?? []).length !== 0,
  );
  const skin: number = HUMAN_ARM_TRAJECTORY_DEPTH;
  const allSkin: readonly number[] = [skin, skin, skin];
  const forearmRests: readonly number[] = [skin, 0, skin];

  // Whether each arm declares a rest of a segment on a bone (`IRest`).
  const rests: readonly ReturnType<typeof prepareRests>[] = problem.arms.map(
    (arm: Arm): ReturnType<typeof prepareRests> =>
      prepareRests(arm.rests ?? []),
  );

  // A declared rest, on the hold: a segment of one arm lying on a bone. A
  // contact is one pair whichever way it is read, so a rest an arm
  // declares on the other arm's segment admits that segment's probes in
  // the first arm too, as the audit reads the deeper of the two.
  function declares(a: number, own: number, bone: string): boolean {
    if (rests[a]!(own, bone)) return true;
    const b: number = problem.arms.findIndex(
      (arm: Arm): boolean =>
        bone.startsWith(arm.side) && arm !== problem.arms[a],
    );
    if (b < 0) return false;
    const theirs: number = bone.endsWith("UpperArm")
      ? 0
      : bone.endsWith("LowerArm")
        ? 1
        : 2;
    return rests[b]!(theirs, boneOf(problem.arms[a]!.side, SEGMENTS[own]!));
  }
  function declared(a: number, k: number, own: number, bone: string): boolean {
    return (
      anyRests && sites[a]![k] !== undefined && declares(a, own, bone)
    );
  }

  // A body corner inside one of the arm's own colliders: the audit reads
  // every pair both ways, so own-body corners keep their reference depth
  // in the arm's segments as the arm's keep theirs in the body. External
  // frame parts lie beyond the body's model and keep no reference depth.
  const lying: IHumanArmTrajectoryModelContext["lying"] = (
    a: number,
    k: number,
    own: HumanArmTrajectoryModelSegment,
    bone: string,
  ): boolean =>
    sites[a]![k] !== undefined && rests[a]!(segmentIndex(own), bone);

  // A declared rest is a resting contact: no deeper than where the
  // segments meet (the audit's reference depth of the pair), and drawn to
  // it by the objective; any other pair may lie `DEPTH` deeper, the skin
  // the audit allows. The segments the goal lays the hand on (the frame's
  // resting parts) are read by the hand as any other pair, since the
  // audit reads them so, and by its forearm at contact depth, read both
  // ways: a hand closed on a partner's wrist or on a weapon the partner
  // holds lays its forearm over the gripped hand, as a two-handed pistol
  // grab's redirecting forearm lies over the gun hand. An own collider's
  // corner keeps the tangle audit's reference depth in that segment; an
  // external collider has no own-body reference.
  function give(still: boolean): number {
    return still ? 0 : HUMAN_ARM_TRAJECTORY_DEPTH;
  }

  const modelPartsLength: number = model.parts.length;
  const modelBaseline: readonly Float64Array[] = model.baseline;

  // A probe belongs to the same arm segment against every collider at this
  // waypoint. Resolve its segment once for both pair tables, reusing identical
  // layouts across consecutive waypoints.
  const waypointCount: number = points.length;
  const armCount: number = problem.arms.length;
  const probeSegments: Uint8Array[][] = new Array<Uint8Array[]>(waypointCount);
  for (let k: number = 0; k < waypointCount; ++k) {
    const pointFrames: readonly IAutoMovieMotionHumanArmGeometry.IFrame[] =
      points[k]!.frames;
    const row: Uint8Array[] = new Array<Uint8Array>(armCount);
    for (let a: number = 0; a < armCount; ++a) {
      const frame: IAutoMovieMotionHumanArmGeometry.IFrame = pointFrames[a]!;
      if (
        k > 0 &&
        sameSurfaceOwners(points[k - 1]!.frames[a]!.surface, frame.surface)
      ) {
        row[a] = probeSegments[k - 1]![a]!;
        continue;
      }
      const segments: Uint8Array = new Uint8Array(
        HUMAN_ARM_SURFACE_PROBE + frame.surface.length,
      );
      for (let probe: number = 0; probe < segments.length; ++probe)
        segments[probe] = segmentIndex(readHumanArmShapeSegment(frame, probe));
      row[a] = segments;
    }
    probeSegments[k] = row;
  }
  const rested: IHumanArmTrajectoryModelContext["rested"] = (
    a: number,
    k: number,
    probe: number,
    bone: string,
  ): boolean => declared(a, k, probeSegments[k]![a]![probe]!, bone);

  // Each probe against each shape of its frame, by `probe * shapes +
  // shape`. Only the collider probes are read against the shapes (the
  // pairs and their sweeps, `HumanArmTrajectoryPairs.deepest`,
  // `HumanArmTrajectorySweep.links`); an axis sphere's entry keeps the skin
  // and no reader asks for it.
  const allowedTable: Float64Array[][] = new Array<Float64Array[]>(
    waypointCount,
  );
  const allowedStrides: Int32Array[] = new Array<Int32Array>(waypointCount);
  for (let k: number = 0; k < waypointCount; ++k) {
    const pointFrames: readonly IAutoMovieMotionHumanArmGeometry.IFrame[] =
      points[k]!.frames;
    const row: Float64Array[] = new Array<Float64Array>(armCount);
    const strides: Int32Array = new Int32Array(armCount);
    for (let a: number = 0; a < armCount; ++a) {
      const frame: IAutoMovieMotionHumanArmGeometry.IFrame = pointFrames[a]!;
      const shapes: number = frame.shapes.length;
      strides[a] = shapes;
      if (
        !anyRests &&
        k > 0 &&
        sameAllowedLayout(points[k - 1]!.frames[a]!, frame)
      ) {
        row[a] = allowedTable[k - 1]![a]!;
        continue;
      }
      const segments: Uint8Array = probeSegments[k]![a]!;
      const probeCount: number = segments.length;
      const surface: IAutoMovieMotionHumanArmGeometry.IFrame["surface"] =
        frame.surface;
      const out: Float64Array = new Float64Array(probeCount * shapes).fill(
        -skin,
      );
      const readDeclared: boolean = anyRests && sites[a]![k] !== undefined;
      for (let shape: number = 0; shape < shapes; ++shape) {
        const s: IAutoMovieMotionHumanArmGeometry.IShape = frame.shapes[shape]!;
        const lower: boolean = restsOn(frame, s.part);
        const kept: readonly number[] = readDeclared
          ? [
              give(declared(a, k, 0, s.bone)),
              give(declared(a, k, 1, s.bone) || lower),
              give(declared(a, k, 2, s.bone)),
            ]
          : lower
            ? forearmRests
            : allSkin;
        const body: boolean = s.part >= 0 && s.part < modelPartsLength;
        // External corners have no reference depth: without a rest,
        // their collider probes keep the initial skin.
        if (!body && kept === allSkin) continue;
        const k0: number = kept[0]!;
        const k1: number = kept[1]!;
        const k2: number = kept[2]!;
        if (!body) {
          for (
            let probe: number = HUMAN_ARM_SURFACE_PROBE;
            probe < probeCount;
            ++probe
          ) {
            const seg: number = segments[probe]!;
            out[probe * shapes + shape] =
              0 - (seg === 0 ? k0 : seg === 1 ? k1 : k2);
          }
          continue;
        }
        const sPart: number = s.part;
        let cachedSegment: number = -1;
        let cachedRef: Float64Array | undefined;
        for (
          let probe: number = HUMAN_ARM_SURFACE_PROBE;
          probe < probeCount;
          ++probe
        ) {
          const entry: IAutoMovieMotionHumanArmGeometry.IFrameProbe =
            surface[probe - HUMAN_ARM_SURFACE_PROBE]!;
          let refDepth: number = 0;
          if (entry.segment < modelPartsLength) {
            if (entry.segment !== cachedSegment) {
              cachedSegment = entry.segment;
              cachedRef = modelBaseline[cachedSegment * modelPartsLength + sPart];
            }
            refDepth = -cachedRef![entry.corner]!;
          }
          const seg: number = segments[probe]!;
          out[probe * shapes + shape] =
            refDepth - (seg === 0 ? k0 : seg === 1 ? k1 : k2);
        }
      }
      row[a] = out;
    }
    allowedTable[k] = row;
    allowedStrides[k] = strides;
  }
  const allowed: IHumanArmTrajectoryModelContext["allowed"] = (
    a: number,
    k: number,
    probe: number,
    shape: number,
  ): number =>
    allowedTable[k]![a]![probe * allowedStrides[k]![a]! + shape]!;

  // Each probe of one arm against each collider of the other, both at
  // rest, by `probe * colliders + collider`.
  const betweenTable: Float64Array[][] = new Array<Float64Array[]>(
    waypointCount,
  );
  const betweenStrides: Int32Array[] = new Array<Int32Array>(waypointCount);
  for (let k: number = 0; k < waypointCount; ++k) {
    const point: IHumanArmTrajectoryWaypoint = points[k]!;
    const row: Float64Array[] = new Array<Float64Array>(armCount);
    const strides: Int32Array = new Int32Array(armCount);
    for (let a: number = 0; a < armCount; ++a) {
      const frame: IAutoMovieMotionHumanArmGeometry.IFrame = point.frames[a]!;
      const theirs: IAutoMovieMotionHumanArmGeometry.IShape[] =
        point.colliders[1 - a] ?? [];
      const theirsLength: number = theirs.length;
      strides[a] = theirsLength;
      if (
        !anyRests &&
        k > 0 &&
        sameBetweenLayout(
          points[k - 1]!.frames[a]!.surface,
          frame.surface,
          points[k - 1]!.colliders[1 - a] ?? [],
          theirs,
        )
      ) {
        row[a] = betweenTable[k - 1]![a]!;
        continue;
      }
      const segments: Uint8Array = probeSegments[k]![a]!;
      const probeCount: number = segments.length;
      const surface: IAutoMovieMotionHumanArmGeometry.IFrame["surface"] =
        frame.surface;
      const out: Float64Array = new Float64Array(probeCount * theirsLength);
      const readDeclared: boolean = anyRests && sites[a]![k] !== undefined;
      for (let shape: number = 0; shape < theirsLength; ++shape) {
        const s: IAutoMovieMotionHumanArmGeometry.IShape = theirs[shape]!;
        const kept: readonly number[] = readDeclared
          ? [
              give(declared(a, k, 0, s.bone)),
              give(declared(a, k, 1, s.bone)),
              give(declared(a, k, 2, s.bone)),
            ]
          : allSkin;
        const k0: number = kept[0]!;
        const k1: number = kept[1]!;
        const k2: number = kept[2]!;
        const sPart: number = s.part;
        const inModel: boolean = sPart < modelPartsLength;
        let cachedSegment: number = -1;
        let cachedRef: Float64Array | undefined;
        // Only the collider probes are read against the other arm
        // (`HumanArmTrajectoryOverlap.crossing`).
        for (
          let probe: number = HUMAN_ARM_SURFACE_PROBE;
          probe < probeCount;
          ++probe
        ) {
          const entry: IAutoMovieMotionHumanArmGeometry.IFrameProbe =
            surface[probe - HUMAN_ARM_SURFACE_PROBE]!;
          let refDepth: number = 0;
          if (inModel && entry.segment < modelPartsLength) {
            if (entry.segment !== cachedSegment) {
              cachedSegment = entry.segment;
              cachedRef = modelBaseline[cachedSegment * modelPartsLength + sPart];
            }
            refDepth = -cachedRef![entry.corner]!;
          }
          const seg: number = segments[probe]!;
          out[probe * theirsLength + shape] =
            refDepth - (seg === 0 ? k0 : seg === 1 ? k1 : k2);
        }
      }
      row[a] = out;
    }
    betweenTable[k] = row;
    betweenStrides[k] = strides;
  }
  const between: IHumanArmTrajectoryModelContext["between"] = (
    a: number,
    k: number,
    probe: number,
    shape: number,
  ): number =>
    betweenTable[k]![a]![probe * betweenStrides[k]![a]! + shape]!;

  // Each body corner of the frame inside each of the arm's own collider
  // shapes, one entry per shape of each collider, by `shape * corners +
  // corner`, one table per arm and waypoint.
  const insideTable: Float64Array[][] = new Array<Float64Array[]>(
    frames.length,
  );
  const insideStrides: Int32Array[] = new Array<Int32Array>(frames.length);
  for (let a: number = 0; a < frames.length; ++a) {
    const armFrames: readonly IAutoMovieMotionHumanArmGeometry.IFrame[] =
      frames[a]!;
    const tables: Float64Array[] = new Array<Float64Array>(armFrames.length);
    const strides: Int32Array = new Int32Array(armFrames.length);
    for (let k: number = 0; k < armFrames.length; ++k) {
      const frame: IAutoMovieMotionHumanArmGeometry.IFrame = armFrames[k]!;
      const corners: number = frame.body.length;
      strides[k] = corners;
      // Without authored rests, these depths use the neutral model and
      // the ordered corner/collider owners. The posed points may move.
      if (!anyRests && k > 0 && sameInsideLayout(armFrames[k - 1]!, frame)) {
        tables[k] = tables[k - 1]!;
        continue;
      }
      let shapes: number = 0;
      for (let cIdx: number = 0; cIdx < frame.colliders.length; ++cIdx)
        shapes += frame.colliders[cIdx]!.shapes.length;
      const out: Float64Array = new Float64Array(shapes * corners);
      let offset: number = 0;
      // Each segment's skin at each corner, where it is not the same at all.
      const skins: (readonly number[] | undefined)[] = [
        undefined,
        undefined,
        undefined,
      ];
      for (let s: number = 0; s < 3; ++s) {
        if (anyRests || (s === 1 && frame.resting.length !== 0)) {
          const own: HumanArmTrajectoryModelSegment = SEGMENTS[s]!;
          const rowSkins: number[] = new Array<number>(corners);
          for (let i: number = 0; i < corners; ++i) {
            const bodyEntry: IAutoMovieMotionHumanArmGeometry.IFrame["body"][number] =
              frame.body[i]!;
            rowSkins[i] = give(
              lying(a, k, own, bodyEntry.bone) ||
                (s === 1 && restsOn(frame, bodyEntry.part)),
            );
          }
          skins[s] = rowSkins;
        }
      }
      for (let cIdx: number = 0; cIdx < frame.colliders.length; ++cIdx) {
        const col: Collider = frame.colliders[cIdx]!;
        if (col.shapes.length === 0) continue;
        const slack: readonly number[] | undefined =
          skins[col.owner === "upper" ? 0 : col.owner === "lower" ? 1 : 2];
        const colInModel: boolean = col.part < modelPartsLength;
        for (let i: number = 0; i < corners; ++i) {
          const bodyEntry: IAutoMovieMotionHumanArmGeometry.IFrame["body"][number] =
            frame.body[i]!;
          out[offset + i] =
            (colInModel && bodyEntry.part < modelPartsLength
              ? -autoMovieMotionHumanAuditTangleModelReference(
                  model,
                  bodyEntry.part,
                  col.part,
                )[bodyEntry.corner]!
              : 0) - (slack?.[i] ?? skin);
        }
        // The baseline and resting allowance belong to the collider's
        // segment. Its shapes all read the same row.
        for (let shape: number = 1; shape < col.shapes.length; ++shape)
          out.copyWithin(offset + shape * corners, offset, offset + corners);
        offset += col.shapes.length * corners;
      }
      tables[k] = out;
    }
    insideTable[a] = tables;
    insideStrides[a] = strides;
  }
  const inside: IHumanArmTrajectoryModelContext["inside"] = (
    a: number,
    k: number,
    at: number,
    shape: number,
  ): number => insideTable[a]![k]![shape * insideStrides[a]![k]! + at]!;

  // A grasp both hands share: on the hold a pair of segments each arm
  // declares is the grasp's contact, not a collision; as the hands close
  // on the object and part from it the pair keeps its depth on the hold
  // by the ratio of the reach still made, down to the margin every pair
  // keeps at rest, so a parting hand leaves the other arm, never passes
  // through it. That depth is the grasping segment's deepest probe in the
  // other arm's shape with both arms at the goal's own solution (`guess`),
  // read at the waypoint's own base as the rest reference is; the solved
  // hold lies near, not on, the guess. It is read only at the waypoints a
  // grasp closes or parts at, for each segment an arm grasps with. A rest
  // one arm declares on a segment of the other (crossed arms' forearm over
  // the other forearm) is the same pair contact, kept by the ratio as the
  // arms close into it and part from it; on the hold it rests no deeper
  // than where the segments meet at the goal's own solution (the ratio's
  // whole depth, `IRest`). The film's existing soft depth bounds each fitted
  // overlap. A grasp without a fitted witness adds no depth.
  const grasping: boolean =
    problem.arms.length === 2 &&
    problem.arms.every((arm: Arm): boolean => (arm.grasp ?? []).length !== 0);
  // Whether each arm's segment grasps, by the segment.
  const grasps: readonly (readonly boolean[])[] = problem.arms.map(
    (arm: Arm): boolean[] => {
      const out: boolean[] = [false, false, false];
      for (const own of arm.grasp ?? []) out[segmentIndex(own)] = true;
      return out;
    },
  );
  // Whether arm `a`'s segment `own` rests on the other arm's `other`, as
  // either arm declares it, by `[a][own][other]`.
  const crossed: readonly (readonly (readonly boolean[])[])[] =
    problem.arms.map((mine: Arm, a: number): boolean[][] => {
      const theirs: Arm | undefined =
        problem.arms.length === 2 ? problem.arms[1 - a] : undefined;
      return SEGMENTS.map(
        (own: HumanArmTrajectoryModelSegment, s: number): boolean[] =>
          SEGMENTS.map(
            (other: HumanArmTrajectoryModelSegment, o: number): boolean =>
              theirs !== undefined &&
              (rests[a]!(s, boneOf(theirs.side, other)) ||
                rests[1 - a]!(o, boneOf(mine.side, own))),
          ),
      );
    });
  const crossing: boolean = crossed.some((arm): boolean =>
    arm.some((own): boolean => own.some(Boolean)),
  );
  const joining: boolean = grasping || crossing;
  // Whether each arm's segment meets the other arm by a shared grasp or a
  // declared cross-arm rest, by the segment.
  const meeting: readonly (readonly boolean[])[] = problem.arms.map(
    (_: Arm, a: number): boolean[] =>
      SEGMENTS.map(
        (_own: HumanArmTrajectoryModelSegment, s: number): boolean =>
          (grasping && grasps[a]![s]!) || crossed[a]![s]!.some(Boolean),
      ),
  );
  const holding: readonly boolean[] = problem.times.map(
    (_: number, k: number): boolean =>
      problem.arms.every((arm: Arm): boolean => arm.sites[k] !== undefined),
  );
  const ratios: readonly number[] = problem.times.map(
    (t: number, k: number): number =>
      joining && !holding[k]!
        ? Math.min(1, Math.max(0, problem.ratio?.(t) ?? 0))
        : 0,
  );
  const guessed: number[][] | undefined =
    joining &&
    problem.arms.every((arm: Arm): boolean => arm.guess !== undefined)
      ? problem.arms.map((arm: Arm, a: number): number[] =>
          prepareEncodeHumanArm(setups[a]!)(arm.guess!),
        )
      : undefined;
  const depths: (Float64Array | undefined)[][][] = problem.times.map(
    (_: number, k: number): (Float64Array | undefined)[][] => {
      if (
        guessed === undefined ||
        (ratios[k]! <= 0 && !(crossing && holding[k]!))
      )
        return [];
      const held: IAutoMovieMotionHumanArmGeometry.IPlaced[] = setups.map(
        (
          setup: IAutoMovieMotionHumanArmGeometry.ISetup,
          b: number,
        ): IAutoMovieMotionHumanArmGeometry.IPlaced =>
          preparePlaceHumanArm(setup)(frames[b]![k]!)(guessed[b]!),
      );
      return held.map(
        (
          ownArm: IAutoMovieMotionHumanArmGeometry.IPlaced,
          a: number,
        ): (Float64Array | undefined)[] => {
          const theirs: IAutoMovieMotionHumanArmGeometry.IShape[] =
            prepareHumanArmColliderReaders(frames[1 - a]![k]!)(held[1 - a]!);
          const distances: readonly AutoMovieEnginePhysics.SegmentDistance[] = theirs.map(
            ({ shape, pose }) => AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(pose),
          );
          return meeting[a]!.map((meets: boolean, own: number): Float64Array | undefined =>
            meets
              ? Float64Array.from(
                  distances,
                  (distance: AutoMovieEnginePhysics.SegmentDistance): number => {
                    let deepest: number = 0;
                    ownArm.probes.forEach(
                      (
                        [p, r]: readonly [IAutoMovieVector3, number],
                        probe: number,
                      ): void => {
                        if (
                          probe >= HUMAN_ARM_SURFACE_PROBE &&
                          probeSegments[k]![a]![probe] === own
                        )
                          deepest = Math.max(
                            deepest,
                            r - distance(p, p),
                          );
                      },
                    );
                    return deepest;
                  },
                )
              : undefined,
          );
        },
      );
    },
  );
  const grasped: IHumanArmTrajectoryModelContext["grasped"] = (
    a: number,
    k: number,
    own: HumanArmTrajectoryModelSegment,
    other: HumanArmTrajectoryModelSegment,
    shape: number,
  ): number | undefined => {
    const s: number = segmentIndex(own);
    const o: number = segmentIndex(other);
    const shared: boolean = grasping && grasps[a]![s]! && grasps[1 - a]![o]!;
    const restsHere: boolean = crossed[a]![s]![o]!;
    if (!shared && !restsHere) return undefined;
    if (holding[k]! && !restsHere) return 0;
    const depth: number = Math.min(skin, depths[k]![a]?.[s]?.[shape] ?? 0);
    return holding[k]! ? depth : ratios[k]! * depth;
  };

  return { rested, allowed, between, lying, inside, grasped };
}

/**
 * Whether an arm rests a segment on a bone, as its declared rests say.
 */
function prepareRests(
  rests: readonly IHumanArmTrajectoryModelRest[],
): (own: number, bone: string) => boolean {
  const [upper, lower, hand]: readonly IHumanArmTrajectoryModelRest[][] =
    SEGMENTS.map(
      (segment: HumanArmTrajectoryModelSegment) =>
        rests.filter(
          (rest: IHumanArmTrajectoryModelRest): boolean =>
            rest.part === segment,
        ),
    );
  return (own: number, bone: string): boolean =>
    (own === 0 ? upper : own === 1 ? lower : hand)!.some(
      (rest: IHumanArmTrajectoryModelRest): boolean => rest.on === bone,
    );
}

/**
 * Whether a frame's hand rests on a part.
 */
function restsOn(
  frame: IAutoMovieMotionHumanArmGeometry.IFrame,
  part: number,
): boolean {
  return frame.resting.some((resting: number): boolean => resting === part);
}

/** Whether two frames share the same arm-segment owners for every surface probe. */
function sameSurfaceOwners(
  prior: IAutoMovieMotionHumanArmGeometry.IFrame["surface"],
  current: IAutoMovieMotionHumanArmGeometry.IFrame["surface"],
): boolean {
  if (prior === current) return true;
  if (prior.length !== current.length) return false;
  for (let i: number = 0; i < current.length; ++i)
    if (prior[i]!.owner !== current[i]!.owner) return false;
  return true;
}

/** Whether two frames share identical surface probe segment/corner/owner layouts. */
function sameSurfaceLayout(
  prior: IAutoMovieMotionHumanArmGeometry.IFrame["surface"],
  current: IAutoMovieMotionHumanArmGeometry.IFrame["surface"],
): boolean {
  if (prior === current) return true;
  if (prior.length !== current.length) return false;
  for (let i: number = 0; i < current.length; ++i) {
    const a: IAutoMovieMotionHumanArmGeometry.IFrameProbe = prior[i]!;
    const b: IAutoMovieMotionHumanArmGeometry.IFrameProbe = current[i]!;
    if (a.owner !== b.owner || a.segment !== b.segment || a.corner !== b.corner)
      return false;
  }
  return true;
}

/** Whether two frames share the exact inputs to `allowedTable` when `!anyRests`. */
function sameAllowedLayout(
  prior: IAutoMovieMotionHumanArmGeometry.IFrame,
  frame: IAutoMovieMotionHumanArmGeometry.IFrame,
): boolean {
  if (!sameSurfaceLayout(prior.surface, frame.surface)) return false;
  if (prior.shapes.length !== frame.shapes.length) return false;
  if (prior.resting.length !== frame.resting.length) return false;
  for (let i: number = 0; i < frame.resting.length; ++i)
    if (prior.resting[i] !== frame.resting[i]) return false;
  for (let i: number = 0; i < frame.shapes.length; ++i)
    if (prior.shapes[i]!.part !== frame.shapes[i]!.part) return false;
  return true;
}

/** Whether two waypoints share the exact inputs to `betweenTable` when `!anyRests`. */
function sameBetweenLayout(
  priorSurface: IAutoMovieMotionHumanArmGeometry.IFrame["surface"],
  surface: IAutoMovieMotionHumanArmGeometry.IFrame["surface"],
  priorTheirs: readonly IAutoMovieMotionHumanArmGeometry.IShape[],
  theirs: readonly IAutoMovieMotionHumanArmGeometry.IShape[],
): boolean {
  if (!sameSurfaceLayout(priorSurface, surface)) return false;
  if (priorTheirs.length !== theirs.length) return false;
  for (let i: number = 0; i < theirs.length; ++i)
    if (priorTheirs[i]!.part !== theirs[i]!.part) return false;
  return true;
}

/** The inputs to a body's corner reference depths, in table order. */
function sameInsideLayout(
  prior: IAutoMovieMotionHumanArmGeometry.IFrame,
  frame: IAutoMovieMotionHumanArmGeometry.IFrame,
): boolean {
  if (
    prior.body.length !== frame.body.length ||
    prior.colliders.length !== frame.colliders.length
  )
    return false;
  const sameResting: boolean =
    prior.resting.length === frame.resting.length &&
    (prior.resting.length === 0 ||
      prior.resting.every(
        (part: number, i: number): boolean => part === frame.resting[i],
      ));
  if (prior.body !== frame.body || !sameResting) {
    for (let i: number = 0; i < frame.body.length; ++i) {
      const body: IAutoMovieMotionHumanArmGeometry.IFrame["body"][number] =
        frame.body[i]!;
      const previous: IAutoMovieMotionHumanArmGeometry.IFrame["body"][number] =
        prior.body[i]!;
      if (
        body.part !== previous.part ||
        body.corner !== previous.corner ||
        (!sameResting &&
          restsOn(frame, body.part) !== restsOn(prior, previous.part))
      )
        return false;
    }
  }
  if (prior.colliders !== frame.colliders) {
    for (let i: number = 0; i < frame.colliders.length; ++i) {
      const col: Collider = frame.colliders[i]!;
      const previous: Collider = prior.colliders[i]!;
      if (
        col.part !== previous.part ||
        col.owner !== previous.owner ||
        col.shapes.length !== previous.shapes.length
      )
        return false;
    }
  }
  return true;
}

/**
 * The arm's three segments, in the order the tables index them.
 */
const SEGMENTS: readonly HumanArmTrajectoryModelSegment[] = [
  "upperArm",
  "lowerArm",
  "hand",
];

/**
 * A segment's index in `SEGMENTS`.
 */
function segmentIndex(segment: HumanArmTrajectoryModelSegment): number {
  return segment === "upperArm" ? 0 : segment === "lowerArm" ? 1 : 2;
}

/**
 * An arm segment's bone on a side.
 */
function boneOf(side: string, segment: HumanArmTrajectoryModelSegment): string {
  return `${side}${segment === "upperArm" ? "UpperArm" : segment === "lowerArm" ? "LowerArm" : "Hand"}`;
}

/**
 * One arm of the problem.
 */
type Arm = IHumanArmTrajectoryContextProblem["arms"][number];

/**
 * One collider of an arm's frame.
 */
type Collider = IAutoMovieMotionHumanArmGeometry.IFrame["colliders"][number];
