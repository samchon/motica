import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import type { IHumanGroupEndpoint as IEndpoint } from "./IHumanGroupEndpoint";
import type { IHumanGroupSite } from "./IHumanGroupSite";
import { refuseHumanGroupContact as refuse } from "./refuseHumanGroupContact";

export function prepareHumanGroupEndpoint(
  axis: string,
  cast: ReadonlyMap<string, IAutoMovieMotionHumanSegment.IPerson>,
  input: IAutoMovieMotionHumanPerformance.IGroupContactEndpoint,
): IAutoMovieResult<IEndpoint, IAutoMovieMotionError, null> {
  const body = cast.get(input.subject)?.performer.body;
  const surface = body?.surfaces.regions[input.region];
  if (body === undefined || surface === undefined)
    return refuse(
      axis, [input.subject, input.region], "a contact must name a surface region of a group member",
    );
  const index = AutoMovieEngineBoneIndex[surface.bone];
  if (body.rest[index] === undefined)
    return refuse(axis, input.region, "the contact region's bone must belong to the admitted rig");
  const read = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
    surface,
  );
  return {
    success: true,
    value: {
      ...input,
      bone: surface.bone,
      local: surface.point,
      point: (bones: IAutoMovieResolvedBones): IHumanGroupSite => read(bones[index]!),
    },
  };
}
