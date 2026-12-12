import {
  AutoMovieEngineGravity,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionClock,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPlaced,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieMotionManner,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import {
  prepareHumanArmAnglesAngles,
} from "../arm-placement/prepareHumanArmAnglesAngles";
import { humanArmCarryCarried } from "../arm-trajectory/humanArmCarryCarried";
import { humanPlacedArm } from "../arm-trajectory/humanPlacedArm";
import {
  prepareMotionClockThrough,
} from "../authored-motion-timing/prepareMotionClockThrough";
import {
  prepareLowerHumanPosture,
} from "../body-kinematics/prepareLowerHumanPosture";
import {
  prepareHumanPlacedShoulders,
} from "../body-placement/prepareHumanPlacedShoulders";
import { prepareHumanFrame } from "../floor-support/crawl/prepareHumanFrame";
import {
  prepareMotionClock,
} from "../floor-support/kneeling/prepareMotionClock";
import {
  prepareHumanPlacedJoint,
} from "../martial-forms/prepareHumanPlacedJoint";
import {
  composeMotionHumanAction,
} from "../phase-clock/composeMotionHumanAction";
import { motionClock } from "../phase-clock/motionClock";
import { readMotionManner } from "../phase-clock/readMotionManner";
import { locatePhaseFailure } from "../phase-clock/locatePhaseFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { motionMannerTime } from "../phase-clock/motionMannerTime";
import {
  prepareLiveHumanLegGoal as prepareHumanLegGoal,
} from "../pool-transitions/prepareLiveHumanLegGoal";
import { humanBaseStill } from "../stance-preparation/humanBaseStill";
import {
  prepareTurnedStrikingBlade,
} from "../striking-blade/prepareTurnedStrikingBlade";
import { readStrikingHeldGrips } from "../striking-held/readStrikingHeldGrips";
import { readStrikingHeldProps } from "../striking-held/readStrikingHeldProps";
import { COURT_STROKE_PROFILES } from "./COURT_STROKE_PROFILES";
import type { CourtStrokeKind } from "./CourtStrokeKind";
import type { CourtStrokeOffset } from "./CourtStrokeOffset";
import type { ICourtStrokeProfile } from "./ICourtStrokeProfile";
import type { Context } from "./court-stroke/Context";
import type { IOptions } from "./court-stroke/IOptions";
import { RACKET_CONTACT_HALF } from "./court-stroke/RACKET_CONTACT_HALF";
import { REFERENCE_STATURE } from "./court-stroke/REFERENCE_STATURE";
import { courtRacketWrist } from "./courtRacketWrist";
import { courtStrokeFeet } from "./courtStrokeFeet";
import { readHeldRacket } from "./readHeldRacket";

/** Plan a stroke with a held racket or hand, including its footing and contact. */
export function courtStroke(
  context: Context,
  kind: CourtStrokeKind,
  options: IOptions,
): ReturnType<typeof composeMotionHumanAction> {
  const body: Context["body"] = context.body;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const profile: ICourtStrokeProfile =
    COURT_STROKE_PROFILES[kind];
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    context.params.side,
  );
  const other: AutoMovieHumanSide = side === "right" ? "left" : "right";
  const handed: number = side === "left" ? 1 : -1;
  const size: number = body.measure.stature;
  const arm: number = body.measure.upperArm + body.measure.forearm;
  const scale: number = Math.sqrt(size / REFERENCE_STATURE);
  const modifiers: ReturnType<typeof readMotionManner> = readMotionManner(
    context,
    context.params.manner,
  );
  if (!modifiers.success) return locatePhaseFailure(context, modifiers);
  const manner: IAutoMovieMotionManner.IModifiers = modifiers.value;
  const ready: number = profile.beats[0] * scale;
  const impact: number = ready + profile.beats[1] * scale;
  const recovery: number = profile.beats[2] * scale;
  const end: number = impact + recovery;
  const halfFlight: number = (profile.air * scale) / 2;
  const clock: IAutoMovieMotionClock = motionMannerTime(
    motionClock(end, [
      { name: "stepStart", time: ready * 0.18 },
      { name: "plant", time: ready * 0.86 },
      { name: "ready", time: ready },
      { name: "strokeStart", time: ready },
      { name: "stroke", time: impact },
      ...(halfFlight > 0
        ? [
            { name: "takeoff", time: impact - halfFlight },
            { name: "landing", time: impact + halfFlight },
          ]
        : []),
      { name: "strokeEnd", time: impact + recovery * 0.56 },
      { name: "relax", time: impact + recovery * 0.67 },
    ]),
    manner,
    { holds: [], fixed: halfFlight > 0 ? ["takeoff", "stroke"] : [] },
  );
  const duration: number = clock.end;
  const frame: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame({
    origin: entry.root,
    yaw: entry.yaw,
  });
  function local(
    [x, y, z]: CourtStrokeOffset,
    metre: number,
  ): IAutoMovieVector3 {
    return frame.direction({
      x: handed * x * metre,
      y: y * metre,
      z: z * metre,
    });
  }
  const step: IAutoMovieVector3 = local(
    [profile.step[0], 0, profile.step[1]],
    size * manner.extent,
  );
  const moves: boolean = AutoMovieEngineVector3.length(step) > 0;
  const lead: AutoMovieHumanSide = profile.sameFoot ? side : other;
  function footprint(
    foot: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanFoot.IPlacement {
    const from: IAutoMovieMotionHumanFoot.IPlacement = context.entry.feet[foot];
    return moves && foot === lead
      ? { ...from, ankle: AutoMovieEngineVector3.add(from.ankle, step) }
      : from;
  }
  const landings: Readonly<
    Record<AutoMovieHumanSide, IAutoMovieMotionHumanFoot.IPlacement>
  > = {
    left: footprint("left"),
    right: footprint("right"),
  };
  const takeoff: number = halfFlight > 0 ? clock.time("takeoff") : 0;
  const landing: number = halfFlight > 0 ? clock.time("landing") : 0;
  function airborne(t: number): boolean {
    return t > takeoff && t < landing;
  }
  function lift(t: number): number {
    return airborne(t)
      ? AutoMovieEngineGravity.STANDARD * 0.5 * (t - takeoff) * (landing - t)
      : 0;
  }
  const extent: (s: number) => number = clock.envelope(
    ["start", "ready"],
    ["relax", "end"],
  );
  const transfer: (s: number) => number = clock.envelope(
    ["stepStart", "stroke"],
    ["relax", "end"],
  );
  const compression: (s: number) => number = clock.envelope(
    ["start", "ready"],
    [
      halfFlight > 0 ? "ready" : "strokeStart",
      halfFlight > 0 ? "takeoff" : "strokeEnd",
    ],
  );
  const turn: (t: number) => number = prepareMotionClock(
    clock,
    "ready",
    "stroke",
  ).progress;
  const absorbing: ((t: number) => number) | undefined =
    halfFlight > 0
      ? clock.envelope(["landing", "relax"], ["relax", "end"])
      : undefined;
  const span: IAutoMovieMotionHumanArmPlanned.ISpan = {
    start: 0,
    ready: clock.time("ready"),
    relax: clock.time("relax"),
    end: duration,
  };
  const sink: number = size * profile.sink;
  const yaw: number = profile.chamber[0];
  const yawChange: number = profile.hit[0] - yaw;
  const pitch: number = profile.chamber[2];
  const pitchChange: number = profile.hit[2] - pitch;
  const chamber: number = profile.chamber[1];
  const turnChange: number = profile.hit[1] - chamber;
  const turned = prepareTurnedStrikingBlade(1);
  function nominalPosture(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieMotionHumanPosture {
    const weight: number = extent(t);
    const u: number = turn(t);

    const horizontal: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      step,
      0.5 * transfer(t),
    );
    const absorb: number = absorbing === undefined ? 0 : absorbing(t) * 0.55;
    return turned(
      {
        ...posture,
        root: AutoMovieEngineVector3.add(posture.root, {
          ...horizontal,
          y: lift(t) - sink * (compression(t) + absorb),
        }),
        yaw: posture.yaw + handed * (weight * (yaw + yawChange * u)),
        pitch: posture.pitch + weight * (pitch + pitchChange * u),
      },
      handed * (weight * (chamber + turnChange * u)),
    );
  }
  const touchdown: IAutoMovieMotionHumanPosture | undefined =
    halfFlight > 0 ? nominalPosture(entry, landing) : undefined;
  const drop: number =
    touchdown !== undefined
      ? touchdown.root.y -
        prepareLowerHumanPosture(body)()({
          ...touchdown,
          limbs: {
            leftLeg: prepareHumanLegGoal(body, "left")(
              touchdown,
              landings.left,
              true,
            ),
            rightLeg: prepareHumanLegGoal(body, "right")(
              touchdown,
              landings.right,
              true,
            ),
          },
        }).root.y
      : 0;
  const settle: ((s: number) => number) | undefined =
    drop > 0
      ? clock.envelope(["stroke", "landing"], ["relax", "end"])
      : undefined;
  function postureAt(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieMotionHumanPosture {
    const nominal: IAutoMovieMotionHumanPosture = nominalPosture(posture, t);
    if (settle === undefined) return nominal;

    // Bring the hips to a reachable height by touchdown. Both sole paths
    // retain their original anchors and meet them at the landing event.
    return {
      ...nominal,
      root: { ...nominal.root, y: nominal.root.y - drop * settle(t) },
    };
  }
  const { primitives: feet, contacts }: ReturnType<typeof courtStrokeFeet> =
    courtStrokeFeet({
      body,
      stance: context.entry.feet,
      landings,
      stepFoot: moves ? lead : undefined,
      clock,
      clearance: 0.035 * size,
      flight: { enabled: halfFlight > 0, takeoff, landing, airborne, lift },
    });
  const primitives: IAutoMovieMotionHumanPrimitive[] = [
    { channels: ["root", "trunk"], start: 0, end: duration, write: postureAt },
    ...feet,
  ];

  const face: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    local(profile.face, 1),
  );
  const rawAxis: IAutoMovieVector3 = local(profile.axis, 1);
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(
      rawAxis,
      AutoMovieEngineVector3.scale(
        face,
        AutoMovieEngineVector3.dot(rawAxis, face),
      ),
    ),
  );
  const drive: IAutoMovieVector3 = local(profile.drive, arm * manner.extent);
  const strike: number = clock.time("stroke");
  const through = prepareMotionClockThrough(clock, [
    "ready",
    "stroke",
    "strokeEnd",
  ]);
  function straight(t: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.scale(drive, through(t) - 1);
  }
  const dominant: IAutoMovieVector3 = local(profile.reach, arm);
  const finish: IAutoMovieVector3 | undefined =
    profile.finish === undefined
      ? undefined
      : AutoMovieEngineVector3.subtract(
          local(profile.finish, arm),
          AutoMovieEngineVector3.add(
            dominant,
            straight(clock.time("strokeEnd")),
          ),
        );
  const recover: (t: number) => number =
    finish === undefined
      ? (): number => 0
      : prepareMotionClock(clock, "stroke", "strokeEnd").progress;
  const partner: IAutoMovieVector3 = local(profile.balance, arm);

  const centre = prepareHumanPlacedShoulders(body);
  const held: ReturnType<typeof readHeldRacket> | undefined =
    options.implement === undefined
      ? undefined
      : readHeldRacket(context, side, options.implement);
  if (held?.success === false) return withContactWarnings(held, modifiers);
  const tool: IAutoMovieMotionHumanStrikingHeld.ITool | undefined = held?.value;
  const racket: ReturnType<typeof courtRacketWrist> | undefined =
    tool === undefined
      ? undefined
      : courtRacketWrist(
          context,
          tool,
          axis,
          face,
          local([0.4, -0.5, -0.2], 1),
        );
  const aim: (s: number) => number = clock.envelope(
    ["start", "stroke"],
    ["stroke", "relax"],
  );
  const stow: (s: number) => number = prepareMotionClock(
    clock,
    "stroke",
    "relax",
  ).progress;
  const correction: IAutoMovieVector3 =
    options.contact === undefined
      ? AutoMovieEngineVector3.create(0, 0, 0)
      : contactCorrection(options.contact);

  function contactCorrection(contact: IAutoMovieVector3): IAutoMovieVector3 {
    // Convert the wrist line to the actual racket face line using the same
    // offsets the arm solver inverts for the held implement.
    const reach: IAutoMovieVector3 =
      profile.paired === true
        ? AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.add(dominant, partner),
            0.5,
          )
        : racket === undefined
          ? dominant
          : AutoMovieEngineVector3.add(dominant, racket.faceOffset);
    const nominal: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      centre(postureAt(entry, strike)),
      reach,
    );
    return AutoMovieEngineVector3.subtract(contact, nominal);
  }
  function handPoint(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
    place: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    const through: IAutoMovieVector3 = straight(t);
    const eased: number = recover(t);

    // The strike keeps its carried speed at contact. The free follow-through
    // curves towards a shoulder-relative finish as the world mark fades.
    const path: IAutoMovieVector3 =
      finish === undefined
        ? through
        : AutoMovieEngineVector3.add(
            through,
            AutoMovieEngineVector3.scale(finish, eased),
          );
    return AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.add(centre(posture), place),
      AutoMovieEngineVector3.add(
        path,
        AutoMovieEngineVector3.scale(correction, extent(t) * (1 - eased)),
      ),
    );
  }
  const otherShoulder = prepareHumanPlacedJoint(body, `${other}UpperArm`);
  const [out, up, forward]: CourtStrokeOffset = profile.balance;
  const balanceOut: number = handed * out * arm;
  const balanceUp: number = up * arm;
  const balanceForward: number = forward * arm;
  const balanceFacing: IAutoMovieVector3 = { x: -handed * 0.65, y: 0.76, z: 0 };
  function balanceHand(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): ReturnType<IAutoMovieMotionHumanPlaced.IArm["place"]> {

    const own: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame({
      origin: otherShoulder(posture),
      yaw: posture.yaw,
    });
    const opened: number = turn(t);

    // The free hand opens on its own side of the rotating shoulder. A
    // reversed copy of the striking path would pull it across the chest.
    return {
      point: own.point({
        x: balanceOut * (0.72 + 0.28 * opened),
        y: balanceUp,
        z: balanceForward * (1 - 0.4 * opened),
      }),
      facing: own.direction(balanceFacing),
      forward: own.direction({ x: 0, y: 0.2, z: 1 }),
    };
  }

  for (const hand of [side, other]) {
    const rest: ReturnType<ReturnType<typeof prepareHumanArmAnglesAngles>> =
      prepareHumanArmAnglesAngles(hand)(context.entry.pose);
    const strikes: boolean = hand === side || profile.paired === true;
    const place: IAutoMovieVector3 = hand === side ? dominant : partner;
    if (hand === side && racket !== undefined) {
      // The tool stays in the hand throughout. Only the face needs a
      // precise world site at impact. The arm planner connects that narrow
      // window to the available entry and recovery configurations.
      const half: number = Math.min(
        RACKET_CONTACT_HALF,
        (strike - span.ready) / 2,
        (span.relax - strike) / 2,
      );
      const contactStart: number = strike - half;
      const contactEnd: number = strike + half;
      const gripClock: IAutoMovieMotionClock = motionClock(duration, [
        { name: "contactStart", time: contactStart },
        { name: "contactEnd", time: contactEnd },
      ]);
      primitives.push(
        humanArmCarryCarried({
          body,
          side: hand,
          start: 0,
          end: duration,
          rest,
          weight: gripClock.envelope(
            ["start", "contactStart"],
            ["contactEnd", "end"],
          ),
          span: { ...span, ready: contactStart, relax: contactEnd },
          goal: (
            posture: IAutoMovieMotionHumanPosture,
            t: number,
          ): IAutoMovieHumanLimbGoal =>
            racket.goal(posture, handPoint(posture, t, place), aim(t), stow(t)),
        }),
      );
    } else
      primitives.push(
        ...humanPlacedArm({
          body,
          side: hand,
          start: 0,
          end: duration,
          rest,
          weight: extent,
          span,
          place: strikes
            ? (
                posture: IAutoMovieMotionHumanPosture,
                t: number,
              ): ReturnType<IAutoMovieMotionHumanPlaced.IArm["place"]> => ({
                point: handPoint(posture, t, place),
                facing: face,
                forward: axis,
              })
            : balanceHand,
        }),
      );
  }

  const planned: ReturnType<typeof composeMotionHumanAction> = withContactWarnings(composeMotionHumanAction({
    base: humanBaseStill(duration, entry, contacts),
    clock,
    primitives,
    contact: "stroke",
  }), modifiers, held);
  if (planned.value === null || tool === undefined) return planned;
  const plan: NonNullable<typeof planned.value> = planned.value;
  return { ...planned, value: {
    ...plan,
    contacts: [...plan.contacts, ...readStrikingHeldGrips(tool)],
    holds: readStrikingHeldProps(context, tool),
  } };
}
