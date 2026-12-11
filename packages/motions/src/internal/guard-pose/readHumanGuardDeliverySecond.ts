import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanGuard,
} from "@automovie/interface";

import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import {
  AutoMovieMotionHumanVariation,
} from "../../authoring/AutoMovieMotionHumanVariation";
import { readHumanGuardStance } from "./readHumanGuardStance";

/** Read delivery timing on the current stance and entry family. */
export function readHumanGuardDeliverySecond(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGuard.IDelivery,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const from: IAutoMovieMotionHumanEntryState.IFrom | undefined =
    context.entry.from;
  if (from !== undefined && from.family === props.family) {
    const contact: number =
      from.motion.events.find(
        (event: IAutoMovieMotionEvent): boolean =>
          event.name === props.contact,
      )?.time ?? from.share * from.motion.end;
    const value: number = Math.max(
      props.least,
      AutoMovieMotionHumanVariation.quantity(context, {
        range: props.same ? props.intervals.same : props.intervals.alternating,
      }).value - Math.max(0, from.share * from.motion.end - contact),
    );
    return { success: true, value };
  }
  function way(side: AutoMovieHumanSide): ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> {
    return AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb: `${side}Arm`,
      side,
      target: props.target,
      effector: { type: "hand", side, surface: "fist" },
    })(0);
  }
  const side: AutoMovieHumanSide = readHumanGuardStance(context).rear;
  const rear: ReturnType<typeof way> = way(side);
  if (!rear.success) return rear;
  const lone: number = AutoMovieMotionHumanVariation.quantity(context, {
    range: props.lone,
  }).value;
  if (rear.value.distance <= 0 || side === props.side) return { ...rear, value: lone };
  const active: ReturnType<typeof way> = way(props.side);
  if (!active.success) return withContactWarnings(active, rear);
  return withContactWarnings({
    ...active, value: (lone * active.value.distance) / rear.value.distance,
  }, rear);
}
