import {
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  IAutoMovieHumanHeadBackProfile,
  IAutoMovieHumanHeadLayout,
  IAutoMovieViewOutline,
} from "@automovie/interface";
import { humanResultReason } from "../../result/humanResultReason";

/** The back profile's owners for a person. */
export function humanHeadVaultBackProfile(
  plan: IAutoMovieHumanHeadLayout,
): IAutoMovieHumanHeadBackProfile.IProfile {
  let ring: IAutoMovieHumanHeadBackProfile.IProfile["ring"] = {
    y: plan.neck.backLevel,
    x: plan.neck.back,
    slope: plan.neck.backSlope,
  };
  if (plan.neck.curves !== undefined) {
    const neck: NonNullable<typeof plan.neck.curves> = plan.neck.curves;
    const sourceResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(neck.centre);
    if (!sourceResult.success)
      throw new Error(`Neck posterior origin: ${humanResultReason(sourceResult)}`);
    const source: IAutoMovieViewOutline.IOutline = sourceResult.value;
    const valueResult = AutoMovieEngineViewOutlineRead.value(
      source,
      neck.band[1],
    );
    if (!valueResult.success)
      throw new Error(`Neck posterior origin: ${humanResultReason(valueResult)}`);
    const value = valueResult.value;
    ring = { y: neck.band[1], x: value - neck.extents.back, slope: neck.slope };
  }
  return {
    centre: plan.centre,
    reach: plan.reach,
    occiput: plan.landmarks.occiput,
    vertex: plan.vertex,
    ring,
  };
}
