import {
  AutoMovieEngineQuaternion,
  type AutoMovieEngineMotionBound,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IPlacedHumanArmColliders } from "../../arm-shape/HumanArmShapes";
import { prepareHumanLinkCertificateCertify } from "../../limb-chain-placement/prepareHumanLinkCertificateCertify";
import type { HumanArmTrajectoryBox } from "../clearance/HumanArmTrajectoryBox";
import type { IHumanArmSweepStepNear } from "../clearance/IHumanArmSweepStepNear";
import type { IHumanArmSweepStepTravel } from "../clearance/IHumanArmSweepStepTravel";
import { humanArmTrajectoryShapeBox } from "../clearance/humanArmTrajectoryShapeBox";
import { isHumanArmTrajectoryBoxSeparated } from "../clearance/isHumanArmTrajectoryBoxSeparated";
import { prepareHumanArmLinkShapes } from "../clearance/prepareHumanArmLinkShapes";
import { prepareHumanArmSweepBound } from "../clearance/prepareHumanArmSweepBound";
import { prepareHumanArmSweepHalfStepCarry } from "../clearance/prepareHumanArmSweepHalfStepCarry";
import { prepareHumanArmSweepHalfStepPoint } from "../clearance/prepareHumanArmSweepHalfStepPoint";
import { prepareHumanArmSweepHalfStepTravel } from "../clearance/prepareHumanArmSweepHalfStepTravel";
import { prepareHumanArmTrajectoryBoxCandidates } from "../clearance/prepareHumanArmTrajectoryBoxCandidates";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import { HUMAN_ARM_TRAJECTORY_REACH } from "../kinematics/HUMAN_ARM_TRAJECTORY_REACH";
import type { IHumanArmTrajectoryLinksLink } from "../kinematics/IHumanArmTrajectoryLinksLink";
import type { IHumanArmTrajectoryLinksStep } from "../kinematics/IHumanArmTrajectoryLinksStep";
import { prepareHumanArmTrajectoryLinks } from "../kinematics/prepareHumanArmTrajectoryLinks";
import { castHumanArmLink } from "../solver/castHumanArmLink";
import { prepareHumanArmTrajectoryDeepestStep } from "../solver/prepareHumanArmTrajectoryDeepestStep";
import type { IReachable } from "./IReachable";
import type { ISwept as IHumanArmTrajectorySweepSwept } from "./ISwept";
import { samePose } from "./samePose";

/*
 * The arm's collider probes swept between two read waypoints of its trajectory
 * (`HumanArmTrajectoryModel`): each part's trajectory from one to the next is read
 * through its place at every frame between, each frame step its chord, against
 * every shape near it (TrajOpt's continuous-time check, Schulman et al. 2013,
 * section V, its long steps subdivided into several casts as trajopt's
 * `longest_valid_segment_length` does), certified first by the parts' cast
 * hulls (`links`). The trajectory is read with the waypoints' own collision model,
 * the arm's colliders, as TrajOpt's continuous term casts the same active
 * links' geometry its discrete term reads (`CastCollisionEvaluator`,
 * tesseract-robotics/trajopt trajopt/src/collision_terms.cpp lines 976-1000
 * and 1050-1136 at commit 23335de0a6828163cebdd165dd440403a96d2dd7,
 * Apache-2.0). Every frame step is its own reading, one contact as each of
 * trajopt's subdivided casts is, and one reading serves the merit and the
 * convex model of the same iterate.
 */

