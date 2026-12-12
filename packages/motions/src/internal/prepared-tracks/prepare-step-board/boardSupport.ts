import type {
  IAutoMovieMotionHumanPropReader,
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import type { Support } from "./Support";
import { siteRefusal } from "./siteRefusal";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";

/** Bind the material support address carried by a landing target. */
export function boardSupport(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
  side: AutoMovieHumanSide,
): IAutoMovieResult<Support, IAutoMovieMotionError, null> {
  if (target.type === "world")
    return { success: true, value: { kind: "ground", height: target.transform.position.y } };
  if (target.type === "offset") {
    const support: ReturnType<typeof boardSupport> = boardSupport(context, target.of, side);
    if (!support.success || support.value.kind !== "prop" || target.axes !== "world") return support;
  }
  if (target.type === "root" || target.type === "site") {
    const subject: string | undefined = target.entity;
    if (subject !== undefined && subject !== context.subject) {
      const carrier: IAutoMovieResult<IAutoMovieMotionHumanPropReader, IAutoMovieMotionError, null> = readHumanValidation(context, () => context.prop(subject));
      if (!carrier.success) return carrier;
      return {
        success: true,
        value: {
          kind: "prop",
          subject,
          ...(target.type === "site" ? { point: target.site } : {}),
        },
      };
    }
  }
  return siteRefusal(context, "onto", side);
}
