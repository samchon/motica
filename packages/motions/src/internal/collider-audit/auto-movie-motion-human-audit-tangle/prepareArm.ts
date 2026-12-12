import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type AutoMovieEnginePhysics,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanAuditTangle,
  IAutoMovieMotionHumanAuditTangleModel,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMoviePhysicalHullFaces,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanColliderPlacement } from "../../collider-placement/prepareHumanColliderPlacement";
import type { IHumanAuditPreparedShapes } from "../IHumanAuditPreparedShapes";
import type { IHumanAuditProbeBall } from "../IHumanAuditProbeBall";
import type { IArmPair } from "./IArmPair";
import { armPairs } from "./armPairs";

const ORDINARY_MIN: number = 2 ** -1000;
const ORDINARY_MAX: number = 2 ** 1000;

/**
 * How far one arm's segments (the upper arm, the forearm, the hand and its
 * fingers) pass into the rest of the same body beyond their reference depths,
 * as degrees of turn at the shoulder: each probe's excess depth over its
 * distance from the shoulder joint. The reading the tangle audit makes of the
 * arm, in the unit a range of motion overshoot has, so a law that keeps an
 * arm clear keeps it clear by this audit's measure.
 * Parameter body: The body.
 * Parameter side: The arm.
 * Parameter among: Which of the arm's segments are read, against which of the
 * body's, and the depth past the reference each probe is allowed
 * (`IAmong`); every segment of the arm against the rest of the body, with
 * none allowed, when absent.
 * Returns: The reader on the body's posed bones, their placement in the
 * profile's order, made there when absent, and a monotone predicate for an
 * optional lower-bound decision, every part scored for the maximum when
 * absent: degrees; 0 when no probe of the arm lies deeper than at rest or in
 * the quiet stance, by more than `among`'s allowance.
 *
 * The reading's broad phase: a pair whose parts' bounding spheres
 * (`IPart.radius` about `centre`) do not meet is read as clear without its
 * probes, and only a pair whose spheres meet has its probes read. A part's
 * sphere bounds its shapes, so two parts whose spheres do not meet touch
 * nowhere, and no corner probe of either lies in the other, while a corner's
 * reference depth is never below 0. The sphere test therefore proves a pair
 * clear and never refuses one; the probes alone refuse.
 */
