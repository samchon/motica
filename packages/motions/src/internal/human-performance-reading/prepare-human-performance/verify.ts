import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionInterval,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { AutoMovieMotionHumanRefusal } from "../../../law/AutoMovieMotionHumanRefusal";
import { findHumanAnchor } from "../../action-placement";
import { warnHumanRefusal } from "../../human-refusal-diagnostics/warnHumanRefusal";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { prepareHumanBearingDisplay } from "../prepareHumanBearingDisplay";
import { prepareHumanPerformanceBones } from "../prepareHumanPerformanceBones";
import { readHumanPerformancePerson } from "../readHumanPerformancePerson";

/**
 * Have each action verify its contacts with other performers on what is
 * displayed.
 */
export function verify(self: IHumanPerformanceState): void {
  for (const person of self.people) {
    const { subject } = person.performer;
    function prepareBones(
      requested?: readonly AutoMovieHumanoidBone[],
    ): (t: number) => IAutoMovieResolvedBones {
      return prepareHumanPerformanceBones(self, subject, requested);
    }
    for (const segment of [...person.segments, ...person.overlays]) {
      const { motion, entryTime, end } = segment;
      for (const track of motion.tracks)
        if (track.type === "posture") {
          try {
            track.verifyDisplayed?.(prepareBones, { start: entryTime, end }, (window, anchor) =>
              translation(person, segment, window, anchor),
            );
          } catch (error) {
            if (!(error instanceof AutoMovieMotionHumanRefusal)) throw error;
            warnHumanRefusal(error);
          }
        }
    }
  }

  function translation(
    person: IAutoMovieMotionHumanSegment.IPerson,
    segment: IAutoMovieMotionHumanSegment,
    window: IAutoMovieMotionInterval,
    anchor?: string,
  ): IAutoMovieMotionHumanPreparedPosture.IRigidTranslation | undefined {
    if (anchor === undefined) return prepareHumanBearingDisplay(person, segment, window);
    const placed: ReturnType<typeof findHumanAnchor> = findHumanAnchor(
      self,
      anchor,
    );
    if (placed === undefined) return undefined;
    return prepareHumanBearingDisplay(
      readHumanPerformancePerson(self, placed.subject),
      placed,
      window,
    );
  }
}
