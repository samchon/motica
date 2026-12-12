import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionInterval,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { findHumanAnchor } from "../../action-placement";
import { previewHumanMotion } from "../../action-placement/previewHumanMotion";
import { composeHumanPerson } from "../../frame-composition/composeHumanPerson";
import { recordHumanMotionFinding } from "../../human-refusal-diagnostics/recordHumanMotionFinding";
import { recordHumanRefusal } from "../../human-refusal-diagnostics/recordHumanRefusal";
import { clearHumanDrivenProps } from "../../object-articulation/clearHumanDrivenProps";
import { composeHumanSegment } from "../../part-composition/composeHumanSegment";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { prepareHumanBearingDisplay } from "../prepareHumanBearingDisplay";
import { prepareHumanPerformanceBones } from "../prepareHumanPerformanceBones";
import { readHumanPerformancePerson } from "../readHumanPerformancePerson";
import { isHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

/**
 * Have each action verify its contacts with other performers on what is
 * displayed.
 */
export function verify(self: IHumanPerformanceState): void {
  const rejected = new Map<IAutoMovieMotionHumanSegment.IPerson, IAutoMovieMotionHumanSegment[]>();
  for (const person of self.people) {
    const { subject } = person.performer;
    function prepareBones(
      requested?: readonly AutoMovieHumanoidBone[],
    ): (t: number) => IAutoMovieResolvedBones {
      return prepareHumanPerformanceBones(self, subject, requested);
    }
    for (const segment of [...person.segments, ...person.overlays]) {
      if (segment.attempted === true) continue;
      const { motion, entryTime, end } = segment;
      let refused: boolean = false;
      for (const track of motion.tracks)
        if (track.type === "posture") {
          try {
            const findings: readonly IAutoMovieMotionError[] | undefined =
              track.verifyDisplayed?.(prepareBones, { start: entryTime, end }, (window, anchor) =>
                translation(person, segment, window, anchor),
              );
            for (const finding of findings ?? []) {
              recordHumanMotionFinding(self, finding);
              if (finding.severity === "error") refused = true;
            }
          } catch (error) {
            if (!(isHumanMotionAbort(error))) throw error;
            recordHumanRefusal(self, error);
            refused = true;
          }
        }
      if (refused) {
        const actions = rejected.get(person);
        if (actions === undefined) rejected.set(person, [segment]);
        else actions.push(segment);
      }
    }
  }
  for (const [person, segments] of rejected) {
    for (const segment of segments) {
      const tracks: typeof segment.motion.tracks = segment.motion.tracks;
      segment.attempted = true;
      segment.motion = previewHumanMotion(segment.motion);
      segment.composed = composeHumanSegment(person, segment);
      clearHumanDrivenProps(self, segment, tracks);
    }
    composeHumanPerson(person);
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
