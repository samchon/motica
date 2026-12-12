import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEffort,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanGestureStroke,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionHumanTargetGrid,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionHumanVariationPlace,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanVariation } from "../../../authoring/AutoMovieMotionHumanVariation";
import { motionHumanChannel } from "../../action-channels/motionHumanChannel";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { prepare as gestureHandsPrepare } from "../../gesture-vocabulary/phrases/gesture-hands/prepare";
import { prepareReaching } from "../../gesture-vocabulary/phrases/gesture-hands/prepareReaching";
import { humanHandEmblem } from "../../hand-kinematics/humanHandEmblem";
import { prepareHumanHandDigit } from "../../hand-kinematics/prepareHumanHandDigit";
import { modifiers as humanEffortModifiers } from "../../human-effort/human-effort/modifiers";
import { prepareChinLiftTrack } from "../../human-expression/prepareChinLiftTrack";
import { humanTimingSeconds } from "../../human-reaction/balance/humanTimingSeconds";
import { declared as humanPhysicsDeclared } from "../../law/human-physics/declared";
import { readBalanceWindow } from "../../law/human-physics/readBalanceWindow";
import { prepareStand } from "../../locomotion/prepareStand";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { humanBaseUnder } from "../../partner-contact/humanBaseUnder";
import { humanTimingTransport } from "../../partner-contact/humanTimingTransport";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import { readAdmittedHumanPosture } from "../../reference-frames/readAdmittedHumanPosture";
import type { IGestureBase } from "../IGestureBase";
import { motionHumanVariation } from "../../seeded-variation/motionHumanVariation";
import { prepareHumanVariationDuration } from "../../seeded-variation/prepareHumanVariationDuration";
import { prepareVaryHumanVariationPlace } from "../../seeded-variation/prepareVaryHumanVariationPlace";
import { preparePlaceHumanTargetGrid } from "../../target-grid/preparePlaceHumanTargetGrid";
import { GESTURE_AMPLITUDE } from "../GESTURE_AMPLITUDE";
import { GESTURE_STROKE_RHYTHM } from "../GESTURE_STROKE_RHYTHM";
import { GESTURE_TEMPO } from "../GESTURE_TEMPO";
import type { IAdmittedGesture } from "../IAdmittedGesture";
import type { IGesturePlanningScope } from "../IGesturePlanningScope";
import type { IGestureStrokeBend } from "../IGestureStrokeBend";
import type { IGestureStrokeInput } from "../IGestureStrokeInput";
import type { IGestureStrokeRhythm } from "../IGestureStrokeRhythm";
import type { IMovingGestureArm } from "../IMovingGestureArm";
import { prepareAt as gestureJointsPrepareAt } from "../gesture-joints/prepareAt";
import { gestureAdmit } from "../gestureAdmit";
import { gesturePlanned } from "../gesturePlanned";
import { namedPlace } from "../namedPlace";
import { prepareGestureBend } from "../prepareGestureBend";
import { prepareGestureHand } from "../prepareGestureHand";
import { prepareGestureTransport } from "../prepareGestureTransport";
import { BOW_DOWN as HUMAN_GESTURE_STROKE_BOW_DOWN } from "./BOW_DOWN";
import { BOW_UP as HUMAN_GESTURE_STROKE_BOW_UP } from "./BOW_UP";
import type { IStroke as IHumanGestureStrokeStroke } from "./IStroke";
import { JOINT_TRANSPORT as HUMAN_GESTURE_STROKE_JOINT_TRANSPORT } from "./JOINT_TRANSPORT";
import { TRANSPORT_SPEED as HUMAN_GESTURE_STROKE_TRANSPORT_SPEED } from "./TRANSPORT_SPEED";

