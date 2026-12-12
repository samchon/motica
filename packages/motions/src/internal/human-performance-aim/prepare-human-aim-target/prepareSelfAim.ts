import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidRegion,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { HumanAimReader } from "../HumanAimReader";
import { readHumanRegionTangent } from "./readHumanRegionTangent";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The aim at the performer's own region.
 */
export function prepareSelfAim(
  own: IAutoMovieMotionHumanPerformanceAim.IOwn,
  name: AutoMovieHumanoidRegion,
  tangent?: IAutoMovieHumanoidSurfaces.ITangent,
): HumanAimReader {
  // The region's frame, or the surface point a tangent offset lays beside it.
  const selected: ReturnType<typeof readHumanRegionTangent> =
    readHumanRegionTangent(own.body, name, tangent);
  if (!selected.success)
    return (t: number): ReturnType<HumanAimReader> => ({
      ...selected,
      errors: selected.errors.map((finding: (typeof selected.errors)[number]): (typeof selected.errors)[number] => ({
        ...finding, location: { ...finding.location, filmTime: t },
      })),
    });
  const region: IAutoMovieHumanoidSurfaces.IFrame | undefined = selected.value;
  if (region === undefined)
    return (t: number): ReturnType<HumanAimReader> => refuseHumanMotion({
      kind: "parameter",
      axis: "target.region",
      value: name,
      feasible: {
        kind: "alternatives",
        values: Object.keys(own.body.surfaces.regions),
      },
      reason: `the performer's body has no region named ${name}`,
      fix: "aim at one of the regions the body declares",
    }, t);
  const place: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace
  > =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
      region,
    );
  const bones: ReturnType<typeof own.prepareBones> = own.prepareBones([
    region.bone,
  ]);
  const index: number = AutoMovieEngineBoneIndex[region.bone];
  return (
    _: number,
    posture: IAutoMovieMotionHumanPosture,
  ): ReturnType<HumanAimReader> => {
    const placed: IAutoMovieHumanoidSurfaces.IPlaceResult = place(
      bones(posture)[index]!,
    );
    return { ...selected, value: { point: placed.point, normal: placed.normal } };
  };
}
