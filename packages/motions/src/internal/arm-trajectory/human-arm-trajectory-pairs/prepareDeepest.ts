import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareHumanArmShapeGap,
  type IPlacedHumanArmColliders,
} from "../../arm-shape/HumanArmShapes";
import { prepareHumanArmShapeBoxDistance } from "../../arm-shape/prepareHumanArmShapeBoxDistance";
import { prepareHumanLinkCertificateCertify } from "../../limb-chain-placement/prepareHumanLinkCertificateCertify";
import type { HumanArmTrajectoryBox } from "../clearance/HumanArmTrajectoryBox";
import { humanArmTrajectoryBoxGap } from "../clearance/humanArmTrajectoryBoxGap";
import { humanArmTrajectoryProbeBox } from "../clearance/humanArmTrajectoryProbeBox";
import { humanArmTrajectoryShapeBox } from "../clearance/humanArmTrajectoryShapeBox";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import { prepareExact as humanArmTrajectoryOverlapPrepareExact } from "../human-arm-trajectory-overlap/prepareExact";
import { HUMAN_ARM_TRAJECTORY_REACH } from "../kinematics/HUMAN_ARM_TRAJECTORY_REACH";
import type { IHumanArmTrajectoryLinksLink } from "../kinematics/IHumanArmTrajectoryLinksLink";
import { prepareHumanArmTrajectoryLinks } from "../kinematics/prepareHumanArmTrajectoryLinks";
import type { IHumanArmExcess } from "../solver/IHumanArmExcess";
import { readHumanArmExcessBucket } from "../solver/readHumanArmExcessBucket";
import type { INear } from "./INear";
import type { IPair as IHumanArmTrajectoryPairsPair } from "./IPair";
import { note } from "./note";
import { noteExact } from "./noteExact";

/*
 * What the arm trajectory reads at one waypoint (`HumanArmTrajectoryModel`):
 * each segment's deepest collider probe against the body and another body, the
 * body's corners against the arm's own colliders (the audit reads every pair
 * both ways), each arm's against the other arm, each site's current placement,
 * and the small rotation readings the objective and its model share. The trajectory
 * between read waypoints is the sweeps' (`HumanArmTrajectorySweep`).
 */

/**
 * Prepare each segment's deepest probe against each shape near a waypoint.
 *
 * These are the tangle audit's pairs, by the probe's audit part and the
 * shape; a pair the audit does not read (one part, or two sharing a joint) is
 * left out. Each part is read against a shape first as one link pair
 * (`HumanArmTrajectoryLinks`, `HumanAuditModel.certify`), with separated
 * boxes certifying clearance before GJK. A pair clear by more than the cut
 * stays unread with that bound. The rest are read probe by probe, each
 * bounded first by the shape's bounding sphere and the hull's box and read
 * exactly only where the bounds cannot settle it (branch and bound). This is
 * TrajOpt's per-timestep contact at the waypoint; the sweeps
 * (`HumanArmTrajectorySweep.links`) read between waypoints.
 *
 * @param c The context.
 * @param a The arm.
 * @param cut How far short of its bound a pair may be left unread,
 *   millimetres (`CUT` where the reading's users need no more; negative, how
 *   little past it, for a reader that refuses only past a slack); every pair
 *   in reach is read when absent.
 * @returns The preparation by the waypoint, whose reader gives the pairs by
 *   part and shape at the arm placed there. Its `stop` is a predicate on an
 *   established depth that can only stay true as the pair grows deeper, for
 *   a reader that needs one rejecting witness, and the pairs run through the
 *   first such witness if any; its `excess` receives every bound the reading
 *   settles a probe by (`IHumanArmExcess`), complete where `stop` never
 *   fires.
 * @see https://doi.org/10.1177/0278364914528132
 */
