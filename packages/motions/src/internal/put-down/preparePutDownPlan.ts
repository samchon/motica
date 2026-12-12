import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanEffectorPointLimit,
  IAutoMovieHumanLimbGoal,
  IAutoMovieHumanLimbReference,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPutDown,
  IAutoMovieMotionHumanPutDownPlacement,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { trajectoryArmGoal } from "../arm-placement/trajectoryArmGoal";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { prepareHumanLimbReference } from "../mobility-aids/crutches/prepareHumanLimbReference";
import { prepareHumanGripFingers } from "../partner-exchange/prepareHumanGripFingers";
import { prepareMotionIntervalProgress } from "../phase-clock/prepareMotionIntervalProgress";
import { preparePlants as pickUpAdjustPreparePlants } from "../pickup/pick-up-adjust/preparePlants";
import type { IStance as IPickUpPostureStance } from "../pickup/pick-up-posture/IStance";
import { prepareReachable } from "../pickup/pick-up-posture/prepareReachable";
import { preparePrehensionShape } from "../prehension/preparePrehensionShape";
import { prepareCarriedHandPlan } from "../prop-custody/prepareCarriedHandPlan";
import { readCarriedTargetBone } from "../prop-custody/readCarriedTargetBone";
import { STRIKING_ROLL_LIMITS } from "../striking-held/STRIKING_ROLL_LIMITS";
import { prepareReachableStrikingRoll } from "../striking-held/prepareReachableStrikingRoll";
import { prepareStrikingHeldGoal } from "../striking-held/prepareStrikingHeldGoal";
import { readStrikingHeldFrame } from "../striking-held/readStrikingHeldFrame";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { humanReachStance } from "../whole-body-reach/humanReachStance";
import type { IPreparedPutDownWrist } from "./IPreparedPutDownWrist";
import type { IPutDownRoute } from "./IPutDownRoute";
import type { IPutDownTravel } from "./IPutDownTravel";
import type { IPutDownWrist } from "./IPutDownWrist";
import { admitPutDown } from "./admitPutDown";
import { preparePutDownTargetCheckContact } from "./preparePutDownTargetCheckContact";
import { preparePutDownTargetSeated } from "./preparePutDownTargetSeated";
import { preparePutDownTravel } from "./preparePutDownTravel";
import { preparePutDownWrist } from "./preparePutDownWrist";
import { putDownTargetTranslation } from "./putDownTargetTranslation";

/**
 * Plan a put down.
 * Parameter input: The action's context.
 * Parameter aperture: Offset from the seat to the opening, world metres, when the
 * registered aperture law shares this planner.
 * Parameter route: Optional waypoint offsets in metres from the seating frame.
 * Parameter rested: How far from its socket, world metres, a prop set through
 * an opening rests (`putDownAperture`), the seating frame then lying there; on
 * the socket when absent.
 * Returns: The plan.
 * When no destination is named, the placing wrist lies
 * beyond the arm's reach, or a socket placement's grasp cannot lay its socket
 * on the receiver.
 */
