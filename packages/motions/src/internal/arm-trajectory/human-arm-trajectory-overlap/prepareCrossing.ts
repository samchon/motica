import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  preparePlacedHumanArmColliders,
  readHumanArmShapeSegment,
  type IPlacedHumanArmColliders,
} from "../../arm-shape/HumanArmShapes";
import { prepareHumanArmShapeBoxDistance } from "../../arm-shape/prepareHumanArmShapeBoxDistance";
import { prepareHumanLinkCertificateCertify } from "../../limb-chain-placement/prepareHumanLinkCertificateCertify";
import type { HumanArmTrajectoryBox } from "../clearance/HumanArmTrajectoryBox";
import { HumanArmTrajectoryShapeOwners } from "../clearance/HumanArmTrajectoryShapeOwners";
import { humanArmTrajectoryBoxGap } from "../clearance/humanArmTrajectoryBoxGap";
import { humanArmTrajectoryProbeBox } from "../clearance/humanArmTrajectoryProbeBox";
import { humanArmTrajectoryShapeBox } from "../clearance/humanArmTrajectoryShapeBox";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { Segment as HumanArmTrajectoryModelSegment } from "../human-arm-trajectory-model/Segment";
import { HUMAN_ARM_TRAJECTORY_REACH } from "../kinematics/HUMAN_ARM_TRAJECTORY_REACH";
import { prepareHumanArmTrajectoryLinks } from "../kinematics/prepareHumanArmTrajectoryLinks";
import { HUMAN_ARM_EXCESS_CROSSING } from "../solver/HUMAN_ARM_EXCESS_CROSSING";
import type { IHumanArmExcess } from "../solver/IHumanArmExcess";
import type { ICrossing as IHumanArmTrajectoryOverlapCrossing } from "./ICrossing";
import type { ICrossingArm } from "./ICrossingArm";
import { OWNERS } from "./OWNERS";
import { boundsOf } from "./boundsOf";
import { indexOf } from "./indexOf";
import { keep } from "./keep";
import { note } from "./note";
import { noteExact } from "./noteExact";
import { partOf } from "./partOf";
import { prepareCentres } from "./prepareCentres";

/**
 * Each arm's deepest collider probe against each of the other arm's collider
 * shapes at a waypoint, by the probe's segment and the shape.
 *
 * Each audit part of an arm is read against a shape of the other first as one
 * link pair (`HumanAuditModel.certify`), with a box check before GJK.
 * A pair certified clear past the cut
 * is left unread with that bound, and the pairs left are read probe by probe,
 * each bounded first as `HumanArmTrajectoryPairs.deepest` bounds its probes.
 * Parameter c: The context.
 * Parameter cut: How far short of its bound a pair may be left unread,
 * millimetres (`HumanArmTrajectoryPairs.CUT` where the reading's users need
 * no more); every pair in reach is read when absent.
 * Returns: The preparation by the waypoint, whose reader gives the pairs by
 * arm, segment and shape at the two arms placed there. Its `excess` receives
 * every bound the reading settles a probe by (`IHumanArmExcess`).
 */