export function prepareDeepest(
  c: IHumanArmTrajectoryModelContext,
  a: number,
  cut: number = Infinity,
): (
  k: number,
) => (
  placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
  stop?: (short: number) => boolean,
  excess?: IHumanArmExcess,
  colliders?: IPlacedHumanArmColliders,
) => IHumanArmTrajectoryPairsPair[] {
  const floor: number = cut / 1000;
  const certifies: boolean = floor < Infinity;
  const upper: number = readHumanArmExcessBucket(a, "upper");
  const lower: number = readHumanArmExcessBucket(a, "lower");
  const hand: number = readHumanArmExcessBucket(a, "hand");
  const certifyByOffset: Map<
    number,
    ReturnType<typeof prepareHumanLinkCertificateCertify>
  > = new Map();
  function certifierOf(
    offset: number,
  ): ReturnType<typeof prepareHumanLinkCertificateCertify> {
    let certifier:
      | ReturnType<typeof prepareHumanLinkCertificateCertify>
      | undefined = certifyByOffset.get(offset);
    if (certifier === undefined) {
      certifier = prepareHumanLinkCertificateCertify(offset);
      certifyByOffset.set(offset, certifier);
    }
    return certifier;
  }
  const exactAt: (k: number) => (index: number) => boolean =
    humanArmTrajectoryOverlapPrepareExact(c, a);
  return (
    k: number,
  ): ((
    placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
    stop?: (short: number) => boolean,
    excess?: IHumanArmExcess,
    colliders?: IPlacedHumanArmColliders,
  ) => IHumanArmTrajectoryPairsPair[]) => {
    const frame: IAutoMovieMotionHumanArmGeometry.IFrame = c.frames[a]![k]!;
    const links: (
      placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
      colliders?: IPlacedHumanArmColliders,
    ) => IHumanArmTrajectoryLinksLink[] = prepareHumanArmTrajectoryLinks(
      c,
      a,
      k,
    );
    const exact: (index: number) => boolean = exactAt(k);
    // External segments are read as solids by prepareEmbedded, including a
    // target the arm holds.
    const near: readonly INear[] = c.reachable[a]![k]!.flatMap(
      (shape: number): INear[] => {
        if (exact(shape)) return [];
        const s: IAutoMovieMotionHumanArmGeometry.IShape =
          frame.shapes[shape]!;
        return [
          {
            index: shape,
            shape: s,
            box: prepareHumanArmShapeBoxDistance(s),
            bounds: certifies ? humanArmTrajectoryShapeBox(s) : undefined,
            solid: certifies ? c.fixedSolid(s) : undefined,
            query: prepareHumanArmShapeGap(frame, shape),
          },
        ];
      },
    );
    const nearCount: number = near.length;
    const nearCx: Float64Array = new Float64Array(nearCount);
    const nearCy: Float64Array = new Float64Array(nearCount);
    const nearCz: Float64Array = new Float64Array(nearCount);
    const nearR: Float64Array = new Float64Array(nearCount);
    for (let nIdx: number = 0; nIdx < nearCount; ++nIdx) {
      const s: IAutoMovieMotionHumanArmGeometry.IShape = near[nIdx]!.shape;
      nearCx[nIdx] = s.centre.x;
      nearCy[nIdx] = s.centre.y;
      nearCz[nIdx] = s.centre.z;
      nearR[nIdx] = s.radius;
    }
    const maxZeroFloor: number = Math.max(0, floor);
    const negCut: number = -cut;
    return (
      placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
      stop?: (short: number) => boolean,
      excess?: IHumanArmExcess,
      colliders?: IPlacedHumanArmColliders,
    ): IHumanArmTrajectoryPairsPair[] => {
      const out: IHumanArmTrajectoryPairsPair[] = [];
      const placedProbes: IAutoMovieMotionHumanArmGeometry.IPlaced["probes"] =
        placed.probes;
      const linkList: IHumanArmTrajectoryLinksLink[] = links(placed, colliders);
      for (let lIdx: number = 0; lIdx < linkList.length; ++lIdx) {
        const link: IHumanArmTrajectoryLinksLink = linkList[lIdx]!;
        const bucket: number =
          link.owner === "upper"
            ? upper
            : link.owner === "lower"
              ? lower
              : hand;
        const relatedRow: readonly boolean[] | undefined =
          frame.related[link.part];
        const lcx: number = link.centre.x;
        const lcy: number = link.centre.y;
        const lcz: number = link.centre.z;
        const lr: number = link.radius;
        const linkProbes: readonly number[] = link.probes;
        const linkProbeCount: number = linkProbes.length;
        const firstProbe: number = linkProbes[0]!;
        const certifier:
          | ReturnType<typeof prepareHumanLinkCertificateCertify>
          | undefined =
          certifies && link.solids.length !== 0
            ? certifierOf(link.offset)
            : undefined;
        let probeBox: HumanArmTrajectoryBox | undefined;
        for (let nIdx: number = 0; nIdx < nearCount; ++nIdx) {
          const item: INear = near[nIdx]!;
          const s: IAutoMovieMotionHumanArmGeometry.IShape = item.shape;
          if (relatedRow?.[s.part] === true) continue;
          const shape: number = item.index;
          const scx: number = nearCx[nIdx]!;
          const scy: number = nearCy[nIdx]!;
          const scz: number = nearCz[nIdx]!;
          const sr: number = nearR[nIdx]!;

          // The part's screen: its probes' sphere against the shape's.
          const apart: number =
            distance3(lcx - scx, lcy - scy, lcz - scz) - lr - sr;
          if (apart >= HUMAN_ARM_TRAJECTORY_REACH) {
            note(excess, bucket, -1000 * apart);
            continue;
          }

          const rested: boolean = c.rested(a, k, firstProbe, s.bone);

          // The link pair's certificate: every allowance is no more than zero,
          // so a bound past the cut leaves every probe of the pair beyond it.
          const bounds: HumanArmTrajectoryBox | undefined = item.bounds;
          if (bounds !== undefined && !rested) {
            const gap: number = humanArmTrajectoryBoxGap(
              (probeBox ??= humanArmTrajectoryProbeBox(placed, linkProbes)),
              bounds,
            );
            const solid: INear["solid"] = item.solid;
            const least: number =
              gap > maxZeroFloor
                ? gap
                : solid === undefined || certifier === undefined
                  ? -Infinity
                  : certifier(link.solids, solid(), floor);
            if (least > floor) {
              const short: number = -1000 * least;
              out.push({
                probe: firstProbe,
                shape,
                short,
                rested: false,
              });
              note(excess, bucket, -1000 * Math.max(least, apart));
              if (stop?.(short)) return out;
              continue;
            }
          }
          // The pair's deepest probe so far, the last of `out` once there is one.
          const box: (p: IAutoMovieVector3) => number = item.box;
          const query: INear["query"] = item.query;
          let known: IHumanArmTrajectoryPairsPair | undefined;
          for (let pIdx: number = 0; pIdx < linkProbeCount; ++pIdx) {
            const probe: number = linkProbes[pIdx]!;
            const entry: readonly [IAutoMovieVector3, number] =
              placedProbes[probe]!;
            const p: IAutoMovieVector3 = entry[0];
            const r: number = entry[1];
            const allowance: number = c.allowed(a, k, probe, shape);

            // Two closed-form lower bounds on the probe's distance to the
            // shape, the tighter kept: the shape's bounding sphere and the
            // hull's box. A probe they show no deeper than the pair's deepest
            // so far is not read exactly: it could not replace it (branch and
            // bound).
            const bound: number =
              1000 *
              (allowance -
                (Math.max(
                  distance3(p.x - scx, p.y - scy, p.z - scz) - sr,
                  box(p),
                ) -
                  r));
            if (known !== undefined && bound <= known.short) continue;
            if (bound < negCut && !rested) {
              note(excess, bucket, bound);
              if (known === undefined) {
                known = { probe, shape, short: bound, rested: false };
                out.push(known);
                if (stop?.(bound)) return out;
              }
              continue;
            }
            const gap: number = query(p, p) - r;
            const short: number = 1000 * (allowance - gap);
            noteExact(excess, bucket, short, gap);
            if (known === undefined || short > known.short) {
              if (known !== undefined) out.pop();
              known = { probe, shape, short, rested };
              out.push(known);
              if (stop?.(short)) return out;
            }
          }
        }
      }
      return out;
    };
  };
}

/** Exact Euclidean norm matching AutoMovieEngineVector3.distance. */
function distance3(dx: number, dy: number, dz: number): number {
  const largest: number = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
  return largest > 0 && (largest < 2 ** -511 || largest > 2 ** 511)
    ? Math.hypot(dx, dy, dz)
    : Math.sqrt(dx * dx + dy * dy + dz * dz);
}
