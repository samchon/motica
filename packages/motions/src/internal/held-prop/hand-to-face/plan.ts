import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionClock,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHandToFace,
  IAutoMovieMotionHumanHandToFaceHold,
  IAutoMovieMotionHumanHandToFaceRows,
  IAutoMovieMotionHumanHandToFaceTask,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieMotionManner,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { humanJointsAdd } from "../../action-channels/humanJointsAdd";
import { humanJointsChannels } from "../../action-channels/humanJointsChannels";
import { mapPreparedHumanPlan } from "../../action-preparation/mapPreparedHumanPlan";
import { prepareHumanArmObservationReachingGoal } from "../../arm-observation/prepareHumanArmObservationReachingGoal";
import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import { humanArmPlannedTogether } from "../../arm-pose-planning/humanArmPlannedTogether";
import { humanJointsPulse } from "../../authored-joint-motion/humanJointsPulse";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareHandToFaceHeldPhone } from "../../collider-placement/prepareHandToFaceHeldPhone";
import { prepareHead as handToFaceSheetPrepareHead } from "../../face-gestures/hand-to-face-sheet/prepareHead";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { handToFaceDrinkable } from "../../face-gestures/handToFaceDrinkable";
import { handToFaceMirrored } from "../../face-gestures/handToFaceMirrored";
import { handToFacePhone } from "../../face-gestures/handToFacePhone";
import { prepareHandToFaceRegion } from "../../face-gestures/prepareHandToFaceRegion";
import { humanTimingSeconds } from "../../human-reaction/balance/humanTimingSeconds";
import { humanBaseUnder } from "../../partner-contact/humanBaseUnder";
import { humanTimingTransport } from "../../partner-contact/humanTimingTransport";
import { prepareHumanHeadShare } from "../../partner-contact/prepareHumanHeadShare";
import { composeMotionHumanAction } from "../../phase-clock/composeMotionHumanAction";
import { motionClockResult } from "../../phase-clock/motionClockResult";
import { readMotionManner } from "../../phase-clock/readMotionManner";
import { motionMannerTime } from "../../phase-clock/motionMannerTime";
import { prepareHumanVariationDrawUniforms } from "../../seeded-variation/prepareHumanVariationDrawUniforms";
import { motionClockPhrase } from "../../staged-motion/partner-sequences/motionClockPhrase";
import { HUMAN_TOUCH_FORM_FORMS } from "../../touch-placement/HUMAN_TOUCH_FORM_FORMS";
import { humanTouchFormCurled } from "../../touch-placement/humanTouchFormCurled";
import { prepareHandToFaceArm } from "../../touch-placement/prepareHandToFaceArm";
import { prepareHandToFaceVessel } from "../../touch-placement/prepareHandToFaceVessel";
import { prepareHumanTouchEffectorPoint } from "../../touch-placement/prepareHumanTouchEffectorPoint";
import { prepareHumanTouchFormPeriod } from "../../touch-placement/prepareHumanTouchFormPeriod";
import { touchPrimitive } from "../../touch-placement/touchPrimitive";
import { readMotionHumanHeld } from "../../compose/motionHumanHeld";
import { keepHumanHeldContact } from "../keepHumanHeldContact";
import { planHumanHeldSupport } from "../planHumanHeldSupport";
import { prepareHeldPropEffector } from "../prepareHeldPropEffector";
import { locateHeldPropRefusal } from "../locateHeldPropRefusal";
import { prepareKeptHeldUse } from "../prepareKeptHeldUse";
import { readHumanHeldContactSides } from "../readHumanHeldContactSides";
import { selectSteadiestHeldEffector } from "../selectSteadiestHeldEffector";
import type { IGrasped } from "./IGrasped";
import type { ILaid } from "./ILaid";
import type { ITooled } from "./ITooled";
import { ROWS as HAND_TO_FACE_ROWS } from "./ROWS";
import { admitHold } from "./admitHold";
import { admitTask } from "./admitTask";
import { prepareAimedFaceGrip } from "./prepareAimedFaceGrip";
import { turnResolution as handToFaceTurnResolution } from "./turnResolution";
import { admitHumanEntryFreeHand } from "../../action-entry/requireHumanEntryFreeHand";
import { admitHumanEntryHeld } from "../../action-entry/requireHumanEntryHeld";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";

