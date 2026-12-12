import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { humanCustodyGrip } from "../prop-custody/humanCustodyGrip";
import { transferEvent } from "./transferEvent";

/**
 * Let a partner take a held prop: the holding hand opens at the instant the
 * partner's `seize` closes, read from the partner's placed plan.
 */
export function custodyCede<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.ICede<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const time: number = props.phases.time(props.time);
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop, time);
  if (!binding.success) return binding;
  const reader: IAutoMovieMotionHumanPropReader = binding.value;
  const film: number = context.offset + time;
  const placed: IAutoMovieMotionHumanPropReader.IHolder | undefined =
    reader.holderAt?.(film);
  const side: AutoMovieHumanSide | undefined = placed?.subject === context.subject
    ? placed.side
    : context.entry.holds.left === props.prop
      ? "left"
      : context.entry.holds.right === props.prop
        ? "right"
        : undefined;
  if (side === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: props.prop,
      reason: "neither hand holds the prop to release",
      fix: "enter the transfer holding the prop",
    }, film);
  if (
    props.to === context.subject ||
    reader.gripClosesAt?.(props.to, film) !== true
  )
    return refuseHumanMotion({
      kind: "participant",
      axis: "to",
      value: props.to,
      reason: `${props.to} has no placed grip closing on "${props.prop}" at ${film} s`,
      fix: "place the partner's take first and match its closure second",
    }, film);
  const events: ReturnType<typeof transferEvent> = transferEvent(
    props.phases.events(), "released", time, film,
  );
  if (!events.success) return events;
  const shaped: ReturnType<typeof AutoMovieMotionHumanHand.shape> =
    AutoMovieMotionHumanHand.shape(context, {
      phases: props.phases,
      side,
      shape: "relaxed",
      start: props.time,
    });
  if (!shaped.success) return withContactWarnings(shaped, events);
  const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    shaped.value,
    prepareHumanPart({
      contacts: [
        humanCustodyGrip(side, props.prop, 0, time / props.phases.end, true),
      ],
      events: events.value,
    }),
  ]);
  return withContactWarnings({ ...shaped, value }, events);
}
