import { HUMAN_ARM_PREPARATION_ABORT } from "./HUMAN_ARM_PREPARATION_ABORT";

/** Internal ownership of an arm-group abort during synchronous preparation. */
export interface IHumanArmPreparationAbort {
  [HUMAN_ARM_PREPARATION_ABORT]?: (group: string, abort: unknown, stretches?: boolean) => void;
}
