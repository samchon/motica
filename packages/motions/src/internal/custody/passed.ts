import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanCustodyRegripPass,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { readHumanHeldPoint } from "../held-prop/prepareHumanHeldPoint";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareCustodyAxialTurn } from "../prepared-tracks/prepareCustodyAxialTurn";
import { humanCustodyGrip } from "../prop-custody/humanCustodyGrip";
import { FOREARM } from "./FOREARM";
import type { IWindow } from "./IWindow";
import { defaulted } from "./defaulted";
import { withTurningProp } from "./withTurningProp";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A held prop passed to the performer's other hand: the receiving hand grips
 * its site and closes at `to`, both hands hold for `handover.overlap`, then
 * the giving hand's grip ends; with a turn, the giving hand turns the prop
 * about the receiving site's +X over the window. The giving hand occupies the
 * site whose point lies within half the hand's length of its grip socket.
 */
export function passed<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IRegrip<Instant>,
  held: IAutoMovieMotionHumanHeld.IHeld,
  move: IAutoMovieMotionHumanCustodyRegripPass,
  window: IWindow,
): ReturnType<typeof AutoMovieMotionHumanGrip.on<Instant>> {
  const motionEnd: number = props.phases.end;
  const receiving: AutoMovieHumanSide =
    props.side === "left" ? "right" : "left";
  if ((move.site.entity ?? props.prop) !== props.prop)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "move.site",
      value: move.site.entity,
      feasible: { kind: "alternatives", values: [props.prop] },
      reason: "a pass hands over the prop the giving hand holds",
      fix: "name a site of the held prop",
    }, context.offset + window.start);
  const occupied: string | undefined =
    receiving === "left" ? context.entry.holds.left : context.entry.holds.right;
  if (occupied !== undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "side",
      value: receiving,
      reason: `the ${receiving} hand already holds ${occupied}`,
      fix: "free the receiving hand before the pass",
    }, context.offset + window.start);
  const contact: ReturnType<ReturnType<typeof readHumanHeldPoint>> = readHumanHeldPoint(held)(
    move.site.site,
    context.offset + window.start,
  );
  if (!contact.success) return contact;
  const site: IAutoMovieVector3 = contact.value.point;
  if (Math.hypot(site.x, site.y, site.z) < context.body.measure.hand / 2)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "move.site",
      value: move.site.site,
      reason: `the ${props.side} hand already holds ${props.prop} at ${move.site.site}`,
      fix: "pass the prop by a site the giving hand leaves free",
    }, context.offset + window.start);
  const overlap: IAutoMovieMotionHumanDefault.INumbered = defaulted(
    context,
    "handover.overlap",
  );
  const release: number = window.end + overlap.value;
  if (release > motionEnd + 1e-9)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "to",
      value: window.end,
      feasible: {
        kind: "range",
        minimum: window.start,
        maximum: motionEnd - overlap.value,
        unit: "s",
        open: "minimum",
      },
      reason:
        "both hands could not hold for the overlap before the action ends",
      fix: "close the receiving grip at least the overlap before the end",
    }, context.offset + window.end);
  const angle: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("move.turn", move.turn ?? 0, {
    kind: "range", minimum: -FOREARM, maximum: FOREARM, unit: "degrees",
  });
  if (!angle.success) return angle;
  const degrees: number = angle.value;
  const turned: ReturnType<typeof prepareCustodyAxialTurn> | undefined = degrees === 0
    ? undefined
    : prepareCustodyAxialTurn(context, held, move.site.site, degrees, {
        start: window.start,
        end: window.end,
        through: release,
        motionEnd,
      });
  if (turned?.success === false) return turned;
  const turn: IAutoMovieMotionHumanPreparedPart | undefined = turned?.value;
  const receivingContext: IAutoMovieMotionHumanActionContext =
    turn === undefined
      ? context
      : withTurningProp(context, turn, held.prop, motionEnd);
  const grip: ReturnType<typeof AutoMovieMotionHumanGrip.on> = AutoMovieMotionHumanGrip.on(receivingContext, {
      phases: props.phases,
      target: { type: "site", entity: props.prop, site: move.site.site },
      side: receiving,
      start: props.start,
      time: props.end,
      take: true,
  });
  if (!grip.success) return withContactWarnings(grip, contact, angle, turned);
  return withContactWarnings({ ...grip, value: joinHumanParts([
    ...(turn === undefined ? [] : [turn]),
    grip.value,
    prepareHumanPart({
      contacts: [
        humanCustodyGrip(props.side, props.prop, 0, release / motionEnd),
      ],
      defaults: [overlap.use],
    }),
  ]) }, contact, angle, turned);
}
