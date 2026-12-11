import type { IAutoMovieMotionError, IAutoMovieMotionHumanScene, IAutoMovieResult } from "@automovie/interface";

import { AutoMovieMotionHumanVehicleRiding } from "../../carrier/AutoMovieMotionHumanVehicleRiding";
import type { AutoMovieMotionHumanChainCore } from "../../chain/AutoMovieMotionHumanChainCore";
import { AutoMovieMotionHumanSeatedTransitions } from "../../everyday/AutoMovieMotionHumanSeatedTransitions";
import { AutoMovieMotionHumanStageFight } from "../../striking/AutoMovieMotionHumanStageFight";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Carry the seat and legs while a single held prop follows its display cue. */
export function sceneMountedPropDisplay<Chain extends AutoMovieMotionHumanChainCore>(
  chain: Chain,
  props: IAutoMovieMotionHumanScene.IMountedPropDisplay,
  anchor?: string,
): IAutoMovieResult<Chain, IAutoMovieMotionError, null> {
  const { mount, ride, display, cue }: IAutoMovieMotionHumanScene.IMountedPropDisplay =
    props;
  const site: string | undefined = ride.hands?.[display.hand];
  if (site !== undefined)
    return refuseHumanMotion({
      performer: chain.subject,
      kind: "affordance",
      axis: `ride.hands.${display.hand}`,
      value: site,
      reason: "the display hand keeps its prop throughout the ride",
      fix: "assign the carrier's hand site to the other hand",
    });
  const seated: Chain =
    mount === undefined
      ? chain
      : chain.play({
          name: "sitCarried",
          template: AutoMovieMotionHumanSeatedTransitions.sitCarried,
          params: mount,
        });
  const value: Chain = seated
    .play({
      name: "rideSeated",
      template: AutoMovieMotionHumanVehicleRiding.rideSeated,
      params: ride,
    })
    .over((overlay: Chain): Chain => {
      const playing: Chain = overlay.play({
        name: "propCue",
        template: AutoMovieMotionHumanStageFight.propCue,
        params: display,
        ...(anchor === undefined ? {} : { anchor }),
      });
      return cue === undefined ? playing : playing.sync({ ...cue, align: "accent" });
    });
  return { success: true, value };
}