export function prepareArm(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  among?: IAutoMovieMotionHumanAuditTangle.IAmong,
): (
  bones: IAutoMovieResolvedBones,
  placed?: readonly IAutoMovieMotionHumanColliders.IPlaced[],
  exceeded?: (degrees: number) => boolean,
) => number {
  const allowance: number = among?.allowance ?? 0;
  const m: IAutoMovieMotionHumanAuditTangleModel.IModel = body.tangle;
  const upper: number =
    side === "left"
      ? AutoMovieEngineBoneIndex.leftUpperArm
      : AutoMovieEngineBoneIndex.rightUpperArm;

  // The pairs the reading visits, in the order it visits them.
  const pairs: readonly IArmPair[] = armPairs(m, side, among);
  const partCount: number = m.parts.length;
  const seen: Uint8Array = new Uint8Array(partCount);
  const activeIndicesList: number[] = [];
  const activeCentres: IAutoMovieVector3[] = [];
  for (let p: number = 0; p < pairs.length; ++p) {
    const pair: IArmPair = pairs[p]!;
    if (seen[pair.i] === 0) {
      seen[pair.i] = 1;
      activeIndicesList.push(pair.i);
      activeCentres.push(pair.mine.centre);
    }
    if (seen[pair.j] === 0) {
      seen[pair.j] = 1;
      activeIndicesList.push(pair.j);
      activeCentres.push(pair.theirs.centre);
    }
  }
  const activeIndices: Int32Array = Int32Array.from(activeIndicesList);
  const activeCount: number = activeIndices.length;
  let place: ReturnType<typeof prepareHumanColliderPlacement> | undefined;
  const shared: IWorkspace = createWorkspace(partCount);
  let busy: boolean = false;

  return (
    bones: IAutoMovieResolvedBones,
    placement?: readonly IAutoMovieMotionHumanColliders.IPlaced[],
    exceeded?: (degrees: number) => boolean,
  ): number => {
    if (pairs.length === 0) return 0;
    const placed: readonly IAutoMovieMotionHumanColliders.IPlaced[] =
      placement ?? (place ??= prepareHumanColliderPlacement(body))(bones);
    const shoulder: IAutoMovieVector3 = bones[upper]!.worldPosition;
    const sx: number = shoulder.x;
    const sy: number = shoulder.y;
    const sz: number = shoulder.z;
    const ownShared: boolean = !busy;
    if (ownShared) busy = true;
    const work: IWorkspace = ownShared ? shared : createWorkspace(partCount);
    const { cx, cy, cz, inverses, touched }: IWorkspace = work;
    let touchedCount: number = 0;

    try {
      // Compute each participating segment's world bounding-sphere centre once.
      for (let a: number = 0; a < activeCount; ++a) {
        const k: number = activeIndices[a]!;
        const pose: IAutoMovieRigidTransform = placed[k]!.pose;
        const pos: IAutoMovieVector3 = pose.position;
        const q: IAutoMovieQuaternion = pose.rotation;
        const c: IAutoMovieVector3 = activeCentres[a]!;
        const qx: number = q.x;
        const qy: number = q.y;
        const qz: number = q.z;
        const qw: number = q.w;
        const vx: number = c.x;
        const vy: number = c.y;
        const vz: number = c.z;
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
          cx[k] = pos.x + rx;
          cy[k] = pos.y + ry;
          cz[k] = pos.z + rz;
        } else {
          const rotated: IAutoMovieVector3 =
            AutoMovieEngineQuaternion.rotateVector(q, c);
          cx[k] = pos.x + rotated.x;
          cy[k] = pos.y + rotated.y;
          cz[k] = pos.z + rotated.z;
        }
      }

      let worst: number = 0;
      const pairCount: number = pairs.length;
      for (let p: number = 0; p < pairCount; ++p) {
        const pair: IArmPair = pairs[p]!;
        const i: number = pair.i;
        const j: number = pair.j;
        const dx: number = cx[i]! - cx[j]!;
        const dy: number = cy[i]! - cy[j]!;
        const dz: number = cz[i]! - cz[j]!;
        const sq: number = dx * dx + dy * dy + dz * dz;
        if (sq >= ORDINARY_MIN && sq <= ORDINARY_MAX) {
          if (sq >= pair.outsideSquared || Math.sqrt(sq) >= pair.reach)
            continue;
        } else if (sq === 0) {
          if (0 >= pair.reach) continue;
        } else {
          const dist: number = AutoMovieEngineVector3.distance(
            { x: cx[i]!, y: cy[i]!, z: cz[i]! },
            { x: cx[j]!, y: cy[j]!, z: cz[j]! },
          );
          if (dist >= pair.reach) continue;
        }

        const poseI: IAutoMovieRigidTransform = placed[i]!.pose;
        const poseJ: IAutoMovieRigidTransform = placed[j]!.pose;

        // Arm probes inside the body segment.
        let invJ: IAutoMovieQuaternion | undefined = inverses[j];
        if (invJ === undefined) {
          invJ = AutoMovieEngineQuaternion.inverse(poseJ.rotation);
          inverses[j] = invJ;
          touched[touchedCount++] = j;
        }
        work.stopped = false;
        worst = scoreDirection(
          poseI,
          poseJ.position,
          invJ,
          pair.mine.probes,
          pair.theirs.shapes,
          pair.overBaseline,
          allowance,
          sx,
          sy,
          sz,
          shoulder,
          worst,
          exceeded,
          work,
        );
        if (work.stopped) return worst;

        // The other part's probes inside the arm's part: a corner of the
        // belly lying in the forearm is the same tangle read from the other
        // side, and `preparePose` takes the deeper of the two, so an arm is
        // clear only when neither direction reads a depth.
        let invI: IAutoMovieQuaternion | undefined = inverses[i];
        if (invI === undefined) {
          invI = AutoMovieEngineQuaternion.inverse(poseI.rotation);
          inverses[i] = invI;
          touched[touchedCount++] = i;
        }
        worst = scoreDirection(
          poseJ,
          poseI.position,
          invI,
          pair.theirs.probes,
          pair.mine.shapes,
          pair.underBaseline,
          allowance,
          sx,
          sy,
          sz,
          shoulder,
          worst,
          exceeded,
          work,
        );
        if (work.stopped) return worst;
      }
      return worst;
    } finally {
      for (let t: number = 0; t < touchedCount; ++t)
        inverses[touched[t]!] = undefined;
      if (ownShared) busy = false;
    }
  };
}