/*
 * A hand-to-face task of daily living while standing: drinking, sipping, eating
 * with a spoon, biting held food, a phone at the ear, reading a held sheet,
 * brushing the teeth, combing the hair, washing the face and wiping the mouth.
 *
 * Every task takes the drinking task's phases (Alt Murphy et al. 2006, 2011):
 * reach and forward transport to the face, the task at the face, back transport
 * and return. Each is a row of the touch generator
 * (`AutoMovieMotionHumanTouch`) on a region of the performer's own head: the
 * effector is the tip of the implied tool (a cup's rim, a spoon's bowl, a
 * brush's head, a phone's face) stated in the hand's axes as shares of the
 * hand's length, or a bare palm, so the task is performed with no prop and the
 * hand stands where the tool would put it. A grooming task repeats its stroke
 * at the face (rub kinds); eating brings the head forward to meet the spoon
 * (van der Kamp and Steenbergen 1999), drinking tips the head back only once
 * the vessel is at the lips, in the drinking phase that follows the transport
 * (Alt Murphy et al. 2011), and reading holds the sheet 36.2 cm from the eyes
 * (Bababekova et al. 2011, the mean for text) where the hanging arm's hand
 * meets that distance. While walking, the sheet follows the preferred
 * head-relative gaze and viewing distance measured for walking readers
 * (doi:10.1007/s00221-021-06267-6, Table 1). The head flexes by Lee et al.
 * 2015's measured 35 degrees and the eyes taking the rest of the line of sight
 * up to their range (`handToFaceSheet`). Tool lengths, the other head shares
 * and the sip's extension have no located measurement.
 *
 * Events: the phrase instants, with `atMouth` (or `atEar`, `atFace`, `atSheet`)
 * at `ready` and `taskEnd` at `strokeEnd`. The back transport may be cut into a
 * put-down or standing from `relax`.
 *
 * With `prop`, the task is performed with the prop the hand already holds (a
 * glass a `pickUp` took): the prop's own point, a vessel's `lip` or a phone's
 * `screen`, replaces the implied tool (`HumanHeld`), the fingers keep their
 * grip, and the hand holds the prop through the task and after it. A prop that
 * is not in the hand is refused. With the `grasp` the prop was taken up by for
 * its use, the hand holds it at the face as that grasp presents it there
 * (`HumanHeldUse`), so the task asks the wrist only what the grip was chosen
 * for; with `other` as well, the other hand takes the prop's other handle where
 * the first carries it, as a camera is held in both hands.
 */

/**
 * Plan a hand-to-face task.
 * Parameter context: The action's context.
 * Returns: The plan.
 * When the count is not a positive whole number, the
 * time at the face is negative, `prop` names a prop the hand does not hold
 * or a point the prop lacks, a vessel drunk from is held by a grip not
 * taken for drinking (`pickUp` without a `use` at the mouth), `grasp` comes
 * without a held prop, its point or a region of the face, or `other` comes
 * without `grasp` or names a handle the prop lacks.
 */
