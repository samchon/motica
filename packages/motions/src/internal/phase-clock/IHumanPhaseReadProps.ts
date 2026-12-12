import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanVariation } from "@automovie/interface";

import type { IHumanPhaseAlias } from "./IHumanPhaseAlias";

/**
 * What the readers add to a clock: each alias with the instant it names, the
 * instants that emit no event, and the variation reads to report.
 */
export interface IHumanPhaseReadProps {
  /** Film placement when this clock belongs to a performed action. */
  placement?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">;
  aliases: readonly IHumanPhaseAlias[];
  silent: readonly string[];
  uses: readonly IAutoMovieMotionHumanVariation.IUse[];
}