export function preparePutDownPlan(
  input: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPutDown.IParams>,
  aperture?: IAutoMovieVector3,
  route?: IPutDownRoute,
  rested?: IAutoMovieVector3,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPutDownPlacement> =
    { ...input, params: admitPutDown(input.params) };
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    context.params.hand,
  );
  const body: IAutoMovieMotionHumanBody = context.body;
  const held: IAutoMovieMotionHumanPosture = context.entry.posture;
  const setback: IAutoMovieMotionHumanDefault.INumbered | undefined =
    aperture === undefined
      ? AutoMovieMotionHumanDefaults.number(context, { key: "place.setback" })
      : undefined;
  const opening: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "grip.open" });

  // The hanging hand the return ends on.
  const limb: AutoMovieHumanLimb = side === "left" ? "leftArm" : "rightArm";
  const hanging: IAutoMovieMotionHumanPosture["limbs"] = { ...held.limbs };
  delete hanging[limb];
  const handBone: `${AutoMovieHumanSide}Hand` = `${side}Hand`;
  const handBones: readonly AutoMovieHumanoidBone[] = [handBone];
  const home: IAutoMovieResolvedBone = preparePoseBones(
    body,
    handBones,
  )(
    prepareResolveHumanPosture(
      body,
      handBones,
    )({ ...held, limbs: hanging }).pose,
  )[AutoMovieEngineBoneIndex[handBone]]!;
  // Carry down, open, return, from the entry's wrist to a laid wrist.
  function travelOf(wrist: IPutDownWrist): IPutDownTravel {
    return preparePutDownTravel(
      context,
      {
        position: wrist.hand.worldPosition,
        rotation: wrist.hand.worldRotation,
      },
      { position: wrist.chosen.point, rotation: wrist.chosen.rotation },
      { position: home.worldPosition, rotation: home.worldRotation },
      setback?.value ?? 0,
      aperture === undefined
        ? undefined
        : AutoMovieEngineVector3.add(wrist.chosen.point, aperture),
      route,
    );
  }

  // The body the hand places from: the entry's, or the entry stooped,
  // leaned, turned or stepped toward a placement its arm does not reach
  // (`humanReachStance`), read at the placement and along an aperture's
  // passage, the route the hand keeps between its stops, whose transports
  // bow out between them; the hand is then laid from that body, which may
  // rest the prop at another heading or the elbow on another hint. Over a
  // carrier the carrier keeps the body.
  const wrist: ReturnType<typeof preparePutDownWrist> = preparePutDownWrist(
    context,
    side,
    body,
    held,
    rested,
  );
  if (!wrist.success) return wrist;
  const { first, refit }: IPreparedPutDownWrist = wrist.value;
  const warnings: IAutoMovieMotionError[] = [...(wrist.warnings ?? [])];
  const initial: IPutDownTravel | undefined =
    context.carrier === undefined ? travelOf(first) : undefined;
  const based: ReturnType<typeof humanReachStance> | undefined =
    initial !== undefined
      ? humanReachStance(
          context,
          side,
          first.chosen.rotation,
          putDownStops(first.chosen.point, initial),
        )
      : undefined;
  warnings.push(...(based?.warnings ?? []));
  if (based?.success === false) return warnings.length === 0 ? based : { ...based, warnings };
  const stance: IPickUpPostureStance | null = based?.value ?? null;
  const bottom: IAutoMovieMotionHumanPosture = stance?.posture ?? held;
  const refitted: ReturnType<typeof refit> | undefined = stance === null ? undefined : refit(bottom);
  warnings.push(...(refitted?.warnings ?? []));
  if (refitted?.success === false) return warnings.length === 0 ? refitted : { ...refitted, warnings };
  const laid: IPutDownWrist = refitted?.value ?? first;
  const { offset, bend, on, onto, attitude, chosen }: IPutDownWrist =
    laid;

  // The arm keeps the configuration it carried the prop in.
  const reference: IAutoMovieHumanLimbReference = prepareHumanLimbReference(
    side === "left" ? "leftArm" : "rightArm",
  )(context.entry.pose);
  const rotation: IAutoMovieQuaternion = chosen.rotation;
  const place: IAutoMovieVector3 = chosen.point;

  // A socket placement is a contact task: the source socket must remain
  // on the receiver when the wrist cannot retain the whole attitude.
  let tool: IAutoMovieMotionHumanStrikingHeld.ITool | undefined;
  if (onto?.via !== undefined) {
    const grip: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(context, side, context.params.prop);
    warnings.push(...(grip.warnings ?? []));
    if (!grip.success) return warnings.length === 0 ? grip : { ...grip, warnings };
    const point: ReturnType<typeof readStrikingHeldFrame> = readStrikingHeldFrame(grip.value, { tip: onto.via }, context.offset);
    warnings.push(...(point.warnings ?? []));
    if (!point.success) return warnings.length === 0 ? point : { ...point, warnings };
    tool = point.value;
  }
  const frame: IAutoMovieMotionHumanStrikingHeld.IHandFrame = {
    point: AutoMovieEngineVector3.add(
      place,
      AutoMovieEngineQuaternion.rotateVector(
        rotation,
        humanHandPrepareOffset(body, side, "grip")().point,
      ),
    ),
    rotation,
  };
  const constraint: IAutoMovieHumanLimbGoal | undefined =
    tool === undefined
      ? undefined
      : prepareStrikingHeldGoal(context, tool, 0)(frame, bend);
  // The carried prop's origin is a hard task point throughout placement and
  // opening. Keeping the wrist position alone lets a fitted rotation swing
  // the offset origin off the mark. A requested attitude also holds a point a
  // hand's length along the prop's up axis.
  const placementLimits: IAutoMovieHumanEffectorPointLimit[] = [];
  if (on === undefined && onto === undefined) {
    placementLimits.push({
      contact: offset.position,
      bound: STRIKING_ROLL_LIMITS.MISS,
    });
    if (attitude !== undefined)
      placementLimits.push({
        contact: AutoMovieEngineVector3.add(
          offset.position,
          AutoMovieEngineQuaternion.rotateVector(offset.rotation, {
            x: 0,
            y: body.measure.hand,
            z: 0,
          }),
        ),
        bound: STRIKING_ROLL_LIMITS.MISS,
      });
  }
  const mouth: IAutoMovieVector3 | undefined =
    aperture === undefined
      ? undefined
      : AutoMovieEngineVector3.add(place, aperture);
  const targets: readonly IAutoMovieVector3[] =
    aperture === undefined
      ? []
      : route === undefined
        ? [aperture]
        : [...route.approach, aperture, ...route.insertion];

  const travel: IPutDownTravel =
    stance === null && initial !== undefined ? initial : travelOf(laid);
  const down: number = travel.carry.duration;
  const back: number = travel.retreat.duration;
  // The fingers finish opening here. Custody ends at placement.
  const opened: number = down + opening.value;
  const duration: number = opened + back;
  const free: number = travel.free === undefined ? down : travel.free.carry;
  const reaches: ReturnType<
    ReturnType<typeof prepareReachable>
  > = prepareReachable(context, side)(bottom);
  const admitStop: ReturnType<typeof prepareReachableStrikingRoll> | undefined =
    tool === undefined || targets.length === 0
      ? undefined
      : prepareReachableStrikingRoll(
          context,
          tool,
          0,
          "take the prop by a grasp that aligns with the aperture",
        );
  for (const [index, target] of targets.entries()) {
    const film: number = context.offset + (travel.stops === undefined ? free : travel.stops[index]!);
    const reached: ReturnType<typeof reaches> = reaches(AutoMovieEngineVector3.add(place, target), film);
    warnings.push(...(reached.warnings ?? []));
    if (!reached.success) return { ...reached, warnings };
    if (admitStop === undefined) continue;
    const aligned: ReturnType<typeof admitStop> = admitStop(
      { ...frame, point: AutoMovieEngineVector3.add(frame.point, target) },
      bottom,
      film,
    );
    warnings.push(...(aligned.warnings ?? []));
    if (!aligned.success) return { ...aligned, warnings };
  }
  // Over a carrier, a receiver this performer carries (a holster on the
  // hips of a rider rounding a marker) is still in the bone it rides, and
  // the hand's goal rides that bone (`prepareCarriedHandPlan`), so its
  // world track is not the placement's: only a receiver in the world must
  // keep a constant-velocity track.
  const riding: ReturnType<typeof readCarriedTargetBone> | undefined =
    context.carrier !== undefined && onto !== undefined
      ? readCarriedTargetBone(context, onto.prop)
      : undefined;
  warnings.push(...(riding?.warnings ?? []));
  if (riding?.success === false) return { ...riding, warnings };
  const ridden: boolean = riding?.value !== undefined;
  const routeResult: ReturnType<typeof putDownTargetTranslation> | undefined =
    ridden ? undefined : putDownTargetTranslation(context, duration, aperture);
  warnings.push(...(routeResult?.warnings ?? []));
  if (routeResult?.success === false) return { ...routeResult, warnings };
  const displacement: ((seconds: number) => IAutoMovieVector3) | undefined = routeResult?.value;
  if (tool !== undefined && displacement === undefined) {
    const aligned: ReturnType<ReturnType<typeof prepareReachableStrikingRoll>> = prepareReachableStrikingRoll(
      context,
      tool,
      0,
      "take the prop by a grasp that places its socket on the receiver",
    )(frame, bottom, context.offset + down);
    warnings.push(...(aligned.warnings ?? []));
    if (!aligned.success) return { ...aligned, warnings };
  }
  const placed: ReturnType<typeof reaches> = reaches(
    displacement === undefined
      ? place
      : AutoMovieEngineVector3.add(place, displacement(down)),
    context.offset + down,
  );
  warnings.push(...(placed.warnings ?? []));
  if (!placed.success) return { ...placed, warnings };
  if (displacement !== undefined) {
    const released: ReturnType<typeof reaches> = reaches(
      AutoMovieEngineVector3.add(place, displacement(opened)),
      context.offset + opened,
    );
    warnings.push(...(released.warnings ?? []));
    if (!released.success) return { ...released, warnings };
  }
  // The stance is taken over the carry the arm moves freely in, to the
  // placement or to an aperture passage's first stop, held through the
  // placement or the passage, and left over the free return, on the pick
  // up's minimum-jerk share (`pickUpAdjust.plants`).
  const rising: number =
    travel.free === undefined ? opened : duration - travel.free.retreat;
  const leaving: number = duration - rising;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const stood: (
    t: number,
    projection?: IAutoMovieMotionHumanPosture.Projection,
  ) => IAutoMovieMotionHumanPosture =
    stance === null
      ? (): IAutoMovieMotionHumanPosture => held
      : (
          t: number,
          projection?: IAutoMovieMotionHumanPosture.Projection,
        ): IAutoMovieMotionHumanPosture =>
          stance.at(
            t < free
              ? share(t / free)
              : t < rising
                ? 1
                : 1 - share((t - rising) / leaving),
            projection,
          );
  // The carry's and the return's progress, and the hand's key.
  const carried: ReturnType<typeof prepareMotionIntervalProgress> =
    prepareMotionIntervalProgress(0, down);
  const returned: ReturnType<typeof prepareMotionIntervalProgress> =
    prepareMotionIntervalProgress(duration - back, duration);
  const planted: number = displacement === undefined ? down : opened;
  const closed: IAutoMovieMotionHumanPosture["joints"] =
    prepareHumanGripFingers(side)(context.entry.pose);
  const flat: IAutoMovieMotionHumanPosture["joints"] = HumanHandShape(
    side,
    "flat",
  );
  const relaxed: IAutoMovieMotionHumanPosture["joints"] = HumanHandShape(
    side,
    "relaxed",
  );
  const openAt: ReturnType<typeof preparePrehensionShape> =
    preparePrehensionShape({ entry: closed, open: flat, closed: flat }, 1);
  const returnShape: ReturnType<typeof preparePrehensionShape> =
    preparePrehensionShape({ entry: flat, open: relaxed, closed: relaxed }, 1);
  const part: IAutoMovieMotionHumanContactWindow["part"] =
    side === "left" ? "leftHand" : "rightHand";
  const feet: IAutoMovieMotionHumanEntryState.ISupport[] =
    context.entry.supports.filter(
      (s: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        s.part === "leftFoot" || s.part === "rightFoot",
    );
  const mounted: ReturnType<typeof preparePutDownTargetSeated> | undefined = onto === undefined
    ? undefined
    : preparePutDownTargetSeated(context, onto, rested);
  warnings.push(...(mounted?.warnings ?? []));
  if (mounted?.success === false) return { ...mounted, warnings };
  const plan: IAutoMovieMotionHumanActionPlan = {
    end: duration,
    events: [
      ...(travel.aperture === undefined
        ? []
        : [{ name: "aperture", time: travel.aperture }]),
      { name: "placed", time: down },
      { name: "release", time: opened },
    ],
    defaults: [...(setback === undefined ? [] : [setback.use]), opening.use],
    contacts: [
      // Each foot keeps the contact the entry has it in, on the frame it
      // bears on: a seated body's hanging foot is planted on no floor. A
      // stance's stepping foot leaves and lands on its own windows.
      ...(stance === null
        ? feet.map(
            (
              s: IAutoMovieMotionHumanEntryState.ISupport,
            ): IAutoMovieMotionHumanContactWindow => ({
              part: s.part,
              kind: "plant",
              start: 0,
              end: 1,
              support: s.support,
            }),
          )
        : pickUpAdjustPreparePlants(stance, {
            leftFoot: feet.find((s) => s.part === "leftFoot")?.support,
            rightFoot: feet.find((s) => s.part === "rightFoot")?.support,
          })(free, rising, leaving, 1)),
      {
        part,
        kind: "grip",
        start: 0,
        end: down / duration,
        support: { kind: "prop", subject: context.params.prop },
      },
    ],
    ...(onto === undefined || mounted === undefined
      ? {}
      : {
          mounts: [
            {
              prop: context.params.prop,
              onto: onto.prop,
              point: onto.point,
              start: down / duration,
              // Set exactly on its seat, its own `via` socket on the
              // receiving one, or where it rests from the socket; the hand
              // brings it there.
              offset: mounted.value,
            },
          ],
        }),
    ...(on === undefined || onto !== undefined
      ? {}
      : {
          wears: [
            {
              prop: context.params.prop,
              bone: on.bone,
              start: down / duration,
            },
          ],
        }),
    contact: "placed",
    posture: (
      t: number,
      projection?: IAutoMovieMotionHumanPosture.Projection,
    ): IAutoMovieMotionHumanPosture => {
      const read: number = Math.min(duration, Math.max(0, t));
      const standing: IAutoMovieMotionHumanPosture = stood(read, projection);
      let wrist: IAutoMovieVector3;
      let turned: IAutoMovieQuaternion;
      let digits: IAutoMovieMotionHumanPosture["joints"];
      if (read < down) {
        wrist = travel.carry.wrist(read);
        turned = travel.carry.turn(read);
        digits = closed;
      } else if (read < opened) {
        wrist = place;
        turned = rotation;
        digits = openAt((read - down) / opening.value);
      } else {
        const r: number = read - opened;
        wrist = travel.retreat.wrist(back - r);
        turned = travel.retreat.turn(back - r);
        digits = returnShape(r / back);
      }
      // Ease the receiver's displacement in and out while matching its velocity through opening.
      if (displacement !== undefined) {
        const follow: number =
          read < down
            ? carried(read)
            : read < opened
              ? 1
              : 1 - returned(read);
        wrist = AutoMovieEngineVector3.add(
          wrist,
          AutoMovieEngineVector3.scale(displacement(read), follow),
        );
      }
      return {
        ...standing,
        joints: { ...standing.joints, ...digits },
        limbs: {
          ...standing.limbs,
          [limb]: {
            point: wrist,
            rotation: turned,
            bend,
            reference,
            ...(constraint === undefined ||
            (displacement === undefined && down <= read)
              ? placementLimits.length === 0 || read < down || opened <= read
                ? {}
                : { limits: placementLimits }
              : {
                  contact: constraint.contact,
                  limits: constraint.limits,
                }),
            ...(read < planted ? { planted: true } : {}),
          },
        },
      };
    },
  };
  if (displacement !== undefined) {
    const contact: ReturnType<ReturnType<typeof preparePutDownTargetCheckContact>> = preparePutDownTargetCheckContact(context, side, offset)(
      plan.posture(down),
      down,
    );
    warnings.push(...(contact.warnings ?? []));
    if (!contact.success) return { ...contact, warnings };
  }
  // A placement that stays where it is laid is planned as one admitted
  // trajectory of the arm (`trajectoryArmGoal`), as the pick up's reach is: the
  // carry from the arm the entry shows to the placing arm, the hold on the
  // placing frame while the fingers open, and the return to the hanging
  // arm. The carry and the return are the planner's joint-space
  // transports, so the forearm's twist and the wrist go continuously
  // between two arms the body can take, never through a world attitude
  // the forearm's twist range cannot follow (a slerped attitude switched
  // the twist between its range's ends), and never through a goal with no
  // attitude, which the limb fit reads as an untwisted forearm. A receiver
  // that moves keeps its tracked goals.
  if (
    context.carrier === undefined &&
    displacement === undefined &&
    mouth === undefined
  )
    return finish(trajectoryArmGoal({
      context,
      plan,
      side,
      span: {
        start: 0,
        ready: down,
        relax: opened,
        end: duration,
      },
      // Read past its end, the arm keeps the angles its return ended
      // with, never a fresh fit of the hanging goal on another branch.
      after: "angles",
    }));
  // An aperture's passage, from its first fixed stop through the opening to
  // the seat and back, is a route the hand keeps; the transports to that
  // stop and back from it are the planner's, as a placement's carry and
  // return are. Held to the transport's curve from the entry instead, the
  // hand left the arm's reach on the way to a front loader's door (the
  // washer, 23 mm at 0.72 s on f1) and passed through the neck on the way
  // back. A receiver that moves keeps the whole trajectory tracked.
  if (context.carrier === undefined && mouth !== undefined)
    return finish(trajectoryArmGoal({
      context,
      plan,
      side,
      span:
        displacement === undefined
          ? {
              start: 0,
              ready: travel.free!.carry,
              relax: duration - travel.free!.retreat,
              end: duration,
            }
          : { start: 0, ready: 0, relax: duration, end: duration },
    }));
  // Over a carrier the carrier keeps the body: the hand's work alone, its
  // goal riding the bone the target rides (a holster on the hips).
  if (context.carrier !== undefined)
    return finish(prepareCarriedHandPlan(
      plan,
      context,
      side,
      context.params.on?.bone ?? riding?.value,
    ));
  return finish(plan);

  function finish(value: IAutoMovieMotionHumanActionPlan): IAutoMovieResult.ISuccess<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError> {
    return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
  }
}

/**
 * The wrist's stops a put down's stance is read at (`humanReachStance`): along an
 * aperture's passage, from its first stop to the seat, at `PASSAGE` samples,
 * then the place itself.
 * Parameter place: The resting wrist, world metres.
 * Parameter travel: The placement's travel to it.
 * Returns: The stops, world metres.
 */
function putDownStops(
  place: IAutoMovieVector3,
  travel: IPutDownTravel,
): IAutoMovieVector3[] {
  if (travel.free === undefined) return [place];
  const free: number = travel.free.carry;
  const down: number = travel.carry.duration;
  return [
    ...Array.from(
      { length: PASSAGE },
      (_: unknown, k: number): IAutoMovieVector3 =>
        travel.carry.wrist(free + ((down - free) * k) / PASSAGE),
    ),
    place,
  ];
}

/**
 * The samples of an aperture's passage a put down's stance is read at, from
 * its first stop to the seat (`humanReachStance`): enough that the passage's
 * minimum-jerk transports between stops are read between their ends.
 */
const PASSAGE: number = 16;
