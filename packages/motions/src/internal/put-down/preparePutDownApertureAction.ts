import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { PUT_DOWN_CUTS } from "./PUT_DOWN_CUTS";

/** Prepare a placement through an opening with the put-down's cuts. */
export function preparePutDownApertureAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCustody.IPutDownAperture>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const staged: ReturnType<typeof AutoMovieMotionHumanCustody.preparePutDownAperture> =
    AutoMovieMotionHumanCustody.preparePutDownAperture(context);
  if (!staged.success) return staged;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      ...staged.value,
      family: "putDown",
      interrupts: PUT_DOWN_CUTS,
      overlay: true,
    });
  return staged.warnings === undefined ? prepared
    : { ...prepared, warnings: [...staged.warnings, ...(prepared.warnings ?? [])] };
}
