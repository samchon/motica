import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionTarget,
} from "@automovie/interface";

import { findHumanPersonSlot } from "../../action-placement/findHumanPersonSlot";
import { prepareHumanPerformanceBones } from "../../human-performance-reading/prepareHumanPerformanceBones";
import { prepareAvailableHumanReadTime } from "../../frame-composition/prepareAvailableHumanReadTime";
import { refuseMissingHumanPerformer } from "../../human-performance-reading/refuseMissingHumanPerformer";
import { REACTION as HUMAN_PERCEPTION_REACTION } from "../../law/human-perception/REACTION";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import type { HumanAimReader } from "../HumanAimReader";
import { prepareSelfAim } from "./prepareSelfAim";
import { readHumanRegionTangent } from "./readHumanRegionTangent";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The aim at another performer's region, or at one's own.
 */
export function preparePersonAim(
  self: IHumanPerformanceState,
  target: Extract<IAutoMovieMotionTarget, { kind: "person" }>,
  aimer: IAutoMovieMotionHumanPerformanceAim.IOwn,
  meetings: readonly (number | undefined)[] | undefined,
): HumanAimReader {
  // The aiming performer's own body is its own, as a `self` target's.
  if (aimer.subject !== undefined && target.subject === aimer.subject)
    return prepareSelfAim(aimer, target.region, target.tangent);
  const index: number = findHumanPersonSlot(self, target.subject);
  const person: IAutoMovieMotionHumanSegment.IPerson | undefined = self.people[index];
  if (person === undefined) {
    const missing: ReturnType<typeof refuseMissingHumanPerformer> =
      refuseMissingHumanPerformer(self, target.subject);
    return (t: number): ReturnType<HumanAimReader> => refuseHumanMotion(missing, t);
  }
  const selected: ReturnType<typeof readHumanRegionTangent> =
    readHumanRegionTangent(person.performer.body, target.region, target.tangent);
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
      value: target.region,
      feasible: { kind: "alternatives", values: Object.keys(person.performer.body.surfaces.regions) },
      reason: target.subject + "'s body has no region named " + target.region,
      fix: "aim at one of the regions the body declares",
    }, t);
  const when: ReturnType<typeof prepareAvailableHumanReadTime> =
    prepareAvailableHumanReadTime(self, person, (): string => "target.subject", meetings?.[index]);
  const bones: ReturnType<typeof prepareHumanPerformanceBones> =
    prepareHumanPerformanceBones(
      self,
      target.subject,
      [region.bone],
    );
  const place: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace> =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(region);
  return (t: number): ReturnType<HumanAimReader> => {
    const perceived: ReturnType<typeof when> = when(t - HUMAN_PERCEPTION_REACTION);
    if (!perceived.success) return perceived;
    // A person is followed as a person follows one: where the performer
    // perceived them a reaction time earlier. Read at the same instant,
    // two performers aiming at each other would each read the posture
    // still being solved.
    const placed: IAutoMovieHumanoidSurfaces.IPlaceResult = place(
      bones(perceived.value)[AutoMovieEngineBoneIndex[region.bone]]!,
    );
    return { ...perceived, value: { point: placed.point, normal: placed.normal } };
  };
}
