import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanRise,
  IAutoMovieMotionHumanSeated,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_STEP } from "../../../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { HUMAN_BALANCE_TOLERANCE } from "../../../balance-authoring/HUMAN_BALANCE_TOLERANCE";
import { prepareGroundedBalance } from "../../../balance-reading/prepareGroundedBalance";
import { humanPostureHeading } from "../../../body-kinematics/humanPostureHeading";
import { contact as humanSupportFrameContact } from "../../../carrier-support/human-support-frame/contact";
import { floor as humanSupportFrameFloor } from "../../../carrier-support/human-support-frame/floor";
import { prepareStandFeet } from "../../../foot-support/prepareStandFeet";
import { prepareStandingLegs } from "../../../foot-support/prepareStandingLegs";
import { declared as humanPhysicsDeclared } from "../../../law/human-physics/declared";
import { fixed as humanPhysicsFixed } from "../../../law/human-physics/fixed";
import { prepare as humanPhysicsPrepare } from "../../../law/human-physics/prepare";
import { prepareDuring as humanPhysicsPrepareDuring } from "../../../law/human-physics/prepareDuring";
import { prepareStandRoot } from "../../../locomotion/prepareStandRoot";
import { readMotionManner } from "../../../phase-clock/readMotionManner";
import { withContactWarnings } from "../../../partner-contact/withContactWarnings";
import { prepareHumanFramePoint } from "../../../reference-frames/prepareHumanFramePoint";
import { prepareHipJoints } from "../../../rider-placement/equestrian/prepareHipJoints";
import { humanMountOffPlan } from "../../../rider-placement/mount-transfers/humanMountOffPlan";
import { prepareSeatedRoot } from "../../../seated-placement/prepareSeatedRoot";
import { descent as seatedTrajectoryDescent } from "../../../seated-placement/seated-trajectory/descent";
import { flexion as seatedTrajectoryFlexion } from "../../../seated-placement/seated-trajectory/flexion";
import { popliteal as seatedPopliteal } from "../../../seated-placement/seated/popliteal";
import { preparePerched as seatedPreparePerched } from "../../../seated-placement/seated/preparePerched";
import { prepareSocket as seatedPrepareSocket } from "../../../seated-placement/seated/prepareSocket";
import { prepareHumanPostureCorrection } from "../../../walking-terrain/posture-correction/prepareHumanPostureCorrection";
import { prepareBearingTrunkBalance } from "../../bracing/prepareBearingTrunkBalance";
import { prepareRiseFeet } from "../prepareRiseFeet";
import type { IBody as IRiseBodyBody } from "../rise-body/IBody";
import { riseBody } from "../riseBody";
import { riseSeatOff } from "../riseSeatOff";
import { DRAW as RISE_DRAW } from "./DRAW";
import { EDGE as RISE_EDGE } from "./EDGE";
import type { IPlanSat } from "./IPlanSat";
import { LAG as RISE_LAG } from "./LAG";
import { LIFT as RISE_LIFT } from "./LIFT";
import { NUDGE as RISE_NUDGE } from "./NUDGE";
import type { PlanEntryHeading } from "./PlanEntryHeading";
import { SHANK as RISE_SHANK } from "./SHANK";
import { STOOD as RISE_STOOD } from "./STOOD";
import { balance as riseBalance } from "./balance";

