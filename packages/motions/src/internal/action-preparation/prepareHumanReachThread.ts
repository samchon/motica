import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanMaterialThread } from "../apparel/hands/prepareHumanMaterialThread";
import { prepareHumanThreadSleeve as prepareSleeve } from "../apparel/hands/prepareHumanThreadSleeve";
import { prepareHumanReachClosedCollar } from "../apparel/overhead/prepareHumanReachClosedCollar";
import { refuseHumanThreadTimes as threadTimes } from "../apparel/overhead/refuseHumanThreadTimes";
import { prepareHumanMaterialTrouser } from "../apparel/prepareHumanMaterialTrouser";
import { prepareHumanMaterialSock } from "../footwear/prepareHumanMaterialSock";
import { prepareHumanReachFootwear } from "../footwear/prepareHumanReachFootwear";
import { prepareHumanMaterialGlove } from "../prepared-tracks/prepareHumanMaterialGlove";
import { prepareHumanReachRemoveClosedCollar } from "../prepared-tracks/prepareHumanReachRemoveClosedCollar";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { placeHumanActionResult } from "./placeHumanActionResult";
import { prepareHumanPlan } from "./prepareHumanPlan";

/** Fit the staged wearable pass on the commanded clock. */
export function prepareHumanReachThread<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IThread<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const opening: number = props.phases.time(props.times.opening);
  const clear: number = props.phases.time(props.times.clear);
  const end: number = props.phases.end;
  if (opening <= 0 || clear <= opening || clear > end) return threadTimes(opening);
  if (props.material !== undefined) {
    const ready: number = props.phases.time(props.material.ready);
    if (ready <= 0 || ready >= opening) return threadTimes(ready);
    if (props.material.glove !== undefined)
      return prepareHumanMaterialGlove(context, props, props.material, {
        ready, opening, clear, end,
      });
    if (props.material.sock !== undefined)
      return prepareHumanMaterialSock(context, props, props.material, {
        ready, opening, clear, end,
      });
    if (props.material.trouser !== undefined) {
      const crossing: number = props.phases.time(
        props.material.trouser.crossing,
      );
      if (crossing <= opening || crossing >= clear) return threadTimes(crossing);
      return prepareHumanMaterialTrouser(context, props, props.material, {
        ready,
        opening,
        crossing,
        clear,
        end,
      });
    }
    return prepareHumanMaterialThread(context, props, props.material, {
      ready,
      opening,
      clear,
      end,
    });
  }
  if (props.limb === "head")
    return props.direction === "off"
      ? prepareHumanReachRemoveClosedCollar(context, props, { opening, clear, end })
      : prepareHumanReachClosedCollar(context, props, { opening, clear, end });
  const footwear = props.limb === "leftLeg" || props.limb === "rightLeg";
  const sleeve = footwear ? undefined : prepareSleeve(context, props);
  if (sleeve !== undefined && !sleeve.success) return sleeve;
  const placed = sleeve === undefined
    ? prepareHumanReachFootwear(context, props, { opening, clear, end })
    : sleeve.value.plan({ opening, clear, end });
  if (!placed.success) return placed;
  const channels: readonly AutoMovieMotionHumanChannel[] =
    props.limb === "leftLeg" || props.limb === "rightLeg"
      ? ["root", "trunk", "leftLeg", "rightLeg", "leftArm", "rightArm"]
      : props.held === undefined
        ? [props.limb === "leftArm" ? "leftArm" : "rightArm"]
        : ["leftArm", "rightArm"];
  const settled: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(placed, context);
  if (settled.value === null) return noHumanMotionValue(settled);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan(settled.value, {
    name: `thread.${props.limb}`,
    channels,
    start: 0,
    end,
  });
  return { ...settled, value };
}
