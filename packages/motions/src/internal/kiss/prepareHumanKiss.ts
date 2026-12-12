import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanKiss,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanKissAction } from "./prepareHumanKissAction";

/**
 * Bring the lips to a partner's region, or share a presented-hand kiss.
 * @param context The performer, partner, region, hold and optional role.
 * @returns The prepared approach, contact and parting.
 */
export function prepareHumanKiss(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKiss.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const result: ReturnType<typeof prepareHumanKissAction> = prepareHumanKissAction(context);
  return result.success
    ? withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, { ...result.value, family: "kiss" }), result)
    : result;
}
