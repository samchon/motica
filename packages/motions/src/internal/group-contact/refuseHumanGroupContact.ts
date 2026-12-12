import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Refuse a group contact on its declaration axis. */
export function refuseHumanGroupContact(
  axis: string,
  value: unknown,
  reason: string,
  location?: IGroupContactLocation,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    performer: location?.subject,
    kind: "affordance",
    axis,
    value,
    reason,
    fix: "stage each performer on a certifiable path with clear bodies and coincident sites through its contact windows",
  }, location?.time, location?.point);
}

/** The affected performer and the contact's measured world witness. */
interface IGroupContactLocation {
  subject: string;
  time: number;
  point: IAutoMovieVector3;
}
