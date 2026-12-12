import type {
  IAutoMovieMotionHumanArmPlanned,
} from "@automovie/interface";

import { HUMAN_ARM_PREPARATION_ABORT } from "../../arm-pose-planning/HUMAN_ARM_PREPARATION_ABORT";
import { handover as stationarySeatAdmissionHandover } from "../../locomotion/stationary-seat-admission/handover";
import type { IHandover as IPreparePaceHumanMotionHandover } from "./IHandover";
import type { IResults as IPreparePaceHumanMotionResults } from "./IResults";

/** One preparation borrows the previous solutions and owns its writes. */
export function handover(
  previous: IPreparePaceHumanMotionResults | undefined,
  refuse?: IPreparePaceHumanMotionHandover[typeof HUMAN_ARM_PREPARATION_ABORT],
): IPreparePaceHumanMotionHandover {
  let ordinal: number = 0;
  const warm: readonly IAutoMovieMotionHumanArmPlanned.IWarm[] =
    previous?.arms ?? [];
  return {
    ...stationarySeatAdmissionHandover(previous?.seats),
    warm,
    last: [...warm],
    next: (): number => ordinal++,
    ...(refuse === undefined ? {} : { [HUMAN_ARM_PREPARATION_ABORT]: refuse }),
  };
}
