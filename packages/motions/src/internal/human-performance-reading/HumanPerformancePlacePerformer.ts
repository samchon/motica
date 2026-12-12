import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { findHumanPersonSlot } from "../action-placement/findHumanPersonSlot";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import {
  prepareHumanPerformancePerformer,
} from "./prepareHumanPerformancePerformer";
import { refuseHumanMissing } from "./refuseHumanMissing";

/**
 * The reader of another performer a placed action's context gives
 * (`IAutoMovieMotionHumanActionContext.performer`): the performer's body, and
 * its bones, root and posture at a film second as the performance shows them, a
 * partner of the action's own group read no later than the end of its placed
 * actions (`meetings`); the action's own performer is read as it entered the
 * action (`ownBones`), since its displayed bones there are the posture still
 * being solved.
 * Parameter self: The resolving performance.
 * Parameter own: The placed action's performer.
 * Parameter prepareOwnBones: The preparation of the reader of the performer's own
 * entry bones.
 * Parameter meetings: The partners read no later than their placed actions' end.
 * Parameter named: The parameter an id was named through, for a refusal.
 * Returns: The reader by performer.
 * When no performer has the subject.
 */
export function HumanPerformancePlacePerformer(
  self: IHumanPerformanceState,
  own: string,
  prepareOwnBones: (
    requested?: readonly AutoMovieHumanoidBone[],
  ) => () => IAutoMovieResolvedBones,
  meetings: readonly (number | undefined)[] | undefined,
  named: (id: string, otherwise: string) => string,
): (subject: string, notice?: IAutoMovieMotionHumanActionContext["notice"]) => IAutoMovieMotionHumanPerformerReader {
  return (subject: string, notice?: IAutoMovieMotionHumanActionContext["notice"]): IAutoMovieMotionHumanPerformerReader => {
    const person: number = findHumanPersonSlot(self, subject);
    if (person === -1)
      throw refuseHumanMissing(
        "performer",
        subject,
        self.people.map(({ performer }): string => performer.subject),
        named(subject, "performer"),
      );
    function axis(): string {
      return named(subject, "performer");
    }
    const met: number | undefined = meetings?.[person];
    // The performer's own bones come from its entry pose. Its displayed pose
    // during this action still depends on the action being solved.
    return prepareHumanPerformancePerformer(
      self,
      self.people[person]!,
      axis,
      met,
      subject === own ? prepareOwnBones : undefined,
      notice,
    );
  };
}
