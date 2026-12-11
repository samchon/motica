import { AutoMovieEngineBoneIndex, AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieResolvedBones,
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";

/** Read a material sole or ball point on the displayed entry foot. */
export function entryFootPoint(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  point: "ball" | "sole",
): IAutoMovieVector3 {
  const socket: IAutoMovieHumanoidSurfaces.IFrame =
    context.body.surfaces.sockets[`${point}${side === "left" ? "Left" : "Right"}`];
  const bones: IAutoMovieResolvedBones = preparePoseBones(context.body, [socket.bone])(context.entry.pose);
  return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket)(
    bones[AutoMovieEngineBoneIndex[socket.bone]]!,
  );
}
