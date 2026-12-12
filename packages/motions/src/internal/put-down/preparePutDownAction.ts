import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPutDown,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { custodyPreparePutDown } from "../custody/custodyPreparePutDown";
import { PUT_DOWN_CUTS } from "./PUT_DOWN_CUTS";

/** Prepare the normal placement template with its socket and approach findings. */
export function preparePutDownAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPutDown.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const staged: ReturnType<typeof custodyPreparePutDown> = custodyPreparePutDown(context);
  if (!staged.success) return staged;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...staged.value,
    family: "putDown",
    interrupts: PUT_DOWN_CUTS,
    overlay: true,
  });
  return staged.warnings === undefined ? prepared
    : { ...prepared, warnings: [...staged.warnings, ...(prepared.warnings ?? [])] };
}
