import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetLink,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustodyWear,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import type { AutoMovieMotionHumanWardrobe } from "../../dressing/AutoMovieMotionHumanWardrobe";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { readWardrobeHoldingHand } from "./readWardrobeHoldingHand";
import { wardrobeCollar } from "./wardrobeCollar";

/** Bind the jacket socket to the same collar frame the sleeve command reads. */
export function prepareWardrobeJacketSeat(
  context: IAutoMovieMotionHumanActionContext,
  { prop, hand = "right" }: AutoMovieMotionHumanWardrobe.IJacketOn,
): IAutoMovieResult<AutoMovieMotionHumanWardrobe.IPreparedJacketSeat, IAutoMovieMotionError, null> {
  const jacket: IAutoMovieMotionHumanProp = context.prop(prop).prop;
  if (jacket.soft !== undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "prop",
      value: prop,
      reason: "jacket seating needs rigid staged sleeve apertures",
      fix: "use a correctly sized rigid stage jacket",
    }, context.offset);
  const missing: IAutoMovieMotionError[] = [];
  for (const site of ["wear", "leftSleeveOpening", "rightSleeveOpening"]) {
    const kind = site === "wear" ? "socket" : "aperture";
    if (!jacket.affordances?.some((point) => point.id === site && point.kind === kind))
      missing.push(toHumanMotionError({
        kind: "affordance",
        axis: "opening",
        value: site,
        reason: "the wearable does not declare a compatible contact",
        fix: `give the rigid jacket the ${site} ${kind}`,
      }, context.offset));
  }
  if (missing.length !== 0) return { success: false, value: null, errors: missing };
  const held = readWardrobeHoldingHand(context, { prop, side: hand, axis: "prop" });
  if (!held.success) return held;
  const side: AutoMovieHumanSide = held.value;
  const chest: IAutoMovieMotionFrameTargetLink = { type: "link", link: "chest" };
  const collarAt: ReturnType<typeof wardrobeCollar> = wardrobeCollar(context);
  if (!collarAt.success) return withContactWarnings(collarAt, held);
  const collar: IAutoMovieMotionFrameTargetWorld = {
    type: "world",
    transform: collarAt.value,
  };
  const offset: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> =
    AutoMovieMotionHumanFrame.prepareRelative(context, { target: collar, in: chest })(0);
  if (!offset.success) return withContactWarnings(offset, held, collarAt);
  const target: IAutoMovieMotionHumanCustodyWear = {
    type: "wear",
    on: chest,
    offset: offset.value,
  };
  const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
    limb: `${side}Arm`,
    side,
    target: collar,
    effector: { type: "held", prop, site: "wear" },
  })(0);
  if (!measured.success) return withContactWarnings(measured, held, collarAt, offset);
  const reach: number = measured.value.travel;
  return withContactWarnings({ success: true, value: {
    reach,
    place<Instant extends string>(
      phases: IAutoMovieMotionHumanPhases<Instant>,
      start: Instant,
      worn: Instant,
      end: Instant,
    ): ReturnType<typeof AutoMovieMotionHumanCustody.place<Instant>> {
      return AutoMovieMotionHumanCustody.place(context, {
        phases,
        prop,
        side,
        target,
        via: "wear",
        setback: 0,
        recourse: [],
        start,
        time: worn,
        end,
      });
    },
  } }, held, collarAt, offset, measured);
}