/*
 * Standing up from a seat, in the four phases of sit-to-stand (Schenkman,
 * Berger, Riley, Mann and Hodge 1990, Phys Ther 70:638): flexion momentum,
 * where the trunk flexes forward while the seat still bears the weight;
 * momentum transfer at seat-off, where the hips leave the seat and the body
 * moves forward over the feet; extension of the hips and knees; and
 * stabilisation.
 *
 * The goal is the seat socket's path from where it rests to where it stands
 * over the planted feet; the root follows from it and the trunk's pitch, and
 * the legs are solved onto the unmoved feet. The trunk flexes on a minimum-jerk
 * profile over the first half of the rise to a peak of at least `35 + 50 (1 -
 * r)` degrees, so it is still flexing fast when the seat is left (peak trunk
 * flexion closely follows seat-off, Schenkman et al.). Seat-off occurs at 36
 * percent of the rise (McDonald, Villarejo Mayor and Lennon 2025, Front Bioeng
 * Biotechnol 13:1605524). The seat still constrains the pelvis before release.
 * A requested hip correction starts when the feet take the load. A lumbar
 * correction uses the actual seat, hand and sole contacts of its phase. From
 * seat-off the socket travels forward and up to standing at 85 %, the trunk
 * returns upright by the end, and the hands leave the thighs, or the armrests
 * they pushed on, over the next 30 %. The time is `2 (1 + 0.6 (1 - r))` seconds
 * for a seat at `r` of the popliteal height, the seat height being where the
 * socket rests (provisional, as the sit's).
 *
 * Before it, a body sitting deep edges forward on the seat until its hip joints
 * stand at most one thigh length behind the ankles, so the knees come near over
 * the feet, as people do before rising from a deep seat (a provisional rule,
 * kept 0.6 thigh lengths inside the front edge when the entered sit names its
 * seat); the edging takes `0.4 + 1.5 d` seconds for `d` metres (provisional).
 *
 * Then each foot standing ahead of its knee is drawn back, one at a time over
 * `DRAW` seconds with a `LIFT` clearance, until the ankle stands behind the
 * knee with the shank 12 degrees forward of vertical, inside the 10 to 15
 * degrees of a prepared sit-to-stand (moving the feet behind the knees reduces
 * the trunk lean the rise needs; Shepherd and Koh 1996, Scand J Rehabil Med
 * 28:79, values provisional). A pelvis that stands more than 1 cm aside of the
 * feet's middle, as after a shift along the seat, has both feet set across by
 * that distance in the same draws, the foot on that side first: the body rises
 * between its feet, not over the edge of their base.
 *
 * The rise reads only the seated posture it is entered from, so it follows a
 * sit, a shift or any posture with the socket on a seat. Events `seatOff` and
 * `standing`; the seat window ends at seat-off.
 *
 * A seat above 1.2 of the popliteal height with a foot off the floor, as a bar
 * stool or a saddle is sat on, is got off instead (HumanMountOff), ahead
 * of the seat or to the side `to` names, with the same events.
 */

/**
 * Plan a rise.
 * Parameter context: The action's context.
 * Returns: The plan.
 * When the requested balancing part cannot move on the
 * selected support.
 */