/*
 * A communicative gesture while standing: the hand, head or trunk moves through
 * Kendon's phases (Kendon 1980; McNeill 1992, Hand and Mind): preparation from
 * rest to the stroke's start, the stroke that carries the meaning, an optional
 * post-stroke hold, and retraction to rest.
 *
 * The feet stay planted and the body stands as the stand law places it;
 * performed over a carrier (a walk, a seat, a ride) or over parts prepared
 * beneath it (a stepping base) the body is theirs, instant by instant, and the
 * gesture takes only the parts it moves. Each
 * moving hand is an effector goal (gestureStroke), solved by inverse
 * kinematics with a natural elbow hint widened by the gesture and the Effort;
 * the moving arms are planned over the whole gesture as one trajectory
 * (`gestureHands.planned`): from what the entry left to the stroke's goals in
 * the preparation, on them through the stroke, and back to the relaxed hanging
 * arm's in the retraction, while the fingers take the gesture's shape and leave
 * it on the same share. Head, shoulder and trunk gestures add their joint
 * angles under an envelope that rises in the preparation and falls in the
 * retraction; a bow pitches the whole trunk about the hips by its depth (15, 30
 * or 45 degrees are the conventional light, ordinary and deep bows) while the
 * hips move back to keep the body balanced over the feet
 * (`HumanBalance.shift`).
 *
 * Transport time is the free-space time of the distance moved
 * (`humanTimingTransport`), and at least the time each moving
 * arm's arc takes within the audit's travel bound (`gestureHands.reaching`),
 * 0.3 s for head and shoulder gestures (no source found), and for a bow its
 * depth at the measured rates of standing bows, down in 1.21 s and up in 1.38 s
 * for 60 degrees, held 0.95 s at the deepest (Kawabata et al. 2009, ISBS 27).
 * The Effort's tempo scales every phase, its extent the gesture's size and its
 * elbow term the arm's width (HumanEffort).
 *
 * The plan names the hands it moves (`hands`), so a gesture with a hand that
 * holds a prop is refused, naming the free hand.
 *
 * Events: `prepare`, `strokeStart`, `strokeEnd`, `retract`. A gesture may be
 * cut into another during its retraction, making a gesture unit, and into
 * standing or moving before its stroke or after it; its stroke is never cut,
 * since a cut stroke loses the gesture's meaning.
 *
 * Pace and skill. The stroke's instants are the gesture's cues and the anchors
 * partners and cuts sync to, so no skill term retimes them: the preparation
 * is the hand's own transport time and the stroke its rhythm's. Pace reaches
 * the moving phases through Effort `time`. Sequencing skill changes the free
 * lateral swing of a wave. This applies the common distal-freezing range
 * without changing the stroke clock or the hand's place at either boundary.
 * Each performance draws its size and its preparation and retraction time
 * about the nominal ones (`GESTURE_AMPLITUDE`, `GESTURE_TEMPO`), a novice's
 * spread wider than an elite's; `manner.variation` adds the place's scatter
 * across repeats.
 */

/**
 * Plan a gesture: the phase times from the hands' transport, the stroke's
 * rhythm and the Effort, a bow's balance shift, and postures that move the
 * hands, head and trunk through preparation, stroke, hold and retraction.
 *
 * @param context The action's context.
 * @returns The plan or findings for a missing pointing target, a count that is not a
 * positive whole number, a negative hold, or a bow outside (0,
 * `DEEPEST_BOW`] degrees.
 */