export function plan(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHandToFace.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const p: IAutoMovieMotionHumanHandToFace.IParams = context.params;
  const task: IAutoMovieMotionHumanHandToFaceTask = admitTask(p.kind);
  const row: IAutoMovieMotionHumanHandToFaceRows.IRow =
    task.type === "named" ? HAND_TO_FACE_ROWS[task.name] : task.row;
  const isPhone: boolean = task.type === "named" && task.name === "phone";
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const repeats: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", p.count ?? row.count, {
    kind: "range", minimum: 1, maximum: Number.MAX_SAFE_INTEGER, whole: true, unit: "",
  });
  if (!repeats.success) return repeats;
  const count: NonNullable<typeof repeats.value> = repeats.value;
  const authoredStroke: number | undefined = p.strokeSeconds;
  if (authoredStroke !== undefined) {
    const stroke: ReturnType<typeof seconds> = seconds("strokeSeconds", authoredStroke);
    if (!stroke.success) return stroke;
  }
  const duration: IAutoMovieMotionHumanHandToFaceHold = admitHold(
    p.hold === undefined ? row.hold : p.hold,
  );
  let hold: number;
  if (duration.type === "range") {
    const low: ReturnType<typeof seconds> = seconds("seconds.between[0]", duration.between.minimumDuration);
    if (!low.success) return low;
    const lower: NonNullable<typeof low.value> = low.value;
    const high: ReturnType<typeof seconds> = seconds("seconds.between[1]", duration.between.maximumDuration, lower);
    if (!high.success) return high;
    const upper: NonNullable<typeof high.value> = high.value;
    hold =
      lower +
      (upper - lower) *
        prepareHumanVariationDrawUniforms(1)(context.series("seconds"))[0]!;
  } else {
    const fixed: ReturnType<typeof seconds> = seconds("hold", duration.duration);
    if (!fixed.success) return fixed;
    hold = fixed.value;
  }
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, p.manner);
  if (!manner.success) return locateHeldPropRefusal(manner, context.entry.time);
  const modifiers: IAutoMovieMotionManner.IModifiers = manner.value;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const bones: IAutoMovieResolvedBones = preparePoseBones(body)(
    context.entry.pose,
  );
  const selected: ReturnType<typeof admitHumanEntryHeld> = p.prop === undefined
    ? admitHumanEntryFreeHand(context, {
      side: AutoMovieMotionHumanDominance.hand(context, p.hand),
      axis: "hand",
    })
    : admitHumanEntryHeld(context, {
      prop: p.prop,
      ...(p.hand === undefined ? {} : { side: p.hand }),
      axis: "prop",
    });
  if (!selected.success) return withContactWarnings(selected, manner);
  const first: AutoMovieHumanSide = selected.value;

  // The acting hand's effector: the row's implied tool, or the point of
  // the prop that hand holds.
  // The held prop's effector is read within this plan once its hand's
  // distance to its place is measured, after the arm's geometry below is
  // laid (`grasped`).
  const phone: IAutoMovieMotionHumanTouchEffector.IEffector | undefined =
    isPhone && p.prop === undefined && body.profile.earRayOrigin !== undefined
      ? handToFacePhone(body, first, row.effector)
      : undefined;
  // A held phone's screen is a flat face brought to the ear: it rests on
  // the head there (`prepareHandToFaceRegion`), as its displayed check asks.
  const screen: boolean =
    isPhone && p.prop !== undefined && (p.point ?? "screen") === "screen";
  const region: ReturnType<typeof prepareHandToFaceRegion> =
    prepareHandToFaceRegion(context, row, bones, screen ? first : undefined);
  const firstName: AutoMovieHumanoidRegion | null =
    row.region === null ? null : handToFaceMirrored(row.region, first);
  // Reuse each region reader for the transport, arm fit and stroke.
  const firstPlace: ReturnType<typeof region> = region(first, firstName);
  const hands: {
    side: AutoMovieHumanSide;
    name: AutoMovieHumanoidRegion | null;
    place: ReturnType<typeof region>;
  }[] = [{ side: first, name: firstName, place: firstPlace }];
  // A second hand on the held prop takes the place of the row's other.
  if (row.other !== undefined && p.other === undefined) {
    const side: AutoMovieHumanSide = first === "right" ? "left" : "right";
    const name: AutoMovieHumanoidRegion = handToFaceMirrored(row.other, first);
    const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "hand" });
    if (!free.success) return withContactWarnings(free, manner, selected);
    hands.push({ side, name, place: region(side, name) });
  }

  // The head turns as the hand arrives, or, drinking from a vessel, once
  // the vessel is at the lips: the head tips back with the vessel in the
  // drinking phase, after the transport (Alt Murphy et al. 2006, 2011).
  // A held sheet's reader flexes the head by the measured reading flexion,
  // more where the line of sight to the sheet passes the eye's range.
  const head: number =
    row.region === null && row.view !== "level"
      ? handToFaceSheetPrepareHead(context, first)(entry)
      : row.upright === true && authoredStroke === 0
        ? 0
        : row.head;
  const turn: IAutoMovieMotionHumanJoints.Angles = prepareHumanHeadShare(0)(
    head * modifiers.extent,
  );
  const rises: readonly [string, string] =
    row.upright === true ? ["ready", "strokeEnd"] : ["start", "ready"];

  // The head's place at the face, for the elbow's hint and the arm's
  // search: the entry with the head turned as it is on the hand's arrival,
  // the turn added to the entry's own head and neck as the pulse adds it.
  // A drinker's head turns after the vessel arrives, so the vessel must
  // also be held there (`turned`).
  const turned: IAutoMovieMotionHumanPosture = humanJointsAdd({
    channels: humanJointsChannels(turn),
    start: 0,
    end: 0,
    delta: (): IAutoMovieMotionHumanJoints.Angles => turn,
  }).write(entry, 0);
  const atFace: IAutoMovieMotionHumanPosture =
    row.upright === true ? entry : turned;

  // A tool held as the grasp it was taken up by keeps that grasp's turn.
  const point: string | undefined = p.point ?? row.point;
  const grasp: ReturnType<typeof prepareKeptHeldUse> = prepareKeptHeldUse(
    context,
    first,
    {
      ...p,
      ...(point === undefined ? {} : { point }),
    },
    firstName,
  );
  if (!grasp.success) return withContactWarnings(grasp, manner, selected);
  const warnings: IAutoMovieMotionError[] = [
    ...(manner.warnings ?? []), ...(selected.warnings ?? []), ...(grasp.warnings ?? []),
  ];
  const grip: typeof grasp.value = grasp.value;
  let kept: IAutoMovieMotionHumanGrasp.IKey | null = grip;
  if (p.aim !== undefined) {
    if (
      grip === null ||
      p.prop === undefined ||
      point === undefined ||
      p.aim.target === undefined ||
      row.upright === true
    )
      return withContactWarnings(refuseHumanMotion({
        kind: "parameter",
        axis: "aim",
        value: p.aim,
        reason: "aiming needs a framing target and a non-drinking grasp that sets a held prop's pivot at the face",
        fix: "name the framing target and the held prop's grasp and face point",
      }, context.entry.time), { warnings });
    const aimed: ReturnType<typeof prepareAimedFaceGrip> = prepareAimedFaceGrip(
      context,
      first,
      p.prop,
      { site: point, place: firstPlace(atFace, 0) },
      p.aim,
      grip,
    );
    warnings.push(...(aimed.warnings ?? []));
    if (!aimed.success)
      return warnings.length === 0 ? aimed : { ...aimed, warnings };
    kept = aimed.value;
  }

  // A kept vessel presents the named rim point captured at pickup. Other
  // vessels may present any rim side admitted with the drinking lean
  // and the facing (`handToFaceVessel`); any other prop the side held most
  // upright (`HumanHeld.steadiest`).
  if (
    p.prop !== undefined && firstName !== null && row.upright === true &&
    !handToFaceDrinkable(context.entry.uses[first], firstName)
  ) return withContactWarnings(refuseHumanMotion({
    kind: "reach",
    axis: "facing",
    value: first,
    reason: `the ${first} hand holds ${p.prop} by a grip chosen for its reach alone, not for drinking from it at the ${row.region}, so no arm brings it to the lips as a person drinks`,
    fix: `take ${p.prop} by a grip for its use: \`pickUp\` with \`use\` bringing its ${row.point ?? "lip"} to the mouth`,
  }, context.entry.time), { warnings });
  function grasped(carried: IAutoMovieMotionHumanHeld.IHeld): IAutoMovieResult<IGrasped, IAutoMovieMotionError, null> {
    if (firstName === null) {
      const prepared: ReturnType<typeof prepareHeldPropEffector> = prepareHeldPropEffector(context, row, carried, p.point);
      return prepared.success
        ? { ...prepared, value: { effector: prepared.value() } }
        : prepared;
    }
    // A vessel is drunk from with the grip it was taken for drinking: the
    // drinking task grasps the glass in its reach phase and transports it
    // to the mouth in that grasp (Alt Murphy et al. 2006). A grip chosen
    // for its reach alone (`pickUp` without a `use` at this region) is set
    // by where the vessel stood, not by the drink, so the drink is refused
    // with the way to take it, never searched for an arm it may not leave.
    if (row.upright !== true) {
      const prepared: ReturnType<typeof selectSteadiestHeldEffector> = selectSteadiestHeldEffector(
        context, row, carried, p.point, atFace, firstPlace(atFace, 0), false,
      );
      return prepared.success
        ? { ...prepared, value: { effector: prepared.value } }
        : prepared;
    }
    const sides: ReturnType<typeof readHumanHeldContactSides> = kept === null
      ? readHumanHeldContactSides(context, row, carried, p.point)
      : namedSide();
    if (!sides.success) return sides;
    const vessel: ReturnType<ReturnType<typeof prepareHandToFaceVessel>> = prepareHandToFaceVessel(
      body,
      first,
      sides.value,
    )(
      atFace,
      firstPlace(atFace, 0),
      AutoMovieMotionHumanBend.prepareHang(body, first)(atFace),
      { posture: turned, place: firstPlace(turned, 0) },
    );
    if (!vessel.success) return withContactWarnings(locateHeldPropRefusal(vessel, context.entry.time), sides);
    return withContactWarnings({ ...vessel, value: {
      effector: vessel.value.effector, drink: vessel.value.drink,
    } }, sides);

    function namedSide(): ReturnType<typeof readHumanHeldContactSides> {
      const prepared: ReturnType<typeof prepareHeldPropEffector> = prepareHeldPropEffector(context, row, carried, p.point, true);
      return prepared.success ? { ...prepared, value: [prepared.value()] } : prepared;
    }
  }

  // Each hand's tool, and the transport's length: the farther hand's
  // distance to its place.
  const carried: ReturnType<typeof readMotionHumanHeld> | undefined = p.prop === undefined
    ? undefined : readMotionHumanHeld(context, first, p.prop);
  if (carried?.success === false) return withContactWarnings(carried, { warnings });
  warnings.push(...(carried?.warnings ?? []));
  const held: ReturnType<typeof grasped> | undefined = carried === undefined ? undefined : grasped(carried.value);
  warnings.push(...(held?.warnings ?? []));
  if (held?.success === false)
    return warnings.length === 0 ? held : { ...held, warnings };
  const tooled: ITooled[] = hands.map(
    (hand: (typeof hands)[number]): ITooled => {
      const at: IAutoMovieVector3 = hand.place(entry, 0).point;
      const grasp: IGrasped =
        held === undefined || hand.side !== first
          ? { effector: humanTouchFormCurled(phone ?? row.effector, row.kind) }
          : held.value;
      const from: IAutoMovieVector3 = prepareHumanTouchEffectorPoint(
        body,
        hand.side,
        grasp.effector,
      )(bones);
      return {
        ...hand,
        ...grasp,
        distance: AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(at, from),
        ),
      };
    },
  );
  const far: number = Math.max(
    0,
    ...tooled.map(({ distance }: ITooled): number => distance),
  );
  // How each hand lies at the face, its elbow's hint and its reference.
  const laid: ILaid[] = [];
  for (const hand of tooled) {
    const arm: ReturnType<typeof prepareHandToFaceArm> = prepareHandToFaceArm({
        body,
        atFace,
        turned,
        side: hand.side,
        effector: hand.effector,
        place: hand.place,
        tangent: row.tangent,
        upright: row.upright === true,
        own: hand.side === first && hand.drink === undefined ? kept : null,
        // The held vessel's search sets it.
        ...(hand.side === first && hand.drink !== undefined
          ? { drink: hand.drink }
          : {}),
    });
    if (!arm.success) return withContactWarnings(locateHeldPropRefusal(arm, context.entry.time), { warnings });
    warnings.push(...(arm.warnings ?? []));
    laid.push({
      ...hand,
      rest: prepareHumanArmAnglesAngles(hand.side)(context.entry.pose),
      arm: arm.value,
    });
  }

  // The transport lasts at least as long as each arm needs to keep within
  // the audit's travel bound on the way to its place at the face
  // (`humanArmObservationReachingGoal`): the default time reads
  // the hand's straight distance alone, and an arm whose fingertips sweep
  // an arc half again as long was asked to pass the bound whatever path
  // it took.
  const reach: number = Math.max(
    0,
    ...laid.map(
      ({ side, rest, arm }: ILaid): number =>
        prepareHumanArmObservationReachingGoal(body, side)(atFace, rest, {
          ...arm.goal,
          reference: arm.reference,
        }),
    ),
  );
  const transport: number = Math.max(humanTimingTransport(far), reach);
  // Alt Murphy et al. (2006), Table 2, give nominal forward and back
  // transport of 1.15 and 1.77 s. Lengthen either span for a slower admitted reach.
  const drinking: boolean = task.type === "named" && task.name === "drink";
  const approach: number = drinking ? Math.max(1.15, transport) : transport;
  const retract: number = drinking ? Math.max(1.77, transport) : transport;
  let strokeSeconds: number;
  if (authoredStroke !== undefined) strokeSeconds = authoredStroke;
  else {
    const period: ReturnType<typeof humanTimingSeconds> =
      humanTimingSeconds(HUMAN_TOUCH_FORM_FORMS[row.kind].period);
    if (!period.success) return withContactWarnings(period, { warnings });
    warnings.push(...(period.warnings ?? []));
    strokeSeconds = count * prepareHumanTouchFormPeriod(body, row.kind)(period.value);
  }
  const support: boolean =
    kept !== null && p.prop !== undefined && p.other !== undefined;
  // Present the held tool before the support starts. The extra hold
  // interval lets the support withdraw before the holding arm returns.
  const phrase: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
      prepare: approach,
      ...(support ? { delay: transport } : {}),
      attack: strokeSeconds,
      hold: hold + (support ? transport : 0),
      retract,
    }, context.offset);
  if (!phrase.success) return withContactWarnings(phrase, { warnings });
  warnings.push(...(phrase.warnings ?? []));
  const timed: IAutoMovieMotionClock = motionMannerTime(
    phrase.value,
    modifiers,
    authoredStroke === undefined
      ? {}
      : { fixed: ["strokeStart", "stroke", "strokeEnd"] },
  );
  const arrival: number = timed.time("ready");
  const checkedClock: ReturnType<typeof motionClockResult> = motionClockResult(timed.end, [
    ...timed.instants,
    { name: row.at, time: arrival },
    ...(row.at === "contact" ? [] : [{ name: "contact", time: arrival }]),
    ...(row.at === "release" ? [] : [{ name: "release", time: timed.time("relax") }]),
    { name: "taskEnd", time: timed.time("strokeEnd") },
  ], context.offset);
  if (!checkedClock.success) return withContactWarnings(checkedClock, { warnings });
  warnings.push(...(checkedClock.warnings ?? []));
  const clock: IAutoMovieMotionClock = checkedClock.value;

  const primitives: IAutoMovieMotionHumanPrimitive[] = [];
  if (head !== 0)
    primitives.push(humanJointsPulse(clock, rises, ["relax", "end"], turn));
  // Direct touches can share a trajectory. A tool's secondary grip is
  // prepared separately against the already posed holding arm.
  const together: IAutoMovieMotionHumanArmPlanned.ITogether | undefined =
    humanArmPlannedTogether(context.handover, true, context.tempo);
  for (const { side, name, place, effector, drink, rest, arm } of laid) {
    const own: IAutoMovieMotionHumanGrasp.IKey | null =
      side === first ? kept : null;
    const { lay, bend, lean, facing } = arm;
    const stroke: IAutoMovieMotionHumanTouch.ITouch = {
      body,
      clock,
      side,
      rest,
      effector,
      region: place,
      kind: row.kind,
      count,
      tangent: row.tangent,
      extent: modifiers.extent,
      bend,
      reference: arm.reference,
      lay,
      ...(screen && side === first
        ? {
            turn: {
              axis: {
                from: 0,
                to: 180,
                resolution: handToFaceTurnResolution(body),
                unit: "deg",
                symmetric: true,
                periodic: true,
              },
            },
          }
        : {}),
      ...(facing === undefined ? {} : { facing }),
      ...(lean === undefined ? {} : { lean }),
      ...(own === null || drink !== undefined
        ? {}
        : { held: own.wrist.rotation }),
      entry,
      ...(together === undefined ? {} : { together }),
      ...(p.prop !== undefined && side === first
        ? { fingers: "keep" as const }
        : {}),
      ...(name === null || row.outward !== undefined || (p.prop !== undefined && side === first)
        ? {}
        : {
            contact: {
              kind: "person",
              subject: context.subject,
              region: name,
            },
          }),
    };
    const touch: ReturnType<typeof touchPrimitive> = touchPrimitive(stroke);
    if (!touch.success) return withContactWarnings(touch, { warnings });
    if (touch.warnings !== undefined) warnings.push(...touch.warnings);
    primitives.push(...touch.value);
  }
  const base: IAutoMovieMotionHumanActionPlan = humanBaseUnder(
    context,
    clock.end,
  );
  if (support && p.prop !== undefined && p.other !== undefined) {
    // Preparation publishes the lead group's trajectory. The final composer
    // reuses that trajectory and adds the independently admitted support.
    const leading: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
      base,
      clock,
      primitives,
    });
    warnings.push(...(leading.warnings ?? []));
    if (!leading.success)
      return warnings.length === 0 ? leading : { ...leading, warnings };
    const lead: NonNullable<typeof leading.value> = leading.value;
    const strokeStart: number = clock.time("strokeStart");
    const ready: number = clock.time("ready");
    const relax: number = clock.time("relax");
    const prepare: number = strokeStart - ready;
    const supported: ReturnType<typeof planHumanHeldSupport> = planHumanHeldSupport({
        context,
        clock,
        side: first,
        prop: p.prop,
        handle: p.other,
        lead,
        span: {
          start: ready,
          ready: strokeStart,
          relax: relax - prepare,
          end: relax,
        },
    });
    warnings.push(...(supported.warnings ?? []));
    if (!supported.success) return {
      ...supported,
      value: { ...lead, events: [] },
      ...(warnings.length === 0 ? {} : { warnings }),
    };
    primitives.push(...supported.value);
  }
  const composed: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base,
    clock,
    primitives,
    contact: row.at,
  });
  warnings.push(...(composed.warnings ?? []));
  if (!composed.success) return { ...composed, ...(warnings.length === 0 ? {} : { warnings }) };
  const checked: ReturnType<typeof prepareHandToFaceHeldPhone> | undefined =
    screen && p.prop !== undefined && body.profile.earRayOrigin !== undefined
      ? prepareHandToFaceHeldPhone(context, first, p.prop, clock)
      : undefined;
  warnings.push(...(checked?.warnings ?? []));
  if (checked?.success === false) return { ...checked, warnings };
  const verify: IAutoMovieMotionHumanActionPlan["verifyDisplayed"] = checked?.value;
  function prepareVerification(source: IAutoMovieMotionHumanActionPlan): IAutoMovieMotionHumanActionPlan {
    if (verify === undefined) return source;
    const { prepare, ...prepared } = source;
    return {
      ...prepared,
      verifyDisplayed: (bones, interval) => {
        const declared: readonly IAutoMovieMotionError[] = [
          ...(source.verifyDisplayed?.(bones, interval) ?? []),
          ...(verify(bones, interval) ?? []),
        ];
        return declared.length === 0 ? undefined : declared;
      },
      ...(prepare === undefined
        ? {}
        : { prepare: (): ReturnType<typeof mapPreparedHumanPlan> => mapPreparedHumanPlan(source, prepareVerification) }),
    };
  }
  const plan: IAutoMovieMotionHumanActionPlan = prepareVerification(composed.value);

  // With a prop, the hand grips it through the whole task and keeps it after.
  const value: IAutoMovieMotionHumanActionPlan = carried === undefined
    ? plan
    : keepHumanHeldContact(context, plan, carried.value);
  return { ...composed, value, ...(warnings.length === 0 ? {} : { warnings }) };
}

function seconds(axis: string, value: number, minimum: number = 0): ReturnType<typeof admitHumanNumericRange> {
  return admitHumanNumericRange(axis, value, {
    kind: "range", minimum, maximum: Number.MAX_VALUE, unit: "s",
  });
}
