import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSharedCarry,
  IAutoMovieMotionPropLaunch,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareProp as humanPerformanceHoldPrepareProp } from "../human-contact-windows/human-performance-hold/prepareProp";
import { prepareReadHumanGrips } from "../human-contact-windows/prepareReadHumanGrips";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { SHARED_CLOCK } from "./admit-human-shared-carry/SHARED_CLOCK";
import { admitRole } from "./admit-human-shared-carry/admitRole";
import { sharedCarryFailure } from "./sharedCarryFailure";

/**
 * Admit every declared shared carry against the realized segments and their
 * custody: each role is a played grip on its handle with its closure, settle
 * and release cues; no other carrier holds the prop over the interval; no
 * launch takes it then; and the prepared path begins at the prop's displayed
 * closure frame.
 */
export function admitHumanSharedCarry(
  self: IHumanPerformanceState,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const segments: IAutoMovieMotionHumanSegment[] = [
    ...self.people,
  ].flatMap(
    (person: IAutoMovieMotionHumanSegment.IPerson): IAutoMovieMotionHumanSegment[] => [
      ...person.segments,
      ...person.overlays,
    ],
  );
  const errors: IAutoMovieMotionError[] = [];
  for (const { prop, sharedCarry } of self.props)
    for (const episode of [...sharedCarry]) {
      let accepted: boolean = true;
      for (const role of episode.roles) {
        const placed: ReturnType<typeof admitRole> = admitRole(self, episode, role, prop.frame.position);
        if (!placed.success) {
          errors.push(...placed.errors);
          accepted = false;
        }
      }
      if (accepted) {
        const matched: ReturnType<typeof admit> = admit(episode, prop.frame.position);
        if (!matched.success) {
          errors.push(...matched.errors);
          accepted = false;
        }
      }
      if (!accepted) sharedCarry.splice(sharedCarry.indexOf(episode), 1);
    }
  return errors.length === 0 ? { success: true, value: undefined } : { success: false, value: null, errors };

  function admit(episode: IAutoMovieMotionHumanSharedCarry.IPreparedEpisode, point: IAutoMovieVector3): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
      const grips: readonly IAutoMovieMotionHumanPerformanceState.IGrip[] =
        prepareReadHumanGrips(self, episode.prop)();
      if (
        grips.some(
          (grip: IAutoMovieMotionHumanPerformanceState.IGrip): boolean =>
            grip.start < episode.end &&
            grip.end > episode.start &&
            (grip.bone !== undefined ||
              grip.mount !== undefined ||
              grip.inHand !== undefined ||
              !episode.roles.some(
                (
                  role: IAutoMovieMotionHumanSharedCarry.IPreparedRole,
                ): boolean =>
                  role.subject === grip.subject &&
                  role.hand === grip.side &&
                  role.start <= grip.start + SHARED_CLOCK &&
                  grip.end <= role.end + SHARED_CLOCK,
              )),
        )
      )
        return sharedCarryFailure(
          episode,
          "remove the conflicting carrier from the shared interval",
          episode.start, point,
        );
      if (
        segments.some((segment: IAutoMovieMotionHumanSegment): boolean =>
          segment.motion.launches.some(
            (launch: IAutoMovieMotionPropLaunch): boolean => {
              const time: number = segment.offset + launch.time;
              return (
                launch.prop === episode.prop &&
                segment.entryTime <= time &&
                time <= segment.end &&
                episode.start <= time &&
                time < episode.end
              );
            },
          ),
        )
      )
        return sharedCarryFailure(
          episode,
          "place the prop's launch outside the shared interval",
          episode.start, point,
        );
      const previous: IAutoMovieRigidTransform = humanPerformanceHoldPrepareProp(
        self,
        episode.prop,
      )(episode.start);
      const first: IAutoMovieRigidTransform = episode.frame(episode.start);
      if (
        AutoMovieEngineVector3.distance(previous.position, first.position) >
          1e-6 ||
        AutoMovieEngineQuaternion.angle(previous.rotation, first.rotation) >
          0.001
      )
        return sharedCarryFailure(
          episode,
          "begin the prepared path at the prop's displayed closure frame",
          episode.start, point,
        );
      return { success: true, value: undefined };
  }
}
