import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { transferEvent } from "./transferEvent";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Take a prop from a partner who does not give it: the taker's grip closes at
 * `at` and the holder's hand opens at the same instant, so the prop has one
 * owner throughout.
 */
export function custodySeize<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.ISeize<Instant>,
): ReturnType<typeof AutoMovieMotionHumanGrip.on<Instant>> {
  const time: number = props.phases.time(props.time);
  const film: number = context.offset + time;
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop, time);
  if (!binding.success) return binding;
  const reader: IAutoMovieMotionHumanPropReader = binding.value;
  const holder: string | undefined = reader.holderAt === undefined
    ? reader.prop.held?.subject
    : reader.holderAt(film)?.subject;
  if (holder !== props.from || props.from === context.subject)
    return refuseHumanMotion({
      kind: "participant",
      axis: "from",
      value: props.from,
      reason: `${props.from} does not hold "${props.prop}" at ${film} s`,
      fix: "place the transfer while that partner holds the prop",
    }, film);
  if (context.entry.holds[props.hand] !== undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "hand",
      value: props.hand,
      reason: `the ${props.hand} hand already holds ${context.entry.holds[props.hand]}`,
      fix: "free the taking hand before the transfer",
    }, film);
  const sites: readonly IAutoMovieAffordance[] = reader.prop.affordances ?? [];
  const from: string | undefined = reader.prop.held?.subject === props.from
    ? reader.prop.held.site
    : undefined;
  const site: IAutoMovieAffordance | undefined = sites.find(
    (site: IAutoMovieAffordance): boolean =>
      site.id !== from && (props.grip === undefined ? site.grip !== undefined : site.grip === props.grip),
  ) ?? sites.find(
    (site: IAutoMovieAffordance): boolean => site.grip !== undefined,
  ) ?? sites[0];
  if (site === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: props.prop,
      reason: "the prop has no taking site",
      fix: "declare a grip site on the prop",
    }, film);
  const grip: ReturnType<typeof AutoMovieMotionHumanGrip.on> = AutoMovieMotionHumanGrip.on(context, {
      phases: props.phases,
      target: { type: "site", entity: props.prop, site: site.id },
      side: props.hand,
      time: props.time,
      take: true,
      ...(props.grip === undefined ? {} : { grip: props.grip }),
  });
  if (!grip.success) return grip;
  const events: ReturnType<typeof transferEvent> = transferEvent(props.phases.events(), "taken", time, film);
  const warnings: readonly import("@automovie/interface").IAutoMovieMotionError[] = [...(grip.warnings ?? []), ...(events.warnings ?? [])];
  if (!events.success) return { ...events, warnings };
  return { success: true, warnings, value: joinHumanParts([
    grip.value,
    prepareHumanPart({
      events: events.value,
    }),
  ]) };
}
