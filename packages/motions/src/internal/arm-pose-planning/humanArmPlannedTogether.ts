import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmPlanned,
} from "@automovie/interface";

import { HUMAN_ARM_PREPARATION_ABORT } from "./HUMAN_ARM_PREPARATION_ABORT";
import type { IHumanArmPreparationAbort } from "./IHumanArmPreparationAbort";

/**
 * A group for arms moved together.
 * Parameter handover: The action's handover between its plans
 * (`IHumanActionContext.handover`): the group reads the last plan's
 * solutions from it and writes its own into it. Absent, the group hands
 * nothing on.
 * Parameter stretches: Whether the group's span is its law's own, lengthened by a
 * slower tempo (`ITogether.stretches`).
 * Parameter tempo: The explicit replanning multiplier on elapsed time, 1 by
 * default.
 * Parameter ordinal: The group's place among its plan's groups, which keys what
 * it hands on; absent, it is keyed by its arms alone.
 * Returns: The empty group.
 */
export function humanArmPlannedTogether(
  handover?: IAutoMovieMotionHumanActionContext.IHandover & IHumanArmPreparationAbort,
  stretches?: boolean,
  tempo?: number,
  ordinal?: number,
): IAutoMovieMotionHumanArmPlanned.ITogether & IHumanArmPreparationAbort {
  const index: number | undefined = ordinal ?? handover?.next();
  let members: number = 0;
  const refuse = handover?.[HUMAN_ARM_PREPARATION_ABORT];
  return {
    nextMember: (): number => members++,
    ...(handover === undefined ? {} : { warm: handover.warm, last: handover.last }),
    ...(refuse === undefined ? {} : { [HUMAN_ARM_PREPARATION_ABORT]: refuse }),
    ...(stretches === true ? { stretches } : {}),
    ...(tempo === undefined ? {} : { tempo }),
    ...(index === undefined ? {} : { ordinal: index }),
  };
}
