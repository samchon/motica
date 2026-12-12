import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanAquaticCrew,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAquaticCrew } from "../../authoring/AutoMovieMotionHumanAquaticCrew";
import { AutoMovieMotionHumanCue } from "../../perform/index";
import type { AutoMovieMotionHumanAquatic } from "../../sport/AutoMovieMotionHumanAquatic";

/**
 * Stage the contact timing for two rowers on one placed hull stroke.
 */
export function aquaticDoubleScull<Link extends string>(
  props: IAutoMovieMotionHumanAquaticCrew.IProps<Link>,
): IAutoMovieResult<
  AutoMovieMotionHumanAquatic.IDoubleScull,
  IAutoMovieMotionError | IAutoMovieConstraintError,
  null
> {
  const prepared: ReturnType<typeof AutoMovieMotionHumanAquaticCrew.prepareScull<Link>> = AutoMovieMotionHumanAquaticCrew.prepareScull(props);
  if (!prepared.success) return prepared;
  const stroke: IAutoMovieMotionHumanAquaticCrew.IPrepared = prepared.value;
  return {
    success: true,
    ...(prepared.warnings === undefined ? {} : { warnings: prepared.warnings }),
    value: {
      stroke,
      cues: AutoMovieMotionHumanCue.instants({
        instants: [
          { label: "catch", time: stroke.catch },
          { label: "extraction", time: stroke.extraction },
          { label: "nextCatch", time: stroke.nextCatch },
        ],
      }),
    },
  };
}
