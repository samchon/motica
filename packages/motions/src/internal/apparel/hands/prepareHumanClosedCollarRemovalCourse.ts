import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareHumanCollidersPlaced } from "../../collider-placement/prepareHumanCollidersPlaced";
import { prepareStrikingRegion } from "../../striking-body/prepareStrikingRegion";
import type { HumanThreadInput } from "../overhead/HumanThreadInput";
import type {
  IHumanClosedCollarRemovalCourse as IRemovalCourse,
} from "../overhead/IHumanClosedCollarRemovalCourse";
import { CLOSED_COLLAR_HEAD as HEAD } from "./CLOSED_COLLAR_HEAD";
import { CLOSED_COLLAR_UPPER as UPPER } from "./CLOSED_COLLAR_UPPER";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { readWardrobeAffordance } from "./readWardrobeAffordance";
import { wardrobeFinding } from "./wardrobeFinding";
import { wardrobeOpeningMidpoint } from "./wardrobeOpeningMidpoint";

/**
 * Reverse the rigid axial passage of `prepareHumanReachClosedCollar` about
 * the displayed wear pose. The projected head footprint stays fixed as the
 * collar translates along the opening's normal.
 */
function course(
  context: IAutoMovieMotionHumanActionContext,
  { held, garment, opening }: HumanThreadInput,
  closure?: number,
): IAutoMovieResult<IRemovalCourse, IAutoMovieMotionError, null> {
  if (held === undefined || context.entry.holds[held.hand] !== undefined)
    return refuseHumanMotion(wardrobeFinding("opening", opening, "a free hand must take the collar at its declared handle"));
  if (context.carrier !== undefined || context.beneath?.length)
    return refuseHumanMotion(wardrobeFinding("base", context.subject, "a rigid collar removal needs a stationary head and neck"));
  const reader: IAutoMovieMotionHumanPropReader = context.prop(garment);
  const { prop }: IAutoMovieMotionHumanPropReader = reader;
  const shapes: readonly IAutoMoviePhysicalShape[] = prop.shapes ?? [];
  if (prop.fixed || prop.soft !== undefined || prop.hasArticulations ||
      (prop.articulate !== undefined && prop.hasArticulations !== false) || prop.poseAt !== undefined || prop.point !== undefined ||
      prop.motion !== undefined || prop.tracks?.length || prop.tethers?.length || shapes.length === 0)
    return refuseHumanMotion(wardrobeFinding("opening", opening, "the collar needs a rigid rim and a fixed local aperture"));
  const wornAt: number = closure === undefined
    ? context.entry.time
    : context.offset + closure;
  const wearer: ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["wearerAt"]>> = reader.wearerAt?.(
    wornAt,
  );
  if (wearer?.subject !== context.subject || wearer.bone !== "neck")
    return refuseHumanMotion(wardrobeFinding("opening", opening, "the displayed collar must be worn on this performer's neck at capture"), wornAt);
  const admitted = readWardrobeAffordance(
    prop,
    opening,
    "aperture",
  );
  if (!admitted.success) return admitted;
  const aperture = admitted.value;
  const grip = readWardrobeAffordance(
    prop,
    held.site,
    "handle",
  );
  if (!grip.success) return grip;
  const midpoint = wardrobeOpeningMidpoint(aperture);
  if (!midpoint.success) return midpoint;
  const local = midpoint.value;
  const seated: IAutoMovieRigidTransform = reader.frame(wornAt);
  const socket: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(seated)(
    local,
  );
  const axis: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareDirection(socket)(
    { x: 0, y: 0, z: 1 },
  );
  const requested: readonly AutoMovieHumanoidBone[] = closure === undefined
    ? HEAD
    : UPPER;
  const bones: IAutoMovieResolvedBones = preparePoseBones(context.body, requested)(
    context.entry.pose,
  );
  const crown: IAutoMovieVector3 = prepareStrikingRegion(context.body, "crown")(
    bones,
  ).point;
  const neck: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    prepareStrikingRegion(context.body, "nape")(bones).point,
    prepareStrikingRegion(context.body, "throat")(bones).point,
  )(0.5);
  const up: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(crown, neck),
  );
  const film: number = AutoMovieEngineFilmTolerance.RIGID;
  if (AutoMovieEngineVector3.dot(axis, up) < Math.cos(AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI / 180))
    return refuseHumanMotion(wardrobeFinding("opening", opening, "the worn aperture must face up the displayed neck axis"), wornAt, socket.position);
  const colliders: readonly IAutoMovieMotionHumanColliders.IPlaced[] =
    prepareHumanCollidersPlaced(context.body, requested)(bones);
  const project: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
    AutoMovieEngineRigidTransform.prepareRelative(socket);
  let high: number = -Infinity;
  for (const { bone, pose, shapes: parts } of colliders) {
    if (bone !== "head") continue;
    const at: IAutoMovieRigidTransform = project(pose);
    for (const shape of parts) {
      const { min, max }: IAutoMoviePhysicalShapeBounds.IResult = AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(
        at,
      );
      if (Math.max(-min.x, max.x) > aperture.width! / 2 + film ||
          Math.max(-min.y, max.y) > aperture.height! / 2 + film)
        return refuseHumanMotion(wardrobeFinding("reach", opening, "the displayed head does not fit through the worn collar's aperture"), wornAt, socket.position);
      high = Math.max(high, max.z);
    }
  }
  if (high <= 0) return refuseHumanMotion(wardrobeFinding("opening", opening, "the displayed collar must start below the crown"), wornAt, socket.position);
  const inSocket: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.inverse(
    local,
  );
  const low: number = Math.min(0, ...shapes.map((shape: IAutoMoviePhysicalShape): number =>
    AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(inSocket).min.z,
  ));
  const value: IRemovalCourse = {
    target: { type: "site", entity: garment, site: held.site },
    handle: AutoMovieEngineRigidTransform.preparePoint(seated)(
      grip.value.frame.translation,
    ),
    seated,
    raised: {
      position: AutoMovieEngineVector3.addScaled(
        seated.position,
        axis,
        high - low + film,
      ),
      rotation: seated.rotation,
    },
    shapes,
    colliders,
  };
  return { success: true, value };
}

export { course as prepareHumanClosedCollarRemovalCourse };
