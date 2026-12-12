import {
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanAidWalk,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanMountRider,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePhysicalShape,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareOffset as humanHandPrepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareHumanMountRiderClosed } from "../../rider-placement/mount-transfers/prepareHumanMountRiderClosed";
import { prepareHumanMountRiderHold } from "../../rider-placement/mount-transfers/prepareHumanMountRiderHold";
import type { IHumanAidWalkGripHand } from "./IHumanAidWalkGripHand";
import type { IHumanAidWalkGripStation } from "./IHumanAidWalkGripStation";
import { refuse } from "./HumanAidWalk-operations/refuse";
import { GRIP_GAP } from "./humanAidWalkGripFit-operations/GRIP_GAP";
import type { IChoice } from "./humanAidWalkGripFit-operations/IChoice";
import type { IWalk } from "./humanAidWalkGripFit-operations/IWalk";
import type { ShapeDistance } from "./humanAidWalkGripFit-operations/ShapeDistance";
import { prepareHumanAidWalkGripPalm } from "./prepareHumanAidWalkGripPalm";
import { prepareHumanAidWalkGripTarget } from "./prepareHumanAidWalkGripTarget";

/**
 * Select a sustainable approach and close the fingers over the model solid.
 */
export function humanAidWalkGripFit(
  body: IAutoMovieMotionHumanBody,
  entry: IAutoMovieMotionHumanPosture,
  subject: string,
  shapes: readonly IAutoMoviePhysicalShape[],
  affordances: readonly IAutoMovieAffordance[],
  start: IAutoMovieRigidTransform,
  kind: IAutoMovieMotionHumanAidWalk["kind"],
  sides: readonly AutoMovieHumanSide[],
  stations: readonly IHumanAidWalkGripStation[],
): IAutoMovieResult<readonly IHumanAidWalkGripHand[], IAutoMovieMotionError, null> {
  const walker: boolean = kind === "walker";
  const hands: IHumanAidWalkGripHand[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const side of sides) {
    const id: string = walker ? `${side}Grip` : "grip";
    const affordance: IAutoMovieAffordance | undefined = affordances.find(
      (value: IAutoMovieAffordance): boolean =>
        value.id === id && value.kind === "handle",
    );
    if (affordance === undefined)
      return withContactWarnings(refuse("prop", subject, `the placed aid does not declare ${id}`), { warnings });
    const length: number = affordance.length ?? 0;
    // A walker rail and a cane handle are rods the hand can take anywhere
    // along and at any roll about, so both search stations and approaches.
    // A cane that turns with its walker's stations needs that roll: its
    // straight-on approach leaves one turned station 13 mm off the rod.
    // A forearm crutch's grip is seated by the measured palm frame alone.
    const searched: boolean = kind !== "crutch";
    const offsets: readonly number[] = searched
      ? [0, -1, 1, -2, 2, -3, 3].map((step): number => (step * length) / 8)
      : [0];
    const angles: readonly number[] = searched
      ? [0, -15, 15, -30, 30, -45, 45, -60, 60, -75, 75, -90, 90]
      : [0];
    const palm: IAutoMovieHumanoidSurfaces.IFrame =
      body.surfaces.regions[side === "left" ? "palmLeft" : "palmRight"];
    const measured: IAutoMovieMotionHumanHand.IFrame | undefined =
      kind === "crutch"
        ? humanHandPrepareOffset(body, side, "palm")()
        : undefined;
    const center: IAutoMovieVector3 = prepareHumanAidWalkGripTarget(affordance, 0, 0)(start).point;
    const solid: IAutoMoviePhysicalShape | undefined = shapes.reduce<
      IAutoMoviePhysicalShape | undefined
    >(
      (best, shape): IAutoMoviePhysicalShape =>
        best === undefined ||
        AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(start)(center, center) <
          AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(best)(start)(center, center)
          ? shape
          : best,
      undefined,
    );
    if (solid === undefined)
      return withContactWarnings(refuse(id, subject, "the grip has no physical rod"), { warnings });
    const placePalm: ReturnType<typeof prepareHumanAidWalkGripPalm> = prepareHumanAidWalkGripPalm(body, side);
    const hold: ReturnType<typeof prepareHumanMountRiderHold> =
      prepareHumanMountRiderHold(body, side);
    const palmPoint: ReturnType<
      typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint
    > =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        palm,
      );
    const prepareDistance: ShapeDistance =
      AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(solid);
    const walk: readonly IWalk[] = stations.map(
      (station: IHumanAidWalkGripStation): IWalk => ({
        station,
        distance: prepareDistance(station.frame),
      }),
    );
    // Keep the admitted approach whose worst station misses least, not the
    // first admitted: an approach that only just stays within `GRIP_GAP`
    // shows the palm off the rod wherever the walk is hardest. Until one is
    // admitted a candidate stops at `GRIP_GAP`, so a refusal still reports
    // the least of the partial misses; after, it stops at the best so far.
    let best: (IChoice & { warnings: readonly IAutoMovieMotionError[] }) | undefined;
    let rejected: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined;
    let miss: number = Infinity;
    for (const offset of offsets)
      candidate: for (const angle of angles) {
        const findings: IAutoMovieMotionError[] = [];
        const limit: number = best?.worst ?? GRIP_GAP;
        let worst: number = 0;
        const grip: ReturnType<typeof prepareHumanAidWalkGripTarget> = prepareHumanAidWalkGripTarget(
          affordance,
          offset,
          angle,
          measured,
        );
        for (const { station, distance } of walk) {
          const selected: IAutoMovieMotionHumanMountRider.IHoldGrip = grip(
            station.frame,
          );
          const { arm }: IAutoMovieMotionHumanMountRider.IHoldResult =
            hold(station.body, selected, 1, {});
          const wrist: ReturnType<typeof placePalm> = placePalm(station.body, arm);
          if (!wrist.success) {
            rejected ??= withContactWarnings(wrist, { warnings: findings });
            continue candidate;
          }
          findings.push(...(wrist.warnings ?? []));
          const contact: IAutoMovieVector3 = palmPoint(wrist.value);
          worst = Math.max(worst, Math.abs(distance(contact, contact)));
          if (worst > limit) break;
        }
        if (worst > limit) miss = Math.min(miss, worst);
        else if (best === undefined || worst < best.worst)
          best = { offset, angle, worst, warnings: findings };
      }
    if (best === undefined) {
      if (miss === Infinity && rejected !== undefined) {
        const unavailable: ReturnType<typeof refuse> = refuse(id, subject, "no approach fits the wrist at every station");
        return withContactWarnings({
          ...unavailable, errors: [...unavailable.errors, ...rejected.errors],
        }, { warnings }, rejected);
      }
      return withContactWarnings(refuse(
        id,
        miss,
        `the modeled grips miss by at least ${(miss * 1000).toFixed(1)} mm`,
      ), { warnings });
    }
    warnings.push(...best.warnings);
    hands.push({
      side,
      affordance,
      offset: best.offset,
      angle: best.angle,
      ...(measured === undefined ? {} : { palm: measured }),
      digits: prepareHumanMountRiderClosed(
        body,
        side,
        shapes,
      )(
        entry,
        prepareHumanAidWalkGripTarget(affordance, best.offset, best.angle, measured)(start),
        start,
      ),
    });
  }
  return withContactWarnings({ success: true, value: hands }, { warnings });
}
