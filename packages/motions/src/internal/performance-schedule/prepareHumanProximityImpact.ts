import { AutoMovieEngineMotionBound } from "@automovie/engine";
import type {
  IAutoMovieIntent,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionInterval,
  IAutoMovieVector3,
} from "@automovie/interface";

import { findHumanPerson } from "../action-placement";
import { prepareHumanDisplaySpeed } from "../human-performance-reading/display/prepareHumanDisplaySpeed";
import { REACTION as HUMAN_PERCEPTION_REACTION } from "../law/human-perception/REACTION";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { ORIGIN } from "../reference-frames/ORIGIN";
import type { BindImpact } from "./prepare-human-proximity-impact/BindImpact";
import type { ImpactResult } from "./prepare-human-proximity-impact/ImpactResult";
import type { ReadPoint } from "./prepare-human-proximity-impact/ReadPoint";
import { path } from "./prepare-human-proximity-impact/path";
import { sphere } from "./prepare-human-proximity-impact/sphere";
import { prepareRotatingHumanProximityPath } from "./prepareRotatingHumanProximityPath";

/**
 * Bind proximity for a certified pelvis point against a world point or a
 * placed partner that holds over the perceived window.
 */
export function prepareHumanProximityImpact(
  self: IHumanPerformanceState,
  person: IAutoMovieMotionHumanSegment.IPerson,
  segment: IAutoMovieMotionHumanSegment,
  cut: IAutoMovieIntent.IProximity,
  window: IAutoMovieMotionInterval,
  additionalDisplay: (subject: string) => boolean,
  maximumBracket: number,
): BindImpact | undefined {
  const radius: number = cut.distance / 2;
  const { target }: IAutoMovieIntent.IProximity = cut;
  const site = person.performer.body.surfaces.regions[cut.effector];
  if (
    radius <= 0 ||
    radius === Infinity ||
    window.end <= window.start ||
    site.bone !== "hips" ||
    additionalDisplay(person.performer.subject) ||
    (target.kind !== "person" &&
      (target.kind !== "point" || target.frame !== "world"))
  )
    return undefined;
  const velocity: IAutoMovieVector3 | undefined = prepareHumanDisplaySpeed(
    person,
    segment,
    window,
  );
  const effectorPath = velocity !== undefined
    ? (read: ReadPoint) => path(window, read(window.start), velocity)
    : prepareRotatingHumanProximityPath(person, segment, site, window);
  if (effectorPath === undefined) return undefined;
  if (target.kind === "person") {
    if (target.subject === person.performer.subject) return undefined;
    const partner: IAutoMovieMotionHumanSegment.IPerson | undefined =
      findHumanPerson(self, target.subject);
    const last: IAutoMovieMotionHumanSegment | undefined =
      partner?.segments.at(-1);
    if (
      partner === undefined ||
      last === undefined ||
      partner.intended.length !== partner.segments.length ||
      partner.ready !== undefined ||
      partner.layers.length !== 0 ||
      partner.overlays.length !== 0 ||
      partner.holds.length !== 0 ||
      partner.performer.body.surfaces.regions[target.region].bone !== "hips" ||
      last.motion.physical === true ||
      window.start - HUMAN_PERCEPTION_REACTION < last.end ||
      additionalDisplay(target.subject)
    )
      return undefined;
  }

  // A distance gate between material points is a sphere pair whose radii sum
  // to the gate. Both centers use the existing displayed point readers.
  const geometry = AutoMovieEngineMotionBound.timeOfImpact(
    sphere("effector", radius),
    sphere("target", cut.distance - radius),
  );
  if (!geometry.success || geometry.value === null) return undefined;
  const bind = geometry.value;
  return (effector, target): ImpactResult | undefined => {
    const impact = bind.preparePaths(
      effectorPath(effector),
      path(window, target(window.start), ORIGIN.position),
    );
    return impact.success && impact.value !== null
      ? impact.value.first(
          window,
          velocity === undefined ? maximumBracket : undefined,
        )
      : undefined;
  };
}
