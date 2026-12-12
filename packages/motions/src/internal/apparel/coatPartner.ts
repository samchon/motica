import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTargetLink,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCoatPartner,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { COAT_PARTNER_SETTLE } from "../wardrobe/COAT_PARTNER_SETTLE";
import { wardrobeCollar } from "../wardrobe/wardrobeCollar";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

export function coatPartner(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCoatPartner>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const params: IAutoMovieMotionHumanCoatPartner = context.params;
  if (params.partner === context.subject)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "partner",
      value: params.partner,
      reason: "a performer puts on its own jacket with wardrobe",
      fix: "name another performer as the partner",
    });
  const hold = admitHumanNumericRange("hold", params.hold, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!hold.success) return hold;
  const side: AutoMovieHumanSide =
    params.hand ??
    (context.entry.holds.right === params.prop ? "right" : "left");
  // The jacket is put on by its wear socket.
  if (
    context
      .prop(params.prop)
      .prop.affordances?.some(
        (point: IAutoMovieAffordance): boolean =>
          point.id === "wear" && point.kind === "socket",
      ) !== true
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "opening",
      value: "wear",
      reason: "the wearable does not declare a compatible contact",
      fix: "declare the jacket's `wear` socket",
    });
  const chest: IAutoMovieMotionFrameTargetLink = {
    type: "link",
    entity: params.partner,
    link: "chest",
  };
  const collarAt: ReturnType<typeof wardrobeCollar> = wardrobeCollar(context, params.partner);
  if (!collarAt.success) return collarAt;
  const collar: IAutoMovieMotionFrameTargetWorld = {
    type: "world",
    transform: collarAt.value,
  };
  const offset: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> =
    AutoMovieMotionHumanFrame.prepareRelative(context, { target: collar, in: chest })(0);
  if (!offset.success) return withContactWarnings(offset, collarAt);
  const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
    limb: side === "left" ? "leftArm" : "rightArm",
    side,
    target: collar,
    effector: { type: "held", prop: params.prop, site: "wear" },
  })(0);
  if (!measured.success) return withContactWarnings(measured, collarAt, offset);
  const reach: number = measured.value.travel;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string, string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "approach",
          length: { type: "transport", reach },
          event: false,
        },
        {
          name: "collarReady",
          length: params.hold + COAT_PARTNER_SETTLE,
          fixed: true,
        },
        { name: "jacketWorn", length: { type: "transport", reach } },
      ],
      names: { end: "relax" },
    });
  if (!timed.success) return withContactWarnings(timed, collarAt, offset, measured);
  const phases: IAutoMovieMotionHumanPhases<string> = timed.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "coatPartner",
    interrupts: {
      any: [
        { window: { start: "relax", end: 1 }, kind: "inertialize", entry: 0 },
      ],
    },
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.place(context, {
        phases,
        prop: params.prop,
        side,
        target: {
          type: "wear",
          on: chest,
          offset: offset.value,
        },
        via: "wear",
        setback: 0,
        recourse: [],
        keep: { subjects: [{ type: "performer", subject: params.partner }] },
        start: "start",
        time: "collarReady",
        holdEnd: "jacketWorn",
        end: "end",
      }),
    ],
    decisive: "jacketWorn",
  }), collarAt, offset, measured, timed);
}
