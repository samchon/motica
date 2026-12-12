import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareHumanCollidersPlaced } from "../../collider-placement/prepareHumanCollidersPlaced";
import { custodySiteExtent } from "../../prop-custody/custodySiteExtent";
import { prepareStrikingRegion } from "../../striking-body/prepareStrikingRegion";
import { wardrobeAffordanceFrame } from "../hands/wardrobeAffordanceFrame";
import type { IHelmetRoute } from "./IHelmetRoute";
import type { RigidOverHeadInput } from "./RigidOverHeadInput";
import { HEAD } from "./prepare-human-helmet-removal-route/HEAD";
import { UPPER } from "./prepare-human-helmet-removal-route/UPPER";
import { certifyLift } from "./prepare-human-helmet-removal-route/certifyLift";
import { refuse } from "./prepare-human-helmet-removal-route/refuse";
import { site } from "./prepare-human-helmet-removal-route/site";

/** Reverse the shell's crown-normal descent from its actual worn registration. */
function prepareRoute(
  context: IAutoMovieMotionHumanActionContext,
  props: RigidOverHeadInput,
  capture?: number,
): IAutoMovieResult<IHelmetRoute, IAutoMovieMotionError, null> {
  if (props.partner !== undefined && props.partner !== context.subject)
    return refuse("participant", "partner", props.partner, "this removal requires the wearer to take the helmet");
  if (context.carrier !== undefined || (context.beneath?.length ?? 0) !== 0)
    return refuse("base", "base", context.subject, "the head and upper body must stay in the displayed entry pose");
  if (context.entry.holds.left !== undefined || context.entry.holds.right !== undefined)
    return refuse("affordance", "prop", props.prop, "both hands need to be free at entry");

  const model: IAutoMovieMotionHumanPropReader = context.prop(props.prop);
  const { prop }: IAutoMovieMotionHumanPropReader = model;
  const shapes: readonly IAutoMoviePhysicalShape[] = prop.shapes ?? [];
  if (prop.fixed || prop.soft !== undefined || prop.hasArticulations ||
      (prop.articulate !== undefined && prop.hasArticulations !== false) ||
      prop.poseAt !== undefined || prop.point !== undefined || prop.motion !== undefined ||
      prop.tracks?.length || prop.tethers?.length || shapes.length === 0)
    return refuse("affordance", "prop", props.prop, "helmet removal needs an untethered rigid shell with fixed local colliders");

  // The prop's incoming path owns the exact capture during settlement.
  // Read the outgoing wearer and shell on the last second before that handoff.
  const second: number = capture === undefined
    ? context.entry.time
    : AutoMovieEngineMath.adjacentFloat64(context.offset + capture, false);
  const wearer: ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["wearerAt"]>> =
    model.wearerAt?.(second);
  if (wearer?.subject !== context.subject || wearer.bone !== "head")
    return refuse("affordance", "wear", props.wear, "the displayed helmet must be worn on this performer's head at capture");

  const socketSite = site(model, props.wear, "socket");
  if (!socketSite.success) return socketSite;
  const wear = socketSite.value;
  const braced = site(model, "brace", "handle");
  if (!braced.success) return braced;
  const held = site(model, "hold", "handle");
  if (!held.success) return held;
  const seated: IAutoMovieRigidTransform = model.frame(second);
  if (capture !== undefined) {
    const entry: IAutoMovieRigidTransform = model.frame(context.entry.time);
    if (AutoMovieEngineVector3.distance(entry.position, seated.position) > AutoMovieEngineFilmTolerance.RIGID ||
        AutoMovieEngineQuaternion.angle(entry.rotation, seated.rotation) * 180 / Math.PI >
          AutoMovieEngineFilmTolerance.SITE_ATTITUDE)
      return refuse("base", "base", context.subject, "the worn helmet moves between entry and capture");
  }
  const socket: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(seated)(
      wardrobeAffordanceFrame(wear),
    );
  const upward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    socket.rotation,
    { x: 0, y: -1, z: 0 },
  );
  const requested: readonly AutoMovieHumanoidBone[] = capture === undefined
    ? HEAD
    : UPPER;
  const bones: IAutoMovieResolvedBones = preparePoseBones(context.body, requested)(
    context.entry.pose,
  );
  const crown: ReturnType<ReturnType<typeof prepareStrikingRegion>> =
    prepareStrikingRegion(context.body, "crown")(bones);
  if (AutoMovieEngineVector3.distance(socket.position, crown.point) > AutoMovieEngineFilmTolerance.SITE ||
      AutoMovieEngineVector3.dot(upward, crown.normal) <
        Math.cos(AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI / 180))
    return refuse("affordance", "wear", props.wear, "the worn socket must sit on the displayed crown and face into it");
  const colliders: readonly IAutoMovieMotionHumanColliders.IPlaced[] =
    prepareHumanCollidersPlaced(context.body, requested)(bones);
  const project: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
    AutoMovieEngineRigidTransform.prepareRelative(socket);
  let crownHeight: number = -Infinity;
  for (const { bone, pose, shapes } of colliders) {
    if (bone !== "head") continue;
    const at: IAutoMovieRigidTransform = project(pose);
    for (const shape of shapes) {
      const bounds = AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(
        at,
      );
      crownHeight = Math.max(crownHeight, -bounds.min.y);
    }
  }
  if (crownHeight === -Infinity)
    return refuse("affordance", "wear", props.wear, "the displayed head needs collision geometry");
  const height: number =
    Math.max(0, crownHeight + custodySiteExtent(prop, wear.frame, "above")) +
    AutoMovieEngineFilmTolerance.SITE;
  const raised: IAutoMovieRigidTransform = {
    position: AutoMovieEngineVector3.addScaled(seated.position, upward, height),
    rotation: seated.rotation,
  };
  if (capture !== undefined) {
    const blocked = certifyLift(props.prop, shapes, colliders, seated, raised, upward);
    if (blocked !== undefined) return blocked;
  }
  return { success: true, value: { model, seated, raised, brace: braced.value, hold: held.value } };
}

export { prepareRoute as prepareHumanHelmetRemovalRoute };