/**
 * Prepare an arm's audit probes swept over one interval between waypoints.
 *
 * They cover the trajectory between the waypoints the pairs read
 * (`HumanArmTrajectoryPairs.deepest`). Each audit part is read against each
 * near shape first by its swept probe box. A candidate is read as one link
 * pair over the interval: the cast hull of its solids through every frame,
 * TrajOpt's hull of consecutive poses (Schulman et al. 2014, section IV-B;
 * `HumanArmTrajectoryLinks.cast`, `HumanAuditModel.certify`). Where that cast
 * does not keep the shape clear, it casts per frame step, skipping a step an
 * earlier certified clearance still covers by conservative advancement
 * (Mirtich 1996; `prepareHumanArmSweepBound`). Only on a failing step is it
 * read probe by probe. A probe's step is its chord in the shape's frame at the
 * interval's first waypoint, uncorrected, as TrajOpt's cast is.
 *
 * Each step a part passes its allowance on is one sweep, its deepest probe's,
 * as each of TrajOpt's subdivided casts is one contact (section IV-C). The
 * merit counts each, and the convex model linearises each at both frames, so
 * a miss spanning several steps moves at every one. Every allowance is at
 * most zero, so a cast certified clear lets no probe pass its allowance
 * anywhere it covers.
 *
 * @param c The context.
 * @param a The arm.
 * @returns The preparation by the interval's first waypoint and the
 *   waypoints on the way to its last, whose reader gives the sweeps of the
 *   physical parts, at the arm placed at every waypoint, with its collider
 *   probes, and the arm on the way to the interval's last waypoint.
 */