export function prepareCrossing(
  c: IHumanArmTrajectoryModelContext,
  cut: number = Infinity,
): (
  k: number,
) => (
  first: IAutoMovieMotionHumanArmGeometry.IPlaced,
  second: IAutoMovieMotionHumanArmGeometry.IPlaced,
  excess?: IHumanArmExcess,
  colliders?: readonly IPlacedHumanArmColliders[],
) => IHumanArmTrajectoryOverlapCrossing[] {
  const floor: number = cut / 1000;
  const certifies: boolean = floor < Infinity;
  return (
    k: number,
  ): ((
    first: IAutoMovieMotionHumanArmGeometry.IPlaced,
    second: IAutoMovieMotionHumanArmGeometry.IPlaced,
    excess?: IHumanArmExcess,
    colliders?: readonly IPlacedHumanArmColliders[],
  ) => IHumanArmTrajectoryOverlapCrossing[]) => {
    const arms: readonly ICrossingArm[] = [0, 1].map(
      (a: number): ICrossingArm => {
        const frame: IAutoMovieMotionHumanArmGeometry.IFrame =
          c.frames[a]![k]!;
        const other: IAutoMovieMotionHumanArmGeometry.IFrame =
          c.frames[1 - a]![k]!;
        return {
          frame,
          place: preparePlacedHumanArmColliders(other),
          owners: HumanArmTrajectoryShapeOwners(other.colliders),
          bounds: boundsOf(frame),
          centres: prepareCentres(frame),
          links: prepareHumanArmTrajectoryLinks(c, a, k),
        };
      },
    );
    return (
      first: IAutoMovieMotionHumanArmGeometry.IPlaced,
      second: IAutoMovieMotionHumanArmGeometry.IPlaced,
      excess?: IHumanArmExcess,
      colliders?: readonly IPlacedHumanArmColliders[],
    ): IHumanArmTrajectoryOverlapCrossing[] => {
      const out: IHumanArmTrajectoryOverlapCrossing[] = [];
      const placed: IAutoMovieMotionHumanArmGeometry.IPlaced[] = [
        first,
        second,
      ];
      for (let a: number = 0; a < 2; ++a) {
        const arm: ICrossingArm = arms[a]!;
        const { frame, owners }: ICrossingArm = arm;
        const other: IPlacedHumanArmColliders =
          colliders?.[1 - a] ?? arm.place(placed[1 - a]!);
        const theirs: readonly IAutoMovieMotionHumanArmGeometry.IShape[] =
          other.shapes;
        const own: IAutoMovieMotionHumanArmGeometry.IPlaced = placed[a]!;

        // Each segment's sphere is screened against each shape before its
        // probes: how far it stands from each shape's.
        const spaced: readonly (readonly number[])[] = arm
          .centres(own)
          .map((centre: IAutoMovieVector3, o: number): readonly number[] =>
            theirs.map(
              (shape: IAutoMovieMotionHumanArmGeometry.IShape): number =>
                AutoMovieEngineVector3.length(
                  AutoMovieEngineVector3.subtract(centre, shape.centre),
                ) -
                shape.radius -
                arm.bounds[o]!.radius,
            ),
          );
        const screened: readonly (readonly boolean[])[] = spaced.map(
          (gaps: readonly number[]): readonly boolean[] =>
            gaps.map(
              (gap: number): boolean => gap < HUMAN_ARM_TRAJECTORY_REACH,
            ),
        );
        const bounds: (HumanArmTrajectoryBox | undefined)[] = [];
        const boxes: ((point: IAutoMovieVector3) => number)[] = theirs.map(
          (shape) => prepareHumanArmShapeBoxDistance(shape),
        );
        // Where each segment's pair with each shape lies in `out`, -1 for
        // none yet.
        const places: readonly number[][] = OWNERS.map((): number[] =>
          theirs.map((): number => -1),
        );
        for (const link of arm.links(own, colliders?.[a])) {
          let probeBox: HumanArmTrajectoryBox | undefined;
          const l: number = indexOf(link.owner);
          const mine: readonly boolean[] = screened[l]!;
          const gaps: readonly number[] = spaced[l]!;
          const segment: HumanArmTrajectoryModelSegment =
            readHumanArmShapeSegment(frame, link.probes[0]!);
          const row: number[] =
            places[
              segment === "upperArm" ? 0 : segment === "lowerArm" ? 1 : 2
            ]!;
          theirs.forEach(
            (
              shape: IAutoMovieMotionHumanArmGeometry.IShape,
              i: number,
            ): void => {
              if (!mine[i]) {
                note(
                  excess,
                  HUMAN_ARM_EXCESS_CROSSING,
                  -1000 * gaps[i]!,
                );
                return;
              }
              // The two arms' segments on one grasped object meet by design
              // on the hold, and keep that depth only by the reach's share
              // as the hands close on it and part from it.
              const grip: number | undefined = c.grasped(
                a,
                k,
                segment,
                partOf(owners[i]!),
                i,
              );
              const rested: boolean = c.rested(
                a,
                k,
                link.probes[0]!,
                shape.bone,
              );

              // The link pair's certificate: every allowance is no more than
              // zero, so a bound past the cut leaves every probe beyond it.
              if (certifies && !rested) {
                const gap: number = humanArmTrajectoryBoxGap(
                  (probeBox ??= humanArmTrajectoryProbeBox(own, link.probes)),
                  (bounds[i] ??= humanArmTrajectoryShapeBox(shape)),
                );
                const least: number =
                  gap > Math.max(0, floor)
                    ? gap
                    : link.solids.length === 0
                      ? -Infinity
                      : prepareHumanLinkCertificateCertify(link.offset)(
                          link.solids,
                          other.solid(i),
                          floor,
                        );
                if (least > floor) {
                  if (row[i]! < 0)
                    keep(out, row, i, {
                      a,
                      probe: link.probes[0]!,
                      shape,
                      owner: owners[i]!,
                      bone: shape.bone,
                      short: -1000 * least,
                      rested: false,
                    });
                  note(
                    excess,
                    HUMAN_ARM_EXCESS_CROSSING,
                    -1000 * Math.max(least, gaps[i]!),
                  );
                  return;
                }
              }
              for (const probe of link.probes) {
                const [p, r]: readonly [IAutoMovieVector3, number] =
                  own.probes[probe]!;
                const apart: number =
                  AutoMovieEngineVector3.length(
                    AutoMovieEngineVector3.subtract(p, shape.centre),
                  ) -
                  shape.radius -
                  r;
                if (apart >= HUMAN_ARM_TRAJECTORY_REACH) {
                  note(
                    excess,
                    HUMAN_ARM_EXCESS_CROSSING,
                    -1000 * apart,
                  );
                  continue;
                }
                const known: IHumanArmTrajectoryOverlapCrossing | undefined = out[row[i]!];
                const allowance: number =
                  c.between(a, k, probe, i) - (grip ?? 0);

                // Bounded as `deepest`: the bounding sphere and the hull's
                // box bound the distance from below, and a probe they show
                // no deeper than the pair's deepest so far is not read
                // exactly.
                const bound: number =
                  1000 * (allowance - Math.max(apart, boxes[i]!(p) - r));
                if (known !== undefined && bound <= known.short) continue;
                if (bound < -cut && !rested) {
                  note(
                    excess,
                    HUMAN_ARM_EXCESS_CROSSING,
                    bound,
                  );
                  if (known === undefined)
                    keep(out, row, i, {
                      a,
                      probe,
                      shape,
                      owner: owners[i]!,
                      bone: shape.bone,
                      short: bound,
                      rested: false,
                    });
                  continue;
                }
                const distance: number =
                  other.distance(i)(p, p);
                const short: number = 1000 * (allowance - (distance - r));
                noteExact(
                  excess,
                  HUMAN_ARM_EXCESS_CROSSING,
                  short,
                  distance - r,
                );
                if (known === undefined || short > known.short)
                  keep(out, row, i, {
                    a,
                    probe,
                    shape,
                    owner: owners[i]!,
                    bone: shape.bone,
                    short,
                    rested,
                  });
              }
            },
          );
        }
      }
      return out;
    };
  };
}
