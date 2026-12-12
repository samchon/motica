import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionClock,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanHandToFaceArm,
  IAutoMovieMotionHumanHandToFaceRows,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { humanJointsPulse } from "../authored-joint-motion/humanJointsPulse";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareHandToFaceHeldPhone } from "../collider-placement/prepareHandToFaceHeldPhone";
import { ROWS as HAND_TO_FACE_ROWS_ROWS } from "../face-gestures/hand-to-face-rows/ROWS";
import { handToFaceDrinkable } from "../face-gestures/handToFaceDrinkable";
import { handToFacePhone } from "../face-gestures/handToFacePhone";
import { prepareHandToFaceRegion } from "../face-gestures/prepareHandToFaceRegion";
import { prepareHumanHeadShare } from "../partner-contact/prepareHumanHeadShare";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { composeMotionHumanAction } from "../phase-clock/composeMotionHumanAction";
import { motionClock } from "../phase-clock/motionClock";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { readAdmittedHumanPosture } from "../reference-frames/readAdmittedHumanPosture";
import { prepareHandToFaceArm } from "../touch-placement/prepareHandToFaceArm";
import { prepareHandToFaceVessel } from "../touch-placement/prepareHandToFaceVessel";
import { touchPrimitive } from "../touch-placement/touchPrimitive";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { keepHumanHeldContact } from "./keepHumanHeldContact";
import { prepareHeldPropEffector } from "./prepareHeldPropEffector";
import { locateHeldPropRefusal } from "./locateHeldPropRefusal";
import { readHumanHeldContactSides } from "./readHumanHeldContactSides";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Prepare one face reach using the daily hand-to-face placement and arm fit.
 *
 * The caller's clock replaces the task clock. The head drives the target
 * before the arm is fitted. The head's influence ramps in and out as in Godot
 * LookAtModifier3D (scene/3d/look_at_modifier_3d.cpp at
 * 7c97c297793ce4711679491d34693a5719a79ebe).
 */