interface IWorkspace {
  readonly cx: Float64Array;
  readonly cy: Float64Array;
  readonly cz: Float64Array;
  readonly inverses: (IAutoMovieQuaternion | undefined)[];
  readonly touched: number[];
  stopped: boolean;
}

/** Allocate per-call centre and lazy-inverse scratch buffers. */
function createWorkspace(partCount: number): IWorkspace {
  return {
    cx: new Float64Array(partCount),
    cy: new Float64Array(partCount),
    cz: new Float64Array(partCount),
    inverses: new Array<IAutoMovieQuaternion | undefined>(partCount),
    touched: new Array<number>(partCount),
    stopped: false,
  };
}

/**
 * Score one probe direction in place, setting `work.stopped` when `exceeded`
 * triggers early exit.
 */
function scoreDirection(
  fromPose: IAutoMovieRigidTransform,
  toPos: IAutoMovieVector3,
  toInv: IAutoMovieQuaternion,
  probes: readonly IAutoMovieVector3[],
  toShapes: IHumanAuditPreparedShapes,
  baseline: Float64Array,
  allowance: number,
  sx: number,
  sy: number,
  sz: number,
  shoulder: IAutoMovieVector3,
  initialWorst: number,
  exceeded: ((degrees: number) => boolean) | undefined,
  work: IWorkspace,
): number {
  const fromPos: IAutoMovieVector3 = fromPose.position;
  const fromRot: IAutoMovieQuaternion = fromPose.rotation;
  const ix: number = toInv.x;
  const iy: number = toInv.y;
  const iz: number = toInv.z;
  const iw: number = toInv.w;
  const fx: number = fromRot.x;
  const fy: number = fromRot.y;
  const fz: number = fromRot.z;
  const fw: number = fromRot.w;

  // `rotation = multiply(toInv, fromRot)`
  const rx: number = iw * fx + ix * fw + iy * fz - iz * fy;
  const ry: number = iw * fy - ix * fz + iy * fw + iz * fx;
  const rz: number = iw * fz + ix * fy - iy * fx + iz * fw;
  const rw: number = iw * fw - ix * fx - iy * fy - iz * fz;

  // `position = rotateVector(toInv, subtract(fromPos, toPos))`
  const dpx: number = fromPos.x - toPos.x;
  const dpy: number = fromPos.y - toPos.y;
  const dpz: number = fromPos.z - toPos.z;
  const ptx: number = 2 * (iy * dpz - iz * dpy);
  const pty: number = 2 * (iz * dpx - ix * dpz);
  const ptz: number = 2 * (ix * dpy - iy * dpx);
  let posX: number = dpx + iw * ptx + (iy * ptz - iz * pty);
  let posY: number = dpy + iw * pty + (iz * ptx - ix * ptz);
  let posZ: number = dpz + iw * ptz + (ix * pty - iy * ptx);
  if (
    !(
      Math.abs(posX) < Infinity &&
      Math.abs(posY) < Infinity &&
      Math.abs(posZ) < Infinity
    )
  ) {
    const recovered: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      toInv,
      { x: dpx, y: dpy, z: dpz },
    );
    posX = recovered.x;
    posY = recovered.y;
    posZ = recovered.z;
  }

  const {
    shapes,
    balls,
    inverses,
    hulls,
    distances,
    allHulls,
  }: IHumanAuditPreparedShapes = toShapes;
  const shapeCount: number = shapes.length;
  const skipInfiniteBase: boolean = allHulls && allowance > -Infinity;
  let worst: number = initialWorst;

  for (let k: number = 0; k < probes.length; ++k) {
    const base: number = baseline[k]!;
    if (skipInfiniteBase && base === Infinity) continue;
    const probe: IAutoMovieVector3 = probes[k]!;
    const tx: number = 2 * (ry * probe.z - rz * probe.y);
    const ty: number = 2 * (rz * probe.x - rx * probe.z);
    const tz: number = 2 * (rx * probe.y - ry * probe.x);
    const lx: number = posX + (probe.x + rw * tx + (ry * tz - rz * ty));
    const ly: number = posY + (probe.y + rw * ty + (rz * tx - rx * tz));
    const lz: number = posZ + (probe.z + rw * tz + (rx * ty - ry * tx));
    let local: IAutoMovieVector3 | undefined;
    let deepest: number = 0;
    for (let s: number = 0; s < shapeCount; ++s) {
      const ball: IHumanAuditProbeBall = balls[s]!;
      const bx: number = lx - ball.centre.x;
      const by: number = ly - ball.centre.y;
      const bz: number = lz - ball.centre.z;
      const squared: number = bx * bx + by * by + bz * bz;
      const ordinary: boolean =
        squared >= ORDINARY_MIN && squared <= ORDINARY_MAX;
      if (ordinary && squared >= ball.outsideSquared) continue;
      const apart: number = ordinary
        ? Math.sqrt(squared)
        : AutoMovieEngineVector3.distance(
            (local ??= { x: lx, y: ly, z: lz }),
            ball.centre,
          );
      if (apart >= ball.radius) continue;
      const distance: AutoMovieEnginePhysics.SegmentDistance | undefined =
        distances[s];
      if (distance !== undefined) {
        const point: IAutoMovieVector3 = (local ??= { x: lx, y: ly, z: lz });
        deepest = Math.max(deepest, -distance(point, point));
        continue;
      }
      const shapePos: IAutoMovieVector3 = shapes[s]!.transform.position;
      const unturn: IAutoMovieQuaternion = inverses[s]!;
      const vx: number = lx - shapePos.x;
      const vy: number = ly - shapePos.y;
      const vz: number = lz - shapePos.z;
      const ux: number = 2 * (unturn.y * vz - unturn.z * vy);
      const uy: number = 2 * (unturn.z * vx - unturn.x * vz);
      const uz: number = 2 * (unturn.x * vy - unturn.y * vx);
      const px: number = vx + unturn.w * ux + (unturn.y * uz - unturn.z * uy);
      const py: number = vy + unturn.w * uy + (unturn.z * ux - unturn.x * uz);
      const pz: number = vz + unturn.w * uz + (unturn.x * uy - unturn.y * ux);
      let inside: number = Infinity;
      const faces: readonly IAutoMoviePhysicalHullFaces.IFace[] = hulls[s]!;
      for (let f: number = 0; f < faces.length; ++f) {
        const face: IAutoMoviePhysicalHullFaces.IFace = faces[f]!;
        inside = Math.min(
          inside,
          face.offset -
            (face.normal.x * px + face.normal.y * py + face.normal.z * pz),
        );
        if (inside <= deepest) break;
      }
      if (inside !== Infinity) deepest = Math.max(deepest, inside);
    }
    const excess: number = deepest - base - allowance;
    if (excess <= 0) continue;

    // A positive depth measures and clamps its lever.
    const ltx: number = 2 * (fy * probe.z - fz * probe.y);
    const lty: number = 2 * (fz * probe.x - fx * probe.z);
    const ltz: number = 2 * (fx * probe.y - fy * probe.x);
    let wrx: number = probe.x + fw * ltx + (fy * ltz - fz * lty);
    let wry: number = probe.y + fw * lty + (fz * ltx - fx * ltz);
    let wrz: number = probe.z + fw * ltz + (fx * lty - fy * ltx);
    if (
      !(
        Math.abs(wrx) < Infinity &&
        Math.abs(wry) < Infinity &&
        Math.abs(wrz) < Infinity
      )
    ) {
      const recovered: IAutoMovieVector3 =
        AutoMovieEngineQuaternion.rotateVector(fromRot, probe);
      wrx = recovered.x;
      wry = recovered.y;
      wrz = recovered.z;
    }
    const wx: number = fromPos.x + wrx;
    const wy: number = fromPos.y + wry;
    const wz: number = fromPos.z + wrz;
    const ldx: number = wx - sx;
    const ldy: number = wy - sy;
    const ldz: number = wz - sz;
    const lsq: number = ldx * ldx + ldy * ldy + ldz * ldz;
    const dist: number =
      lsq >= ORDINARY_MIN && lsq <= ORDINARY_MAX
        ? Math.sqrt(lsq)
        : AutoMovieEngineVector3.distance({ x: wx, y: wy, z: wz }, shoulder);
    const radius: number = Math.max(1e-3, dist);
    worst = Math.max(worst, ((excess / radius) * 180) / Math.PI);
    if (exceeded !== undefined && exceeded(worst)) {
      work.stopped = true;
      return worst;
    }
  }
  return worst;
}
