import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareFrameHumanBone } from "../action-preparation/prepareFrameHumanBone";
import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Admit the displayed bearing site at the placement keys.
 *
 * The fixed site-in-hand transform carries the prop from the displayed
 * entry wrist. Compare the posed site with the target frozen at arrival.
 * Adapted from compose/internal/putDownTargetCheckContact.ts
 * (samchon/automovie eb9a001ca) with the film's site bounds.
 */
export function admitCustodyRest(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<
    IAutoMovieMotionHumanCustody.IPlace,
    "prop" | "side" | "via" | "attitude"
  >,
  target: IAutoMovieMotionFrameTarget,
  arrival: number,
  release: number,
): IAutoMovieResult<true, IAutoMovieMotionError, null> {
  const limit: number =
    props.attitude ?? AutoMovieEngineFilmTolerance.SITE_ATTITUDE;
  const hand: ReturnType<typeof prepareFrameHumanBone> =
    prepareFrameHumanBone(context.body, `${props.side}Hand`);
  const site: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
    context,
    {
      target:
        props.via === undefined
          ? { type: "root", entity: props.prop }
          : { type: "site", entity: props.prop, site: props.via },
    },
  )(0);
  if (!site.success) return site;
  const offset: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(
      hand(context.body.poseResolution.read(context.entry.pose)),
    )(site.value);
  const read: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const pose: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(context.body);
  const arrived: ReturnType<typeof read> = read(arrival);
  if (!arrived.success) return withContactWarnings(arrived, site);
  const bearing: IAutoMovieMotionHumanPosture = arrived.value;
  const placed: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame(context, target);
  const destination: ReturnType<ReturnType<typeof placed>["at"]> = placed(
    (): IAutoMovieMotionHumanPosture => bearing,
  ).at(arrival);
  if (!destination.success) return withContactWarnings(destination, site, arrived);
  const goal: IAutoMovieRigidTransform = destination.value;
  const errors: IAutoMovieMotionError[] = [];
  const released: ReturnType<typeof read> | undefined = arrival === release ? undefined : read(release);
  for (const time of arrival === release ? [arrival] : [arrival, release]) {
    if (time !== arrival && released?.success === false) {
      errors.push(...released.errors);
      continue;
    }
    const posture: IAutoMovieMotionHumanPosture = time === arrival ? bearing : released!.value!;
    const achieved: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareCompose(
        hand(context.body.poseResolution.read(pose(posture).pose)),
      )(offset);
    const distance: number = AutoMovieEngineVector3.distance(
      achieved.position,
      goal.position,
    );
    if (distance > AutoMovieEngineFilmTolerance.SITE)
      errors.push(toHumanMotionError({
        kind: "reach",
        performer: context.subject,
        axis: "target",
        value: distance,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: AutoMovieEngineFilmTolerance.SITE,
          unit: "m",
        },
        reason: `the fitted bearing site misses the support at ${time} s`,
        fix: "move the support within reach or use a grip that can seat the prop",
      }, context.offset + time, achieved.position));
    const degrees: number =
      (AutoMovieEngineQuaternion.angle(achieved.rotation, goal.rotation) * 180) /
      Math.PI;
    if (degrees > limit)
      errors.push(toHumanMotionError({
        kind: "reach",
        performer: context.subject,
        axis: "attitude",
        value: degrees,
        feasible: { kind: "range", minimum: 0, maximum: limit, unit: "deg" },
        reason: `the fitted bearing site exceeds the attitude bound at ${time} s`,
        fix: "use a grip that can seat the prop at the requested attitude or allow a wider turn",
      }, context.offset + time, achieved.position));
  }
  return withContactWarnings(errors.length === 0
    ? { success: true, value: true as const }
    : { success: false, value: null, errors }, site, arrived, destination, released);
}
