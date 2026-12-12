import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanEntry,
} from "../../authoring/AutoMovieMotionHumanEntry";
import { readHumanEntrySupport } from "./readHumanEntrySupport";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read whether the displayed hand is available at entry. */
export function admitHumanEntryFreeHand(
  context: IAutoMovieMotionHumanActionContext,
  props: AutoMovieMotionHumanEntry.IFree,
): IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, null> {
  const prop: string | undefined =
    props.side === "left"
      ? context.entry.holds.left
      : context.entry.holds.right;
  const borne: IAutoMovieMotionHumanEntryState.ISupport | null = readHumanEntrySupport(
    context,
    `${props.side}Hand`,
  );
  if (prop === undefined && borne === null) return { success: true, value: props.side };
  return refuseHumanMotion({
    kind: "affordance",
    axis: props.axis,
    value: prop ?? `${props.side}Hand`,
    reason:
      prop === undefined
        ? `the ${props.side} hand bears on a support as the act starts`
        : `the ${props.side} hand holds ${prop} as the act starts`,
    fix: `release the ${props.side} hand before the act, or use the other hand`,
  }, context.entry.time);
}
