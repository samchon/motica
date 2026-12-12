import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { admitDriveOrder } from "./ordered";

/**
 * A hand gathering a soft prop: the fingers close into the cloth wherever
 * another part brings the hand, hold it, and let go.
 */
export function gripSoft<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.ISoft<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const duration: number = props.phases.end;
  const start: number = props.phases.time(props.time);
  const end: number = props.phases.time(props.end);
  if (props.start !== undefined) {
    const reaches: ReturnType<typeof admitDriveOrder> =
      admitDriveOrder("at", props.phases.time(props.start), start, false, context.offset + start);
    if (!reaches.success) return reaches;
  }
  const releases: ReturnType<typeof admitDriveOrder> = admitDriveOrder("until", start, end, true, context.offset + end);
  if (!releases.success) return releases;
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop, start);
  if (!binding.success) return withContactWarnings(binding, releases);
  if (props.particle !== undefined && binding.value.prop.soft === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: props.prop,
      reason: "a material particle must belong to a soft prop",
      fix: "name a prop with a soft domain",
    }, context.offset + start);
  const shaped: ReturnType<typeof AutoMovieMotionHumanHand.shape> =
    AutoMovieMotionHumanHand.shape(context, {
      phases: props.phases,
      side: props.side,
      shape: "fist",
      start: props.start ?? props.time,
      end: props.end,
    });
  if (!shaped.success) return withContactWarnings(shaped, releases);
  const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    shaped.value,
    prepareHumanPart({
      contacts: [
        {
          part: `${props.side}Hand`,
          kind: "grip",
          start: start / duration,
          end: end / duration,
          support: {
            kind: "prop",
            subject: props.prop,
            ...(props.particle === undefined ? {} : { materialParticle: props.particle }),
          },
        },
      ],
    }),
  ]);
  return withContactWarnings({ ...shaped, value }, releases);
}