export function prepareHumanReachFace<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IFace<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { phases, start, end, side, region, contact, prop } = props;
  const { body } = context;
  const ready: number = phases.time(start);
  const relax: number = end === undefined ? phases.end : phases.time(end);
  const bone: AutoMovieHumanoidBone = body.surfaces.regions[region].bone;
  const drink: boolean = contact === "drink";
  const phone: boolean = contact === "phone";
  const wipe: boolean = contact === "wipe";
  const sameEar: boolean = region === (side === "left" ? "earLeft" : "earRight");
  if (
    (bone !== "head" &&
      bone !== "jaw" &&
      bone !== "leftEye" &&
      bone !== "rightEye") ||
    (drink && region !== "mouth") ||
    (phone && region !== "earLeft" && region !== "earRight")
  )
    return refuseHumanMotion({
      kind: "reach",
      axis: "region",
      value: region,
      reason: `${context.subject}'s ${contact} cannot use the ${region} region`,
      fix: drink
        ? "use the mouth"
        : phone
          ? "use an ear"
          : "use a region on the head",
    }, context.offset + ready);
  if (ready > relax || (wipe && ready === relax))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "end",
      value: relax,
      feasible: { kind: "range", minimum: ready, maximum: phases.end, unit: "s" },
      reason: wipe
        ? "a wipe needs time between arrival and release"
        : "the hand cannot leave the face before it arrives",
      fix: wipe
        ? "leave a positive contact interval"
        : "order the contact instants",
    }, context.offset + relax);

  if (prop !== undefined) {
    const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, { prop, side, axis: "prop" });
    if (!held.success) return held;
  }
  const row: IAutoMovieMotionHumanHandToFaceRows.IRow = {
    ...ROWS[contact],
    region,
  };
  const clock: IAutoMovieMotionClock = faceClock(phases.end, ready, relax);
  const layered: boolean = (context.beneath?.length ?? 0) > 0;
  const carrier: typeof context.carrier = layered ? undefined : context.carrier;
  const observe: ReturnType<typeof prepareHumanBeneathObservation> = carrier === undefined
    ? prepareHumanBeneathObservation(context)
    : (t: number): ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =>
        ({ success: true, value: carrier.posture(t) });
  const beneath: (t: number) => IAutoMovieMotionHumanPosture =
    carrier?.posture ?? readAdmittedHumanPosture(observe);
  const opening: ReturnType<typeof observe> = observe(0);
  if (!opening.success) return opening;
  const arrived: ReturnType<typeof observe> | undefined = ready === 0 ? undefined : observe(ready);
  if (arrived?.success === false) return withContactWarnings(arrived, opening);
  const departing: ReturnType<typeof observe> | undefined = drink && ready < relax ? observe(relax) : undefined;
  if (departing?.success === false) return withContactWarnings(departing, opening, arrived);
  const entry: IAutoMovieMotionHumanPosture = opening.value;
  const at: IAutoMovieMotionHumanPosture = arrived?.value ?? entry;
  const heldPhone: boolean = phone && prop !== undefined;
  const bones: IAutoMovieResolvedBones = heldPhone
    ? preparePoseBones(body, [bone])(context.entry.pose)
    : [];
  const place: ReturnType<ReturnType<typeof prepareHandToFaceRegion>> =
    prepareHandToFaceRegion(context, row, bones, heldPhone ? side : undefined)(
      side,
      region,
    );
  const head: IAutoMovieMotionHumanJoints.Angles =
    prepareHumanHeadShare(0)(drink && ready === relax ? 0 : row.head);
  const turn: IAutoMovieMotionHumanPrimitive = humanJointsPulse(
    clock,
    drink ? ["ready", "strokeEnd"] : ["start", "ready"],
    ["relax", "end"],
    head,
  );
  const atFace: IAutoMovieMotionHumanPosture =
    row.head === 0 || (drink && ready < relax) ? at : turn.write(at, ready);
  const turned: IAutoMovieMotionHumanPosture =
    departing === undefined ? atFace : turn.write(departing.value, relax);
  const carried: ReturnType<typeof readMotionHumanHeld> | undefined = prop === undefined
    ? undefined : readMotionHumanHeld(context, side, prop);
  if (carried?.success === false) return withContactWarnings(carried, opening, arrived, departing);
  const prepared: ReturnType<typeof prepareHeldVessel> | undefined =
    drink && carried !== undefined
      ? prepareHeldVessel(
          context,
          props,
          carried.value,
          row,
          atFace,
          turned,
          place,
          ready,
          relax,
        )
      : undefined;
  if (prepared?.success === false) return withContactWarnings(locateHeldPropRefusal(prepared, context.offset + ready), opening, arrived, departing, carried);
  const vessel: NonNullable<NonNullable<typeof prepared>["value"]> | undefined = prepared?.value;
  const heldSite: ReturnType<typeof facePropSite> | undefined = prop !== undefined && vessel === undefined && row.point === undefined
    ? facePropSite(context, props, prop)
    : undefined;
  if (heldSite?.success === false) return withContactWarnings(heldSite, opening, arrived, departing, carried, prepared);
  const heldEffector: ReturnType<typeof prepareHeldPropEffector> | undefined = carried !== undefined && vessel === undefined
    ? prepareHeldPropEffector(context, row, carried.value, row.point ?? heldSite?.value)
    : undefined;
  const heldWarnings: readonly IAutoMovieMotionError[] = [
    ...(opening.warnings ?? []),
    ...(arrived?.warnings ?? []),
    ...(departing?.warnings ?? []),
    ...(carried?.warnings ?? []),
    ...(prepared?.warnings ?? []),
    ...(heldSite?.warnings ?? []),
    ...(heldEffector?.warnings ?? []),
  ];
  if (heldEffector?.success === false)
    return heldWarnings.length === 0 ? heldEffector : { ...heldEffector, warnings: heldWarnings };
  const effector: IAutoMovieMotionHumanTouchEffector.IEffector =
    vessel?.effector ??
    heldEffector?.value() ??
    (phone && body.profile.earRayOrigin !== undefined
        ? handToFacePhone(body, side, row.effector)
        : row.effector);
  const fitted: ReturnType<typeof prepareHandToFaceArm> = prepareHandToFaceArm({
    body,
    side,
    atFace,
    turned,
    place,
    tangent: row.tangent,
    upright: drink,
    effector,
    own: null,
    ...(vessel === undefined ? {} : { drink: vessel.drink }),
  });
  if (!fitted.success) return withContactWarnings(
    locateHeldPropRefusal(fitted, context.offset + ready), { warnings: heldWarnings },
  );
  const arm: IAutoMovieMotionHumanHandToFaceArm.IArm = fitted.value;
  const stroke: IAutoMovieMotionHumanTouch.ITouch = {
    body,
    clock,
    side,
    rest: prepareHumanArmAnglesAngles(side)(context.entry.pose),
    effector,
    region: place,
    kind: row.kind,
    count: 1,
    tangent: row.tangent,
    bend: arm.bend,
    reference: arm.reference,
    lay: arm.lay,
    entry,
    ...(arm.facing === undefined ? {} : { facing: arm.facing }),
    ...(arm.lean === undefined ? {} : { lean: arm.lean }),
    ...(heldPhone
      ? {
          turn: {
            axis: {
              from: 0,
              to: 180,
              resolution:
                (AutoMovieEngineFilmTolerance.REFINEMENT / body.measure.hand) *
                (180 / Math.PI),
              unit: "deg",
              symmetric: true,
              periodic: true,
            },
          },
        }
      : {}),
    ...(prop !== undefined
      ? { fingers: "keep" as const }
      : row.effector.tool === undefined
        ? {
            contact: {
              kind: "person" as const,
              subject: context.subject,
              region,
            },
          }
        : {}),
  };
  const touch: ReturnType<typeof touchPrimitive> = touchPrimitive(stroke);
  const warnings: IAutoMovieMotionError[] = [
    ...heldWarnings,
    ...(fitted.warnings ?? []),
  ];
  if (!touch.success) return withContactWarnings(touch, { warnings });
  if (touch.warnings !== undefined) warnings.push(...touch.warnings);
  const composed: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base: { end: phases.end, events: [], contacts: [], posture: beneath },
    clock,
    primitives: [...(row.head === 0 ? [] : [turn]), ...touch.value],
  });
  if (composed.value === null) return withContactWarnings(noHumanMotionValue(composed), { warnings });
  const plan: NonNullable<typeof composed.value> = composed.value;
  const kept: IAutoMovieMotionHumanActionPlan =
    carried === undefined || !composed.success ? plan : keepHumanHeldContact(context, plan, carried.value);
  const checked: ReturnType<typeof prepareHandToFaceHeldPhone> | undefined =
    composed.success && heldPhone && prop !== undefined && sameEar && body.profile.earRayOrigin !== undefined
      ? prepareHandToFaceHeldPhone(context, side, prop, clock)
      : undefined;
  if (checked?.success === false) return withContactWarnings(checked, { warnings }, composed);
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(
    { ...composed, value: kept, warnings: [...(composed.warnings ?? []), ...(checked?.warnings ?? [])] },
    context,
  );
  if (placed.value === null) return withContactWarnings(noHumanMotionValue(placed), { warnings });
  const verify: IAutoMovieMotionHumanActionPlan["verifyDisplayed"] = checked?.value;
  const channels: AutoMovieMotionHumanChannel[] = [`${side}Arm`];
  if (prop === undefined) channels.push(`${side}Hand`);
  if (row.head !== 0) channels.push("head");
  const value: ReturnType<typeof prepareHumanPlan> = prepareHumanPlan(
    {
      ...placed.value,
      events: placed.success ? [{ name: start, time: ready }] : [],
      hands: [side],
      ...(verify === undefined || !placed.success ? {} : { verifyDisplayed: verify }),
    },
    { name: `reach.face.${side}`, channels, start: 0, end: plan.end },
  );
  return withContactWarnings({ ...placed, value }, { warnings });
}