export function prepareLinks(
  c: IHumanArmTrajectoryModelContext,
  a: number,
): (
  k: number,
  path: readonly number[],
) => (
  placed: readonly IAutoMovieMotionHumanArmGeometry.IPlaced[],
  near: IHumanArmSweepStepNear,
  colliders?: (at: number) => IPlacedHumanArmColliders,
) => IHumanArmTrajectorySweepSwept[] {
  return (
    k: number,
    path: readonly number[],
  ): ((
    placed: readonly IAutoMovieMotionHumanArmGeometry.IPlaced[],
    near: IHumanArmSweepStepNear,
    colliders?: (at: number) => IPlacedHumanArmColliders,
  ) => IHumanArmTrajectorySweepSwept[]) => {
    const frame: IAutoMovieMotionHumanArmGeometry.IFrame = c.frames[a]![k]!;
    const frames: readonly number[] = [k, ...path];
    const points: readonly ReturnType<typeof prepareHumanArmSweepHalfStepPoint>[] =
    frames.map((at: number) =>
      prepareHumanArmSweepHalfStepPoint(c.frames[a]![at]!),
    );
    const travel: ReturnType<typeof prepareHumanArmSweepHalfStepTravel> =
    prepareHumanArmSweepHalfStepTravel(c, a, k, path);
    const linked: ReturnType<typeof prepareHumanArmTrajectoryLinks> =
    prepareHumanArmTrajectoryLinks(c, a, k);
    const shaped: readonly ReturnType<typeof prepareHumanArmLinkShapes>[] =
    path.map((g: number) => prepareHumanArmLinkShapes(c.frames[a]![g]!));
  // The audit parts, in the order the links are read.
    const audited: readonly number[] = frame.surface
    .map(
      ({ segment }: IAutoMovieMotionHumanArmGeometry.IFrameProbe): number =>
        segment,
    )
    .filter(
      (part: number, i: number, parts: readonly number[]): boolean =>
        i === 0 || parts[i - 1] !== part,
    );
    const clock: readonly number[] = frames.map((at: number): number =>
      Math.abs(c.times[at]! - c.times[k]!),
    );
    // A part past the model is an object the hand holds, its probes the
    // corners of its own shapes, so none lies outside them.
    const certify = audited.map((part: number) =>
      prepareHumanLinkCertificateCertify(
        part < c.setups[a]!.body.tangle.parts.length
          ? c.setups[a]!.body.tangle.parts[part]!.offset
          : 0,
      ),
    );
  // Where each part of the model lies among the audited ones, -1 for none.
    const places: number[] = c.setups[a]!.body.tangle.parts.map(
      (): number => -1,
    );
    audited.forEach((part: number, p: number): void => {
      places[part] = p;
    });
    const stationary: HumanArmTrajectoryBox[] = [];
    const frameCount: number = frames.length;
    const reachableIndices: readonly number[] = c.reachable[a]![k]!;
    const carryKindsList: (Uint8Array | undefined)[] = new Array<
      Uint8Array | undefined
    >(reachableIndices.length);
    const carryScalarsList: (Float64Array | undefined)[] = new Array<
      Float64Array | undefined
    >(reachableIndices.length);
    const reachable: readonly IReachable[] = reachableIndices.map(
      (shape: number, rIdx: number): IReachable => {
        const s: IAutoMovieMotionHumanArmGeometry.IShape = frame.shapes[shape]!;
        const carries = frames.map((at: number) =>
          prepareHumanArmSweepHalfStepCarry(c, a, k, at, shape),
        );
        const readStep = prepareHumanArmTrajectoryDeepestStep(c, a, k, shape);
        const box: HumanArmTrajectoryBox = humanArmTrajectoryShapeBox(s);
        const fixed: boolean = path.every((at: number): boolean => {
          const then: IAutoMovieMotionHumanArmGeometry.IShape | undefined =
            c.frames[a]![at]!.shapes[shape];
          return (
            then === undefined ||
            then.part !== s.part ||
            then.bone !== s.bone ||
            samePose(s.pose, then.pose)
          );
        });
        const slot: number = fixed ? stationary.length : -1;
        if (fixed) {
          stationary.push(box);
        } else {
          const kinds: Uint8Array = new Uint8Array(frameCount);
          const scalars: Float64Array = new Float64Array(frameCount * 10);
          const nowPos: IAutoMovieVector3 = s.pose.position;
          const nowRot: IAutoMovieQuaternion = s.pose.rotation;
          for (let i: number = 0; i < frameCount; ++i) {
            const there: number = frames[i]!;
            if (there === k) continue;
            const next: IAutoMovieMotionHumanArmGeometry.IShape | undefined =
              c.frames[a]![there]!.shapes[shape];
            if (
              next === undefined ||
              next.bone !== s.bone ||
              next.part !== s.part
            )
              continue;
            kinds[i] = 1;
            const turn: IAutoMovieQuaternion =
              AutoMovieEngineQuaternion.multiply(
                nowRot,
                AutoMovieEngineQuaternion.inverse(next.pose.rotation),
              );
            const o: number = i * 10;
            scalars[o] = nowPos.x;
            scalars[o + 1] = nowPos.y;
            scalars[o + 2] = nowPos.z;
            scalars[o + 3] = next.pose.position.x;
            scalars[o + 4] = next.pose.position.y;
            scalars[o + 5] = next.pose.position.z;
            scalars[o + 6] = turn.x;
            scalars[o + 7] = turn.y;
            scalars[o + 8] = turn.z;
            scalars[o + 9] = turn.w;
          }
          carryKindsList[rIdx] = kinds;
          carryScalarsList[rIdx] = scalars;
        }
        return {
          box,
          slot,
          carries,
          bound: prepareHumanArmSweepBound(clock, carries),
          steps: path.map((end, i) =>
            readStep(frames[i]!, end, carries[i]!, carries[i + 1]!),
          ),
          index: shape,
          shape: s,
          fixedSolid: c.fixedSolid(s),
          related: audited.map(
            (part: number): boolean => frame.related[part]?.[s.part] === true,
          ),
        };
      },
    );
    const candidates: ReturnType<typeof prepareHumanArmTrajectoryBoxCandidates> =
      prepareHumanArmTrajectoryBoxCandidates(stationary);
    return (
      placed: readonly IAutoMovieMotionHumanArmGeometry.IPlaced[],
      near: IHumanArmSweepStepNear,
      colliders?: (at: number) => IPlacedHumanArmColliders,
    ): IHumanArmTrajectorySweepSwept[] => {
      const from: IAutoMovieMotionHumanArmGeometry.IPlaced = placed[k]!;
      const fromProbes: IAutoMovieMotionHumanArmGeometry.IPlaced["probes"] =
        from.probes;
      const out: IHumanArmTrajectorySweepSwept[] = [];
      const moving: IHumanArmSweepStepTravel = travel(from, near);
      const parts: IHumanArmTrajectoryLinksLink[] = linked(
        from,
        colliders?.(k),
      );

      // The part's sphere screens the shape's over what either travels on the
      // way. Prepare the solids once only when there is a cast to certify.
      const close: IReachable[][] = new Array<IReachable[]>(parts.length);
      for (let p: number = 0; p < parts.length; ++p) {
        const link: IHumanArmTrajectoryLinksLink = parts[p]!;
        const linkProbes: readonly number[] = link.probes;
        const linkProbeCount: number = linkProbes.length;
        let travelled: number = 0;
        for (let pi: number = 0; pi < linkProbeCount; ++pi)
          travelled = Math.max(travelled, moving.probes[linkProbes[pi]!]!);
        const lcx: number = link.centre.x;
        const lcy: number = link.centre.y;
        const lcz: number = link.centre.z;
        const lr: number = link.radius;
        const reachPlusTravelled: number = HUMAN_ARM_TRAJECTORY_REACH + travelled;
        let fixed: ReadonlySet<number> | undefined;
        const closeForLink: IReachable[] = [];
        for (let rIdx: number = 0; rIdx < reachable.length; ++rIdx) {
          const shape: IReachable = reachable[rIdx]!;
          const { index, shape: s, related, slot, box, carries }: IReachable =
            shape;
          if (related[p]) continue;
          const dx: number = lcx - s.centre.x;
          const dy: number = lcy - s.centre.y;
          const dz: number = lcz - s.centre.z;
          const largest: number = Math.max(
            Math.abs(dx),
            Math.abs(dy),
            Math.abs(dz),
          );
          const dist: number =
            largest > 0 && (largest < 2 ** -511 || largest > 2 ** 511)
              ? Math.hypot(dx, dy, dz)
              : Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (
            dist - lr - s.radius >=
            reachPlusTravelled + moving.shapes[index]!
          )
            continue;
          if (slot >= 0) {
            if (fixed === undefined) {
              let minX: number = Infinity;
              let minY: number = Infinity;
              let minZ: number = Infinity;
              let maxX: number = -Infinity;
              let maxY: number = -Infinity;
              let maxZ: number = -Infinity;
              for (let i: number = 0; i < frameCount; ++i) {
                const arm: IAutoMovieMotionHumanArmGeometry.IPlaced =
                  placed[frames[i]!]!;
                const armProbes: IAutoMovieMotionHumanArmGeometry.IPlaced["probes"] =
                  arm.probes;
                const pointOf: ReturnType<
                  typeof prepareHumanArmSweepHalfStepPoint
                > = points[i]!;
                for (let pi: number = 0; pi < linkProbeCount; ++pi) {
                  const probe: number = linkProbes[pi]!;
                  const known: readonly [IAutoMovieVector3, number] | undefined =
                    armProbes[probe];
                  const pt: IAutoMovieVector3 =
                    known !== undefined ? known[0] : pointOf(arm, probe);
                  const r: number = fromProbes[probe]![1];
                  const pMinX: number = pt.x - r;
                  const pMinY: number = pt.y - r;
                  const pMinZ: number = pt.z - r;
                  const pMaxX: number = pt.x + r;
                  const pMaxY: number = pt.y + r;
                  const pMaxZ: number = pt.z + r;
                  if (pMinX < minX) minX = pMinX;
                  if (pMinY < minY) minY = pMinY;
                  if (pMinZ < minZ) minZ = pMinZ;
                  if (pMaxX > maxX) maxX = pMaxX;
                  if (pMaxY > maxY) maxY = pMaxY;
                  if (pMaxZ > maxZ) maxZ = pMaxZ;
                }
              }
              fixed = candidates(
                {
                  min: { x: minX, y: minY, z: minZ },
                  max: { x: maxX, y: maxY, z: maxZ },
                },
                0,
              );
            }
            if (fixed.has(slot)) closeForLink.push(shape);
            continue;
          }
          // Moving shape: sweep probes in this shape's frame without allocating
          // per-probe vectors or relative-place wrappers.
          const kinds: Uint8Array = carryKindsList[rIdx]!;
          const scalars: Float64Array = carryScalarsList[rIdx]!;
          const tMinX: number = box.min.x;
          const tMinY: number = box.min.y;
          const tMinZ: number = box.min.z;
          const tMaxX: number = box.max.x;
          const tMaxY: number = box.max.y;
          const tMaxZ: number = box.max.z;
          let minX: number = Infinity;
          let minY: number = Infinity;
          let minZ: number = Infinity;
          let maxX: number = -Infinity;
          let maxY: number = -Infinity;
          let maxZ: number = -Infinity;
          let overlaps: boolean = false;
          for (let i: number = 0; i < frameCount; ++i) {
            const arm: IAutoMovieMotionHumanArmGeometry.IPlaced =
              placed[frames[i]!]!;
            const armProbes: IAutoMovieMotionHumanArmGeometry.IPlaced["probes"] =
              arm.probes;
            const pointOf: ReturnType<
              typeof prepareHumanArmSweepHalfStepPoint
            > = points[i]!;
            const isCarried: boolean = kinds[i] === 1;
            const o: number = i * 10;
            const nowX: number = isCarried ? scalars[o]! : 0;
            const nowY: number = isCarried ? scalars[o + 1]! : 0;
            const nowZ: number = isCarried ? scalars[o + 2]! : 0;
            const nextX: number = isCarried ? scalars[o + 3]! : 0;
            const nextY: number = isCarried ? scalars[o + 4]! : 0;
            const nextZ: number = isCarried ? scalars[o + 5]! : 0;
            const qx: number = isCarried ? scalars[o + 6]! : 0;
            const qy: number = isCarried ? scalars[o + 7]! : 0;
            const qz: number = isCarried ? scalars[o + 8]! : 0;
            const qw: number = isCarried ? scalars[o + 9]! : 1;
            for (let pi: number = 0; pi < linkProbeCount; ++pi) {
              const probe: number = linkProbes[pi]!;
              const known: readonly [IAutoMovieVector3, number] | undefined =
                armProbes[probe];
              const pt: IAutoMovieVector3 =
                known !== undefined ? known[0] : pointOf(arm, probe);
              let cx: number = pt.x;
              let cy: number = pt.y;
              let cz: number = pt.z;
              if (isCarried) {
                const vx: number = cx - nextX;
                const vy: number = cy - nextY;
                const vz: number = cz - nextZ;
                const tx: number = 2 * (qy * vz - qz * vy);
                const ty: number = 2 * (qz * vx - qx * vz);
                const tz: number = 2 * (qx * vy - qy * vx);
                const rx: number = vx + qw * tx + (qy * tz - qz * ty);
                const ry: number = vy + qw * ty + (qz * tx - qx * tz);
                const rz: number = vz + qw * tz + (qx * ty - qy * tx);
                if (
                  Math.abs(rx) < Infinity &&
                  Math.abs(ry) < Infinity &&
                  Math.abs(rz) < Infinity
                ) {
                  cx = nowX + rx;
                  cy = nowY + ry;
                  cz = nowZ + rz;
                } else {
                  const fallback: IAutoMovieVector3 = carries[i]!(pt).point;
                  cx = fallback.x;
                  cy = fallback.y;
                  cz = fallback.z;
                }
              }
              const r: number = fromProbes[probe]![1];
              const pMinX: number = cx - r;
              const pMinY: number = cy - r;
              const pMinZ: number = cz - r;
              const pMaxX: number = cx + r;
              const pMaxY: number = cy + r;
              const pMaxZ: number = cz + r;
              if (pMinX < minX) minX = pMinX;
              if (pMinY < minY) minY = pMinY;
              if (pMinZ < minZ) minZ = pMinZ;
              if (pMaxX > maxX) maxX = pMaxX;
              if (pMaxY > maxY) maxY = pMaxY;
              if (pMaxZ > maxZ) maxZ = pMaxZ;
            }
            const gap: number = Math.max(
              isHumanArmTrajectoryBoxSeparated(minX, tMaxX),
              isHumanArmTrajectoryBoxSeparated(tMinX, maxX),
              isHumanArmTrajectoryBoxSeparated(minY, tMaxY),
              isHumanArmTrajectoryBoxSeparated(tMinY, maxY),
              isHumanArmTrajectoryBoxSeparated(minZ, tMaxZ),
              isHumanArmTrajectoryBoxSeparated(tMinZ, maxZ),
            );
            if (gap <= 0) {
              overlaps = true;
              break;
            }
          }
          if (overlaps) closeForLink.push(shape);
        }
        close[p] = closeForLink;
      }
      let steps: IHumanArmTrajectoryLinksStep[] | undefined;
      for (let p: number = 0; p < parts.length; ++p) {
        const link: IHumanArmTrajectoryLinksLink = parts[p]!;
        for (const shape of close[p]!) {
      // A declared rest touches its shape by design: no cast certifies it,
      // and its probes are read on every step.
          const rested: boolean = c.rested(
            a,
            k,
            link.probes[0]!,
            shape.shape.bone,
          );
          const casts: boolean = !rested && link.solids.length !== 0;
          // The first admitted cast uses the same first-frame solids as the link.
          if (casts)
            steps ??= frames.map(
              (at: number, i: number): IHumanArmTrajectoryLinksStep => ({
                at,
                solids:
                  i === 0
                    ? places.map((p: number) => parts[p]?.solids)
                    : shaped[i - 1]!(placed[at]!, colliders?.(at)),
              }),
            );
          const solid: AutoMovieEnginePhysicsGjkTypes.ISolid | undefined =
            casts ? shape.fixedSolid() : undefined;

      // The cast's certified clearance, metres; negative infinity where
      // no cast is read.
          function certified(from: number, through: number): number {
            return solid === undefined
              ? -Infinity
              : certify[p]!(
                  castHumanArmLink(
                    shape.carries,
                    steps!,
                    link.part,
                    from,
                    through,
                  ),
                  solid,
                  0,
                );
          }
          if (frames.length > 2 && certified(0, frames.length - 1) > 0) continue;

      // Conservative advancement over the steps (Mirtich 1996, ch. 3): a
      // step's cast is the hull of the part's solids' points at its two
      // frames, each within the points' travel since the last certified
      // step of that step's, and a hull's distance to a convex shape
      // changes no more than its points move, so a step that clearance
      // still covers is clear and its cast is not read.
          const bound: AutoMovieEngineMotionBound.IWindow | undefined =
        solid === undefined || frames.length <= 2
          ? undefined
          : shape.bound(steps!, link.part);
          let anchor: number = -1;
          let margin: number = 0;
          for (let i: number = 0; i + 1 < frames.length; ++i) {
            const travelled: number | undefined =
          anchor >= 0
            ? bound?.travel(clock[anchor]!, clock[i + 1]!)
            : undefined;
            if (travelled !== undefined && margin > travelled) continue;
            const clearance: number =
          solid === undefined ? -Infinity : certified(i, i + 1);
            if (clearance > 0) {
              anchor = i;
              margin = clearance;
              continue;
            }
            const sweep: IHumanArmTrajectorySweepSwept | undefined =
          shape.steps[i]!(placed, link);
            if (sweep !== undefined) out.push(sweep);
          }
        }
      }
      return out;
    };
  };
}
