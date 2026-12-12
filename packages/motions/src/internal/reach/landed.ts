import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import type { IStrikeProfile } from "./IStrikeProfile";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A strike that lands past its peak: one minimum-jerk unit of length `D` over
 * `T` seconds, whose speed `30 u^2 (1 - u)^2 D / T` peaks at `1.875 D / T`, the
 * contact speed over the impact share, and falls to the impact share of it at
 * `u_c = (1 + sqrt(1 - sqrt(impact))) / 2`, where `16 u^2 (1 - u)^2` is the
 * share. The unit's rest of the way past the contact is the follow-through, so
 * `D = follow / (1 - s(u_c))` and `T = 1.875 D impact / speed`.
 */
export function landed(
  speed: number,
  impact: number,
  follow: number,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
  time: number = 0,
): IAutoMovieResult<IStrikeProfile, IAutoMovieMotionError, null> {
  const filmTime: number | undefined = context === undefined ? undefined : context.offset + time;
  if (impact <= 0 || impact > 1)
    return refuseHumanMotion({
      performer: context?.subject ?? "",
      kind: "parameter",
      axis: "impact",
      value: impact,
      feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
      reason: "the contact speed is a share of the peak above 0 and at most 1",
      fix: "state the share of the peak speed the strike lands at, such as 0.78 for a punch",
    }, filmTime);
  if (follow <= 0)
    return refuseHumanMotion({
      performer: context?.subject ?? "",
      kind: "parameter",
      axis: "follow",
      value: follow,
      feasible: { kind: "range", minimum: 0, maximum: Infinity, unit: "m" },
      reason:
        "a strike landing past its peak still moves at the contact, so it travels on past it",
      fix: "state a positive follow-through",
    }, filmTime);
  const contact: number = (1 + Math.sqrt(1 - Math.sqrt(impact))) / 2;
  const { share }: ReturnType<typeof AutoMovieEngineMotionSampling.prepareMinimumJerk> = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const covered: number = share(contact);
  const length: number = follow / (1 - covered);
  const duration: number = (1.875 * length * impact) / speed;
  return { success: true, value: {
    before: contact * duration,
    after: (1 - contact) * duration,
    degree: 5,
    acceleration:
      (60 * length * contact * (1 - contact) * (1 - 2 * contact)) / duration ** 2,
    along: (t: number): number =>
      length * (share(contact + t / duration) - covered),
  } };
}