/** Map the authored instants onto the daily touch's transport and stroke. */
function faceClock(
  end: number,
  ready: number,
  relax: number,
): IAutoMovieMotionClock {
  const clock: IAutoMovieMotionClock = motionClock(end, [
    { name: "ready", time: ready },
    { name: "strokeStart", time: ready },
    { name: "strokeEnd", time: relax },
    { name: "relax", time: relax },
  ]);
  if (relax < end) return clock;
  return {
    ...clock,
    envelope: (rise, fall): ((t: number) => number) =>
      fall[0] === "relax" && fall[1] === "end"
        ? clock.ratio(rise[0], rise[1])
        : clock.envelope(rise, fall),
  };
}

/** Reuse the material point the hand acquired this prop to present. */
function facePropSite(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanReach.IFace<string>, "region" | "side">,
  prop: string,
): IAutoMovieResult<string, IAutoMovieMotionError, null> {
  const use = context.entry.uses[props.side];
  if (
    context.entry.holds[props.side] === prop &&
    use !== undefined &&
    handToFaceDrinkable(use, props.region)
  )
    return { success: true, value: use.tip };
  return refuseHumanMotion({
    kind: "affordance",
    axis: "prop",
    value: prop,
    reason: `the ${props.side} hand has no grip on ${prop} for use at ${props.region}`,
    fix: "take the prop with that hand for use at the region",
  }, context.entry.time);
}

