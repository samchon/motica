import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import type { IHandover as IStationarySeatAdmissionHandover } from "../../locomotion/stationary-seat-admission/IHandover";
import type { IHumanArmPreparationAbort } from "../../arm-pose-planning/IHumanArmPreparationAbort";

export interface IHandover
  extends
    IAutoMovieMotionHumanActionContext.IHandover,
    IHumanArmPreparationAbort,
    IStationarySeatAdmissionHandover {}