export function prepareStroke(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGesture.IParams>,
): IAutoMovieResult<IHumanGestureStrokeStroke, IAutoMovieMotionError, null> {
  const p: IAutoMovieMotionHumanGesture.IParams = context.params;
  const carriedChinLift: boolean =
    p.kind === "chinLift" && context.carrier !== undefined;
  const body: IAutoMovieMotionHumanBody = context.body;
  const mods: IAutoMovieMotionHumanEffort.IModifiers = humanEffortModifiers(
    p.effort,
  );
  const rhythm: IGestureStrokeRhythm = GESTURE_STROKE_RHYTHM[p.kind];
  const admitted: ReturnType<typeof gestureAdmit> = gestureAdmit(
    p,
    rhythm,
    AutoMovieMotionHumanDominance.hand(context, undefined),
  );
  if (!admitted.success) return humanValidationFailure(context, admitted.errors);
  const { cycles, hold, depth, sides }: IAdmittedGesture = admitted.value;
  // Only the wave's free oscillation spends this gain. Its starting place,
  // contact-free stroke duration and ending place are unchanged.
  const frozen: IAutoMovieMotionHumanVariation.IQuantified | undefined =
    p.kind === "wave"
      ? AutoMovieMotionHumanVariation.quantity(context, {
          range: AutoMovieMotionHumanVariation.MECHANISMS.freezing,
        })
      : undefined;
  // This performance's size and preparation time, each the performer's own
  // and this take's draw about the gesture's nominal ones.
  const amplitude: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, {
      range: GESTURE_AMPLITUDE,
    });
  const pacing: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: GESTURE_TEMPO });
  const extent: number =
    mods.extent * amplitude.value * (1 - (frozen?.value ?? 0));
  const aimed: ReturnType<typeof context.prepareAim> | undefined =
    p.target === undefined ? undefined : context.prepareAim(p.target);
  const initial: ReturnType<NonNullable<typeof aimed>> | undefined =
    sides.length === 0 ? undefined : aimed?.(context.offset);
  if (initial?.success === false) return withContactWarnings(initial, admitted);
  const entryPoint: IAutoMovieVector3 | undefined = initial?.value.point;
  // This repeat's variation. The arrival its place offset is read from is set
  // once the named place's transport is known (`prepareInput`), so the places
  // are as named until then.
  const variation: ReturnType<typeof motionHumanVariation> =
    motionHumanVariation(context, p.manner);
  if (!variation.success) return withContactWarnings(variation, admitted, initial);
  const source: IAutoMovieMotionHumanVariation.ISource | undefined = variation.value;
  // A moving hand's stroke input at a second, for the arrival the place
  // offset is read from (absent: the places as named).
  function prepareInput(
    travel: IAutoMovieMotionHumanVariationPlace.ITravel | undefined,
  ): IGesturePlanningScope["input"] {
    // Each affected kind names one place per hand. Its seed and arrival
    // geometry are fixed before any posture is sampled, so the hand's varied
    // place is computed once, on the record of that named place, which the
    // stroke reads first and keeps for the whole stroke.
    const place: IAutoMovieMotionHumanTargetGrid.Place | undefined =
      namedPlace(p.kind);
    // Only a hand that moves has one.
    function varyOf(
      side: AutoMovieHumanSide,
    ): IAutoMovieMotionHumanTarget.IDefault | undefined {
      return source === undefined ||
        travel === undefined ||
        place === undefined ||
        !sides.some((one: AutoMovieHumanSide): boolean => one === side)
        ? undefined
        : prepareVaryHumanVariationPlace(
            source,
            "place",
            body,
            side,
          )(preparePlaceHumanTargetGrid(body, side)(place), travel);
    }
    const variedLeft: IAutoMovieMotionHumanTarget.IDefault | undefined =
      varyOf("left");
    const variedRight: IAutoMovieMotionHumanTarget.IDefault | undefined =
      varyOf("right");
    return (
      base: IAutoMovieMotionHumanPosture,
      side: AutoMovieHumanSide,
      point: IAutoMovieVector3 | undefined = entryPoint,
    ): IGestureStrokeInput => {
      const varied: IAutoMovieMotionHumanTarget.IDefault | undefined =
        side === "left" ? variedLeft : variedRight;
      return {
        body,
        base,
        side,
        region: p.region ?? "forehead",
        extent,
        ...(bent === undefined ? {} : { bend: bent }),
        ...(point === undefined ? {} : { target: point }),
        ...(p.pump === undefined ? {} : { pump: p.pump }),
        ...(varied === undefined
          ? {}
          : { vary: (): IAutoMovieMotionHumanTarget.IDefault => varied }),
      };
    };
  }

  // The body under the gesture: the carrier's when the gesture is an
  // overlay, the parts' prepared beneath it (`AutoMovieMotionHumanAuthoring
  // .over`, or those `bind` is given), otherwise the stand law's. Each hand
  // starts where the entry left it and rests where that body's arm hangs.
  // A one-handed gesture's stand sways in that hand's frame, so a left
  // gesture mirrors a right one.
  // A body not standing on its feet at the entry (seated, kneeling) keeps
  // the base it was entered in: the stand law would stand it up.
  const over: readonly IAutoMovieMotionHumanPreparedPart[] =
    context.carrier === undefined ? (context.beneath ?? []) : [];
  const standing: boolean =
    context.entry.base.kind === "standing" &&
    context.entry.supports.length > 0 &&
    context.entry.supports.every(
      (
        s: IAutoMovieMotionHumanActionContext["entry"]["supports"][number],
      ): boolean => s.part.endsWith("Foot") && s.kind !== "seat",
    );
  const probe: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"probe">> | undefined = carriedChinLift
    ? undefined
    : AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "probe", length: 1, fixed: true }],
      });
  if (probe?.success === false) return withContactWarnings(probe, admitted, initial, variation);
  const stand: ReturnType<typeof prepareStand> | undefined =
    context.carrier === undefined && over.length === 0 && standing
      ? prepareStand({ ...context, params: {} }, sides[0])
      : undefined;
  // The parts beneath as the gesture's base: their posture at each second,
  // with no contact of its own, since the parts declare theirs.
  function beneathOf(
    parts: readonly IAutoMovieMotionHumanPreparedPart[],
    end: number,
  ): IGestureBase {
    const observe: ReturnType<typeof prepareHumanBeneathObservation> =
      prepareHumanBeneathObservation({ ...context, beneath: parts }, end);
    return { end, events: [], contacts: [], observe, posture: readAdmittedHumanPosture(observe) };
  }
  function under(
    end: number,
    parts: readonly IAutoMovieMotionHumanPreparedPart[] = over,
  ): IAutoMovieResult<IGestureBase, IAutoMovieMotionError, null> {
    return context.carrier === undefined && parts.length > 0
      ? { success: true, value: beneathOf(parts, end) }
      : stand === undefined
        ? { success: true, value: humanBaseUnder(context, end) }
        : stand(end);
  }
  const starting: ReturnType<typeof under> | undefined = probe === undefined ? undefined : under(probe.value.end);
  if (starting?.success === false) return withContactWarnings(starting, admitted, initial, variation, probe);
  const entry: ReturnType<NonNullable<IGestureBase["observe"]>> | undefined =
    starting?.value.observe?.(0);
  if (entry?.success === false)
    return withContactWarnings(entry, admitted, initial, variation, probe, starting);
  const at0: IAutoMovieMotionHumanPosture =
    entry?.value ?? starting?.value.posture(0) ?? context.entry.posture;
  // The bend of the trunk the gesture is entered on, read once: the places
  // of the air ride it (`gestureStroke.bend`).
  const bent: IGestureStrokeBend | undefined =
    sides.length === 0
      ? undefined
      : prepareGestureBend(
          body,
          p.kind === "stopPalm" ? body.upright.joints : undefined,
        )(at0);
  const restPose: IAutoMoviePose | undefined =
    sides.length === 0 ? undefined : prepareResolveHumanPosture(body)(at0).pose;
  // The stroke inputs before the place offsets know their arrival.
  const named: IGesturePlanningScope["input"] = prepareInput(undefined);
  // Each moving hand, in the hands' order: its arm at the entry and at rest,
  // its stroke for the kind, the cycles and the body, its writer and shape.
  const moving: IMovingGestureArm[] = sides.map(
    (side: AutoMovieHumanSide): IMovingGestureArm => {
      // The aimed digit's own direction in the hand's frame, read once.
      const digit: IAutoMovieVector3 | undefined =
        p.aim !== undefined && p.shape !== undefined
          ? prepareHumanHandDigit(
              body,
              side,
              p.aim.digit === "thumb" ? "Thumb" : "Index",
            )(humanHandEmblem(side, p.shape))
          : undefined;
      const stroke: ReturnType<typeof prepareGestureHand> =
        prepareGestureHand(p.kind, body, side, cycles);
      const first: IAutoMovieMotionHumanGestureStroke.IHand = stroke(
        0,
        named(at0, side),
      );
      const angles: ReturnType<typeof prepareHumanArmAnglesAngles> =
        prepareHumanArmAnglesAngles(side);
      return {
        side,
        begin: angles(context.entry.pose),
        rest: angles(restPose!),
        stroke,
        hand: gestureHandsPrepare(body, side, p, digit, mods.elbow, first),
        shape: first.shape,
      };
    },
  );
  // The farthest a hand travels from the entry to its stroke's start.
  const measure: ReturnType<typeof prepareGestureTransport> =
    prepareGestureTransport(body, context.entry.pose, sides);
  function span(input: IGesturePlanningScope["input"]): number {
    // The measure asks the stroke of a hand by its side, in the hands' order.
    return measure(
      (side: AutoMovieHumanSide): IAutoMovieMotionHumanGestureStroke.IHand =>
        (side === moving[0]!.side ? moving[0]! : moving[1]!).stroke(
          0,
          input(at0, side),
        ),
    );
  }

  // Seed the place from the natural arrival. A speed-refusal replan needs
  // more transport time for the same place and expressive stroke.
  const transportScale: number = context.tempo ?? 1;
  const distance: number = span(named);
  const travel: IAutoMovieMotionHumanVariationPlace.ITravel | undefined =
    source !== undefined && distance > 0
      ? {
          distance,
          duration: mods.tempo * humanTimingTransport(distance),
        }
      : undefined;
  const input: IGesturePlanningScope["input"] =
    travel === undefined ? named : prepareInput(travel);
  const transport: number = travel === undefined ? distance : span(input);
  // The drawn tempo scales the transports to and from the stroke, so the
  // stroke's start and the end move and the stroke's own length does not.
  const timed: number =
    pacing.value *
    mods.tempo *
    (p.kind === "bow"
      ? depth / HUMAN_GESTURE_STROKE_BOW_DOWN
      : sides.length === 0
        ? HUMAN_GESTURE_STROKE_JOINT_TRANSPORT
        : humanTimingTransport(transport));

  // Each transport lasts at least what its arms need to keep within the
  // audit's travel bound (`gestureHands.reaching`), from the entry to the
  // stroke's start and from its end to rest.
  function arcs(u: number, from: "begin" | "rest"): number {
    return Math.max(
      0,
      ...moving.map(
        (one: IMovingGestureArm): number =>
          prepareReaching(
            body,
            one.side,
            one[from],
            one.hand,
            HUMAN_GESTURE_STROKE_TRANSPORT_SPEED,
          )(at0, one.stroke(u, input(at0, one.side))),
      ),
    );
  }
  // A bow comes up slower than it goes down (Kawabata et al. 2009).
  const back: number = p.kind === "bow"
    ? (timed * HUMAN_GESTURE_STROKE_BOW_DOWN) / HUMAN_GESTURE_STROKE_BOW_UP
    : timed;
  const retract: number = transportScale * Math.max(back, arcs(1, "rest"));
  const prepare: number = transportScale * Math.max(
    prepareHumanVariationDuration(source, "prepare")(timed),
    arcs(0, "begin"),
  );
  const period: ReturnType<typeof humanTimingSeconds> = humanTimingSeconds(rhythm.period);
  if (!period.success) return withContactWarnings(period, admitted, initial, variation, probe, starting, entry);
  const stroke: number = mods.tempo * cycles * period.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<IAutoMovieMotionHumanGesture.Instant>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "prepare", length: prepare, fixed: true },
        { name: "strokeStart", length: stroke, fixed: true },
        { name: "strokeEnd", length: hold, fixed: true },
        { name: "retract", length: retract, fixed: true },
      ],
    });
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(admitted.warnings ?? []), ...(initial?.warnings ?? []), ...(variation.warnings ?? []),
    ...(probe?.warnings ?? []), ...(starting?.warnings ?? []), ...(entry?.warnings ?? []), ...(period.warnings ?? []), ...(clock.warnings ?? []),
  ];
  const notices: Pick<ReturnType<typeof prepareStroke>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!clock.success) return { ...clock, ...notices };
  const natural: IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant> = clock.value;
  function bind(
    phases: IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant>,
    beneath: readonly IAutoMovieMotionHumanPreparedPart[] = over,
  ): ReturnType<IHumanGestureStrokeStroke["bind"]> {
    const layered: boolean =
      context.carrier === undefined && beneath.length > 0;
    const events: IAutoMovieMotionEvent[] = phases.events().filter(
      (event: IAutoMovieMotionEvent): boolean =>
        event.name !== "start" && event.name !== "end",
    );
    const balanced: ReturnType<typeof readBalanceWindow> = readBalanceWindow(
      p,
      p.kind === "bow" ? { balance: { by: "hips" } } : {},
      context.offset,
      { end: phases.end, events },
      context.time,
    );
    if (!balanced.success) return balanced;
    const window: IAutoMovieMotionHumanBalance.Window = balanced.value;
    if (window !== null && p.kind !== "bow")
      return humanValidationFailure(context, [{
        kind: "parameter", axis: "balance.by", value: window.by,
        reason: "only the bow gesture moves the hips under an inclined trunk",
        fix: "choose a supported balancing part or omit balance",
      }]);
    // The carrier already supplies the posture the head track lies over. The
    // lift keeps the drawn pace; like every head and shoulder pattern it is
    // sized by the Effort alone, so the hands' drawn amplitude is not its own.
    if (carriedChinLift) {
      const head: IAutoMovieMotionHumanPreparedJoint | undefined =
        prepareChinLiftTrack(phases, mods.extent);
      if (head !== undefined)
        return { success: true, value: {
          part: prepareHumanPart({
            tracks: [head],
            events,
            variations: [pacing.use],
          }),
          ...humanPhysicsDeclared(p, window),
        } };
    }
    const supported: ReturnType<typeof under> = under(phases.end, beneath);
    if (!supported.success) return withContactWarnings(supported, balanced);
    const base: IGestureBase = supported.value;

    const direct: readonly AutoMovieHumanoidBone[] = Object.keys(
      gestureJointsPrepareAt(p.kind, cycles, 1)(0, 1),
    ) as AutoMovieHumanoidBone[];
    const claimed: AutoMovieMotionHumanChannel[] = direct.map(
      motionHumanChannel,
    );
    for (const side of sides) {
      if (!claimed.includes(`${side}Arm`)) claimed.push(`${side}Arm`);
      if (!claimed.includes(`${side}Hand`)) claimed.push(`${side}Hand`);
    }
    if (p.kind === "bow") {
      if (!claimed.includes("root")) claimed.push("root");
      if (!claimed.includes("trunk")) claimed.push("trunk");
    }

    const performed: ReturnType<IHumanGestureStrokeStroke["bind"]> = gesturePlanned({
      context,
      p,
      body,
      mods,
      cycles,
      depth,
      sides,
      at0,
      moving,
      input,
      ...(aimed === undefined ? {} : { aim: aimed }),
      phases,
      stretches: phases === natural,
      events,
      // The drawn amplitude sizes the hands' strokes only (`prepareInput`).
      variations: [
        ...(sides.length === 0 ? [] : [amplitude.use]),
        pacing.use,
        ...(frozen === undefined ? [] : [frozen.use]),
      ],
      window,
      base,
      direct,
      claimed,
      layered,
    });
    return withContactWarnings(performed, balanced, supported);
  }
  return { success: true, value: { natural, bind }, ...notices };
}