/** Admit the rim and the low-elbow drinking pose before composing the arm. */
function prepareHeldVessel(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanReach.IFace<string>, "region" | "side">,
  held: IAutoMovieMotionHumanHeld.IHeld,
  row: IAutoMovieMotionHumanHandToFaceRows.IRow,
  atFace: IAutoMovieMotionHumanPosture,
  turned: IAutoMovieMotionHumanPosture,
  place: ReturnType<ReturnType<typeof prepareHandToFaceRegion>>,
  ready: number,
  relax: number,
): ReturnType<ReturnType<typeof prepareHandToFaceVessel>> {
  const side: AutoMovieHumanSide = props.side;
  const site: ReturnType<typeof facePropSite> = facePropSite(context, props, held.prop);
  if (!site.success) return site;
  const sides: ReturnType<typeof readHumanHeldContactSides> = readHumanHeldContactSides(context, row, held, site.value);
  if (!sides.success) return withContactWarnings(sides, site);
  const value: ReturnType<ReturnType<typeof prepareHandToFaceVessel>> = prepareHandToFaceVessel(context.body, side, sides.value)(
    atFace,
    place(atFace, ready),
    AutoMovieMotionHumanBend.prepareHang(context.body, side)(atFace),
    { posture: turned, place: place(turned, relax) },
  );
  return withContactWarnings(value, site, sides);
}

/** The source tasks' effector shapes, head shares and face strokes. */
const ROWS: Readonly<
  Record<
    IAutoMovieMotionHumanReach.IFace<string>["contact"],
    IAutoMovieMotionHumanHandToFaceRows.IRow
  >
> = {
  touch: HAND_TO_FACE_ROWS_ROWS.pinchNose,
  cover: { ...HAND_TO_FACE_ROWS_ROWS.washFace, kind: "hold" },
  wipe: HAND_TO_FACE_ROWS_ROWS.wipeMouth,
  drink: HAND_TO_FACE_ROWS_ROWS.drink,
  phone: HAND_TO_FACE_ROWS_ROWS.phone,
};
