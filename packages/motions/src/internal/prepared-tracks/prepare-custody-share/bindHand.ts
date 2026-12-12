import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareHumanGripOnAt } from "../../grasp/prepareHumanGripOnAt";
import { prepareGripAt } from "../../grip/gripPrepareAt";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareHumanGripFingers } from "../../partner-exchange/prepareHumanGripFingers";
import { ORIGIN as IDENTITY } from "../../reference-frames/ORIGIN";
import { ZERO } from "../../reference-frames/ZERO";
import type { IShareBinding } from "./IShareBinding";
import type { IShareHands } from "./IShareHands";
import type { IShareHolder } from "./IShareHolder";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Fix the hand's prop-local offset once, as the rigid Child Of transform.
 *
 * Unreal Control Rig FBIK's effectors each take the same prop's pose times
 * their own offsets. The limb tracks place those effectors in closed form.
 * Blender Child Of's parent times fixed local offset is the same relation
 * used by the engine attachment. The prop's course never reads the wrists.
 */
export function bindHand(
  context: IAutoMovieMotionHumanActionContext,
  setup: IShareHands,
  holder: IShareHolder,
  held: string | undefined,
): IAutoMovieResult<IShareBinding, IAutoMovieMotionError, null> {
  const { model, course }: IShareHands = setup;
  const prop: string = course.prop;
  const { side, site, index, startsHeld }: IShareHolder = holder;
  const film: number = context.offset + holder.start;
  if (startsHeld ? held !== prop : held !== undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: `holders[${index}].site`,
      value: site.id,
      reason: startsHeld
        ? `${context.subject}'s ${side} hand does not enter holding "${prop}"`
        : `${context.subject}'s ${side} hand enters already holding "${held}"`,
      fix: startsHeld ? "enter holding the prop or name a start instant" : "free the hand before this act",
    }, film);
  const local: IAutoMovieMotionHumanPropReader = {
    prop: model.prop,
    frame: (): IAutoMovieRigidTransform => IDENTITY,
  };
  if (!startsHeld) {
    if (setup.approach !== undefined)
      context.work?.({
        kind: "fit",
        operation: "closeHumanGrip",
        command: "AutoMovieMotionHumanCustody.share",
      });
    const grip: ReturnType<typeof prepareGripAt> = prepareGripAt(
      { ...context, prop: (): IAutoMovieMotionHumanPropReader => local },
      { side, target: { type: "site", entity: prop, site: site.id } },
    );
    if (!grip.success) return grip;
    const closed: ReturnType<NonNullable<typeof grip.value>> = grip.value(holder.start);
    if (!closed.success) return closed;
    const value: IShareBinding = {
      wrist: { position: closed.value.goal.point, rotation: closed.value.goal.rotation! },
      contact: closed.value.goal.contact!,
      fingers: closed.value.closure.joints,
    };
    return { ...closed, value };
  }

  const entryFrame: IAutoMovieRigidTransform = model.frame(context.entry.time);
  const opening: IAutoMovieRigidTransform = setup.at(holder.start).frame;
  const hand: "leftHand" | "rightHand" = `${side}Hand`;
  const displayed: IAutoMovieResolvedBone =
    preparePoseBones(context.body, [hand])(
      context.entry.pose,
    )[AutoMovieEngineBoneIndex[hand]]!;
  const entry: IAutoMovieRigidTransform = {
    position: displayed.worldPosition,
    rotation: displayed.worldRotation,
  };
  const grip: ReturnType<typeof prepareHumanGripOnAt> = prepareHumanGripOnAt(
    { prop: (): IAutoMovieMotionHumanPropReader => local },
    context.body,
    { subject: prop, affordance: site.id, side, bend: ZERO },
    film,
  );
  if (!grip.success) return grip;
  const sampled: ReturnType<typeof grip.value> = grip.value(film);
  if (!sampled.success) return withContactWarnings(sampled, grip);
  const contact: IAutoMovieVector3 = sampled.value.goal.contact!;
  const wrist: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(entryFrame)(entry);
  const point: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
    wrist,
  )(contact);
  const gap: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(point, site.frame.translation),
  );
  if (gap > AutoMovieEngineFilmTolerance.SITE)
    return refuseHumanMotion({
      kind: "affordance",
      axis: `holders[${index}].site`,
      value: site.id,
      reason: `${context.subject}'s ${side} entry grip is on a different point of "${prop}"`,
      fix: "name the site already in that hand",
    }, film, AutoMovieEngineRigidTransform.preparePoint(entryFrame)(point));
  if (
    AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(opening.position, entryFrame.position),
    ) > AutoMovieEngineFilmTolerance.SITE ||
    AutoMovieEngineQuaternion.angle(opening.rotation, entryFrame.rotation) >
      (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "path[0].pose",
      value: opening,
      reason: "the shared path would jump from the held prop's entry pose",
      fix: "start the path at the prop's displayed entry pose",
    }, film, opening.position);
  const value: IShareBinding = {
    wrist,
    contact,
    fingers: prepareHumanGripFingers(side)(context.entry.pose),
  };
  return withContactWarnings({ ...sampled, value }, grip);
}