export function plan(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRise.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const socketOf: ReturnType<typeof seatedPrepareSocket> =
    seatedPrepareSocket(body);
  const start: IAutoMovieVector3 = socketOf(context.entry.posture);
  const under: number = humanSupportFrameFloor(body, context.entry);
  const r: number = (start.y - under) / seatedPopliteal(body);

  // A seat above the band with a foot off the floor is got off, not risen from over the feet.
  if (seatedPreparePerched(body)(context.entry, start, under)) {
    const balance = humanPhysicsFixed(
      context.params,
      "perch dismounts require the seat and feet together to support the transfer",
      { balance: riseBalance },
    );
    const dismount: ReturnType<typeof humanMountOffPlan> = humanMountOffPlan(context, start, r);
    return balance.success
      ? dismount
      : { ...dismount, warnings: [...balance.errors, ...(dismount.warnings ?? [])] };
  }
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, context.params.manner);
  if (!manner.success) return manner;
  const rising: number =
    seatedTrajectoryDescent(r) *
    manner.value.tempo;
  const yaw: number = context.entry.posture.yaw;
  const legged: ReturnType<ReturnType<typeof prepareStandingLegs>> =
    prepareStandingLegs(body)(yaw);
  const rests: IAutoMovieMotionHumanSeated.ISeat["armrests"] =
    context.entry.base.kind === "seated"
      ? context.entry.base.seat?.armrests
      : undefined;
  const pitch0: number = context.entry.posture.pitch;
  const entryHeading: Pick<IAutoMovieMotionHumanPosture, PlanEntryHeading> = {
    yaw,
    pitch: pitch0,
    roll: 0,
  };
  const entryRoot: ReturnType<typeof prepareSeatedRoot> = prepareSeatedRoot(
    body,
    entryHeading,
  );
  const feet: Record<AutoMovieHumanSide, IAutoMovieVector3> =
    prepareStandFeet(body)(context.entry, yaw).flat;
  const relaxed: IAutoMovieMotionHumanPosture["joints"] = {
    ...body.relaxed,
    ...body.upright.joints,
  };
  const turned: ReturnType<typeof prepareHumanFramePoint> =
    prepareHumanFramePoint({ origin: { x: 0, y: 0, z: 0 }, yaw });
  const hipsAt: ReturnType<typeof prepareHipJoints> = prepareHipJoints(body);
  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const rootOf: ReturnType<typeof prepareStandRoot> = prepareStandRoot(body);

  // Shallow sitting first: the pelvis edges forward on the seat until the
  // hip joints stand at most one thigh length behind the ankles, staying
  // 0.6 thigh lengths inside the front edge when the entered sit names its
  // seat.
  const forwardDir: IAutoMovieVector3 = turned({ x: 0, y: 0, z: 1 });
  function along(p: IAutoMovieVector3): number {
    return p.x * forwardDir.x + p.z * forwardDir.z;
  }

  // The hip joints' middle along the heading, under the entry's pitch.
  const entryTurn: ReturnType<typeof humanPostureHeading> =
    humanPostureHeading(entryHeading);
  function hipJointAt(socket: IAutoMovieVector3): number {
    const hips: Record<AutoMovieHumanSide, IAutoMovieVector3> = hipsAt(
      entryRoot(socket),
      entryTurn,
    );
    return (along(hips.left) + along(hips.right)) / 2;
  }
  const ankles: number = (along(feet.left) + along(feet.right)) / 2;
  let scoot: number = Math.max(
    0,
    ankles - hipJointAt(start) - body.measure.thigh,
  );
  const from: IAutoMovieMotionHumanEntryState["from"] = context.entry.from;
  const sat: IAutoMovieMotionHumanSeated.ISeat | undefined =
    from !== undefined && from.family === "sit"
      ? (from.params as IPlanSat).seat
      : undefined;
  if (sat !== undefined)
    scoot = Math.min(
      scoot,
      Math.max(0, along(sat.at) - 0.6 * body.measure.thigh - along(start)),
    );
  const edging: number = scoot > RISE_EDGE ? 0.4 + 1.5 * scoot : 0;
  const begin: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    start,
    AutoMovieEngineVector3.scale(forwardDir, scoot),
  );
  const edged:
    | ReturnType<typeof AutoMovieEngineVector3.prepareLerp>
    | undefined =
    edging > 0 ? AutoMovieEngineVector3.prepareLerp(start, begin) : undefined;

  // Then the feet are drawn back, one at a time, until each ankle stands
  // behind its knee with the shank at an angle forward of vertical, and
  // across, until their middle stands under the pelvis again.
  const leftDir: IAutoMovieVector3 = turned({ x: 1, y: 0, z: 0 });
  function across(p: IAutoMovieVector3): number {
    return p.x * leftDir.x + p.z * leftDir.z;
  }
  const aside: number =
    across(begin) - (across(feet.left) + across(feet.right)) / 2;
  const hipBegin: number = hipJointAt(begin);
  function drawAt(
    angle: number,
  ): Record<AutoMovieHumanSide, IAutoMovieVector3> {
    const behind: number =
      hipBegin +
      body.measure.thigh -
      body.measure.shank * Math.sin((angle * Math.PI) / 180);
    // One foot drawn back and across.
    function drawnFoot(foot: IAutoMovieVector3): IAutoMovieVector3 {
      let out: IAutoMovieVector3 = foot;
      const back: number = along(foot) - behind;
      if (back > RISE_NUDGE)
        out = AutoMovieEngineVector3.subtract(
          out,
          AutoMovieEngineVector3.scale(forwardDir, back),
        );
      if (Math.abs(aside) > RISE_NUDGE)
        out = AutoMovieEngineVector3.add(
          out,
          AutoMovieEngineVector3.scale(leftDir, aside),
        );
      return out;
    }
    return { left: drawnFoot(feet.left), right: drawnFoot(feet.right) };
  }

  // The seat height sets peak flexion. Release fixes the start of foot-supported hip balance.
  const flex: number = 0.5 * rising;
  function pitchAt(t: number, peak: number): number {
    return pitch0 + (peak - pitch0) * share(t / flex);
  }
  const drawn: ReturnType<typeof drawAt> = drawAt(RISE_SHANK[0]!);
  const peak: number = seatedTrajectoryFlexion(r);
  const off: number = riseSeatOff(rising);

  let clock: number = edging;
  let leftSwing: [number, number] | undefined;
  let rightSwing: [number, number] | undefined;
  // The foot on the side the feet move to leads, so they never cross.
  for (const side of aside < 0
    ? (["right", "left"] as const)
    : (["left", "right"] as const)) {
    if (side === "left" ? drawn.left === feet.left : drawn.right === feet.right)
      continue;
    const swing: [number, number] = [clock, clock + RISE_DRAW];
    if (side === "left") leftSwing = swing;
    else rightSwing = swing;
    clock += RISE_DRAW;
  }
  const swings: Partial<Record<AutoMovieHumanSide, [number, number]>> = {
    ...(leftSwing === undefined ? {} : { left: leftSwing }),
    ...(rightSwing === undefined ? {} : { right: rightSwing }),
  };
  const prepared: number = clock;
  const legsAt: ReturnType<typeof prepareRiseFeet> = prepareRiseFeet({
    feet,
    drawn,
    swings,
    draw: RISE_DRAW,
    lift: RISE_LIFT,
    legged,
  });

  // The standing posture the rise ends in: the stand law's pelvis over the drawn feet.
  const standing: IAutoMovieVector3 = rootOf(drawn, yaw);
  const goal: IAutoMovieVector3 = socketOf({
    root: standing,
    yaw,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  });
  const away: number = off;
  const seatOff: number = prepared + away;
  const duration: number = prepared + rising;
  function ratio(t: number): number {
    return t / duration;
  }

  // The hands' goals at each second, on the thighs or the armrests and
  // leaving them, are fitted along the rise's trajectory, each second
  // continuing the swivel the trajectory chose before it.
  const releasing: number = 0.3 * rising;
  const released: number = prepared + away + releasing;
  const preparedBody: ReturnType<typeof riseBody> = withContactWarnings(riseBody({
    context,
    body,
    yaw,
    pitch0,
    relaxed,
    legged,
    legsAt,
    rests,
    entryRoot,
    edged,
    edging,
    begin,
    goal,
    drawn,
    swings,
    prepared,
    away,
    rising,
    flex,
    pitchAt,
    peak,
    duration,
    seatOff,
    releasing,
    released,
    STOOD: RISE_STOOD,
    LAG: RISE_LAG,
  }), manner);
  if (!preparedBody.success) return preparedBody;
  const { posture: rose, settles }: IRiseBodyBody = preparedBody.value;
  const seatedSupport: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    context.entry.supports.find(
      (contact: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        contact.part === "seat",
    );
  const backSupport: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    context.entry.supports.find(
      (contact: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        contact.part === "back" && contact.material !== undefined,
    );
  const contacts: IAutoMovieMotionHumanContactWindow[] = [
    {
      part: "seat",
      kind: "seat",
      start: 0,
      end: ratio(seatOff),
      support:
        seatedSupport?.support ?? humanSupportFrameContact(context, "seat"),
      ...(edging !== 0 || seatedSupport?.material === undefined
        ? {}
        : {
            material: seatedSupport.material,
          }),
    },
    ...(backSupport === undefined
      ? []
      : [{ ...backSupport, start: 0, end: 0 }]),
  ];
  for (const { side, swing, rest, settled } of [
    {
      side: "left" as const,
      swing: leftSwing,
      rest: rests?.left,
      settled: settles.left,
    },
    {
      side: "right" as const,
      swing: rightSwing,
      rest: rests?.right,
      settled: settles.right,
    },
  ]) {
    const windows: [
      IAutoMovieMotionHumanContactWindow["part"],
      number,
      number,
    ][] =
      swing === undefined
        ? [[`${side}Foot`, 0, 1]]
        : [
            [`${side}Foot`, 0, ratio(swing[0])],
            [`${side}Foot`, ratio(swing[1]), 1],
          ];

    // A hand on an armrest pushes on it until the seat leaves the seat,
    // from the start, or from when it has settled there while the feet were
    // drawn (`riseBody.IBody.settles`).
    if (rest !== undefined)
      windows.push([
        `${side}Hand`,
        settled === true ? ratio(prepared) : 0,
        ratio(seatOff),
      ]);
    for (const [part, start, end] of windows)
      contacts.push({
        part,
        kind: "plant",
        start,
        end,
        support: humanSupportFrameContact(context, part),
      });
  }

  const events: IAutoMovieMotionHumanActionPlan["events"] = [
    { name: "seatOff", time: seatOff },
    { name: "standing", time: prepared + RISE_STOOD * rising },
  ];
  const requested: IAutoMovieMotionHumanBalance.Window = humanPhysicsPrepare(
    context.params,
    { balance: riseBalance },
    context.offset,
    { end: duration, events },
    context.time,
    context.notice,
  );
  const window: IAutoMovieMotionHumanBalance.Window =
    requested?.by === "hips"
      ? humanPhysicsPrepareDuring(requested)(seatOff, duration)
      : requested;
  const adjust: ReturnType<typeof prepareGroundedBalance> =
    window?.by === "trunk"
      ? prepareBearingTrunkBalance(body, window, duration, contacts)
      : prepareGroundedBalance(body, window);
  if (!adjust.success) return withContactWarnings(adjust, preparedBody);
  // The correction is solved at its knots on the rise's own posture and
  // read from their trajectory (`prepareHumanPostureCorrection`).
  const corrected: (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ) => IAutoMovieMotionHumanPosture =
    window === null
      ? (
          posture: IAutoMovieMotionHumanPosture,
        ): IAutoMovieMotionHumanPosture => posture
      : prepareHumanPostureCorrection(
          rose,
          window,
          contacts.flatMap(
            (contact: IAutoMovieMotionHumanContactWindow): number[] => [
              contact.start * duration,
              contact.end * duration,
            ],
          ),
          (
            posture: IAutoMovieMotionHumanPosture,
            t: number,
          ): IAutoMovieMotionHumanPosture => adjust.value(posture, t),
          {
            root: HUMAN_BALANCE_TOLERANCE,
            angle: AutoMovieEngineRomTolerance,
            step: HUMAN_ARM_TRAJECTORY_STEP,
          },
        );
  return {
    ...withContactWarnings(adjust, preparedBody),
    value: {
      end: duration,
      events,
      ...humanPhysicsDeclared(context.params, window),
      contacts,
      base: { kind: "standing" },
      posture: (t: number): IAutoMovieMotionHumanPosture => corrected(rose(t), t),
    },
  };
}
