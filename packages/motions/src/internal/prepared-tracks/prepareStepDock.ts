import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanStep,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { humanPostureHeadingAngles } from "../body-kinematics/humanPostureHeadingAngles";
import { prepareLowerHumanPosture } from "../body-kinematics/prepareLowerHumanPosture";
import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { humanFrameForward } from "../floor-support/crawl/humanFrameForward";
import { HUMAN_FOOT_SOCKETS } from "../foot-support/HUMAN_FOOT_SOCKETS";
import { checkSupportTransferDock } from "../foot-support/checkSupportTransferDock";
import { humanFootHeading } from "../foot-support/humanFootHeading";
import { prepareHumanFootPivotPlacement } from "../foot-support/prepareHumanFootPivotPlacement";
import { prepareHumanFootSockets } from "../foot-support/prepareHumanFootSockets";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { FROM_INPUT } from "./prepare-step-dock/FROM_INPUT";
import type { IDockKey } from "./prepare-step-dock/IDockKey";
import type { IPreparedDockLeg } from "./prepare-step-dock/IPreparedDockLeg";
import type { ISurface } from "./prepare-step-dock/ISurface";
import { TO_INPUT } from "./prepare-step-dock/TO_INPUT";
import { admit as prepareStepDockAdmit } from "./prepare-step-dock/admit";
import { prepareContains } from "./prepare-step-dock/prepareContains";
import { preparePoint } from "./prepare-step-dock/preparePoint";
import { projection } from "./prepare-step-dock/projection";
import { refuse } from "./prepare-step-dock/refuse";
import { surface } from "./prepare-step-dock/surface";
import { prepareHumanJointTrack } from "./prepareHumanJointTrack";
import { prepareHumanLegTrack } from "./prepareHumanLegTrack";
import { prepareHumanRootTrack } from "./prepareHumanRootTrack";

/**
 * Prepare two short steps while the named support rectangles are docked.
 *
 * Drake's FixedOffsetFrame (BSD-3-Clause) composes a live parent pose with a
 * constant material offset (`X_WF = X_WP * X_PF`). A dock plant uses that relation.
 * At trailing touchdown the root's current world pose is expressed in the
 * destination carrier, so the reference change preserves the boundary pose.
 *
 * Keep the original dock's 65 mm swing and four contact instants. The
 * departure and arrival rectangles must admit the whole sole within the
 * short-step distance. The root keys share the source frame until the last
 * sole lands, and the last key is expressed in the deck's frame for settling.
 *
 * @param context The standing entry and the two named surface readers.
 * @param params The two-step dock and its authored cue names.
 * @returns The transfer's fixed phases and prepared base, or findings for
 *   an inadmissible dock or stance.
 * @see https://github.com/RobotLocomotion/drake/blob/a09e1934c7efe9350ce61edb978375f6c9386862/multibody/tree/fixed_offset_frame.h
 */
export function prepareStepDock<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  params: IAutoMovieMotionHumanStep.IDock<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanStep.IPreparedDock<Instant>, IAutoMovieMotionError, null> {
  const { body, entry, offset }: typeof context = context;
  const admitted: ReturnType<typeof prepareStepDockAdmit> = prepareStepDockAdmit(params);
  if (!admitted.success) return located(admitted);
  const { cues }: IAutoMovieMotionHumanStep.IDock<Instant> = params;
  const end: number = params.duration;
  const leadOff: number = 0.18 * end;
  const leadOn: number = 0.44 * end;
  const trailOff: number = 0.55 * end;
  const trailOn: number = 0.82 * end;
  const through: number = offset + trailOn;
  const readFrom: ReturnType<typeof surface> = surface(
    context.prop(params.from.prop),
    params.from,
    "from",
    offset,
    through,
  );
  if (!readFrom.success) return located(readFrom);
  const from: ISurface = readFrom.value;
  const readTo: ReturnType<typeof surface> = surface(
    context.prop(params.to.prop),
    params.to,
    "to",
    offset,
    through,
  );
  if (!readTo.success) return located(readTo);
  const to: ISurface = readTo.value;
  const docked: ReturnType<typeof checkSupportTransferDock> =
    checkSupportTransferDock(
      from,
      to,
      offset,
      trailOn,
      params.docking === "co-moving",
    );
  if (!docked.success) return located(docked);
  const touchdown: typeof docked.value = docked.value;
  if (Math.abs(from.origin.y - to.origin.y) > 0.002)
    return located(refuse(
      "to",
      to.origin.y - from.origin.y,
      "The two surfaces are at different heights",
      "Dock the deck level with the platform",
    ));
  const forward: IAutoMovieVector3 = humanFrameForward(entry.posture.yaw);
  const oldEdge: number = Math.max(...projection(from, forward));
  const newEdge: number = Math.min(...projection(to, forward));
  const gap: number = newEdge - oldEdge;
  if (gap < -0.002 || gap > 0.13)
    return located(refuse(
      "to",
      gap,
      "The facing direction does not cross a clear short gap between the named surfaces",
      "Face the deck across a gap from 0 to 0.13 metres",
    ));
  const inFrom: (position: IAutoMovieVector3) => boolean = prepareContains(
    from,
  );
  const inTo: (position: IAutoMovieVector3) => boolean = prepareContains(to);
  const at: IAutoMovieVector3 = preparePoint(to)({
    x: params.landing?.x ?? 0,
    y: 0,
    z: params.landing?.z ?? 0,
  });
  const entryBones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
    entry.pose,
  );
  const mean: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    entry.feet.left.ankle, entry.feet.right.ankle,
  )(0.5);

  /** Admit the whole sole at both ends of its swing. */
  function land(side: AutoMovieHumanSide): IAutoMovieResult<IAutoMovieMotionHumanFoot.IPlacement, IAutoMovieMotionError, null> {
    const part: "leftFoot" | "rightFoot" = `${side}Foot`;
    const standing: IAutoMovieMotionHumanEntryState.IFoot = entry.feet[side];
    const support: IAutoMovieMotionHumanEntryState.ISupport | undefined =
      entry.supports.find((contact) => contact.part === part);
    const sockets: IAutoMovieMotionHumanFoot.ISocket[] =
      prepareHumanFootSockets(body, side)(entryBones);
    const low: number = Math.min(...sockets.map(({ point }) => point.y));
    if (
      entry.base.kind !== "standing" ||
      !standing.planted ||
      support?.kind !== "plant" ||
      support.support.kind !== "prop" ||
      support.support.subject !== params.from.prop ||
      Math.abs(low - from.origin.y) > 0.006 ||
      sockets.some(({ point }) => !inFrom(point))
    )
      return refuse(
        "from",
        side,
        "The entry sole does not stand on the named platform",
        "Start with both feet planted inside the platform surface",
      );
    const d: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      standing.ankle,
      mean,
    );
    const goal: IAutoMovieMotionHumanFoot.IPlacement =
      prepareHumanFootPivotPlacement(body, side, {
        type: "socket",
        socket: "sole",
      })(
        AutoMovieEngineVector3.add(at, { ...d, y: 0 }),
        humanFootHeading(standing.rotation),
        0,
      );
    const distance: number = AutoMovieEngineVector3.distance(
      goal.ankle,
      standing.ankle,
    );
    if (distance > 0.45 * body.measure.hipHeight)
      return refuse(
        "landing",
        distance,
        "A sole would need more than the draft's short-step reach",
        "Bring the landing station closer to the entry stance",
      );
    if (
      HUMAN_FOOT_SOCKETS.some(
        (socket): boolean => !inTo(prepareHumanFootPoint(body, side, socket)()(goal)),
      )
    )
      return refuse(
        "landing",
        side,
        "A landing sole extends past the named deck surface",
        "Move the station inward or use a wider deck surface",
      );
    return { success: true, value: goal };
  }

  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"shift" | Instant>> =
    AutoMovieMotionHumanPhases.sequenceResult<"shift" | Instant>(context, {
      phases: [
        { name: "shift", length: { type: "at", time: leadOff }, event: false },
        { name: cues.leadToeOff, length: { type: "at", time: leadOn } },
        { name: cues.leadContact, length: { type: "at", time: trailOff } },
        { name: cues.trailToeOff, length: { type: "at", time: trailOn } },
        { name: cues.trailContact, length: { type: "at", time: end } },
      ],
    });
  if (!timed.success) return located(timed);
  const phases: IAutoMovieMotionHumanPhases<Instant | "start" | "shift" | "end"> = timed.value;
  const leftLand: ReturnType<typeof land> = land("left");
  if (!leftLand.success) return located(leftLand);
  const rightLand: ReturnType<typeof land> = land("right");
  if (!rightLand.success) return located(rightLand);
  const leftGoal: IAutoMovieMotionHumanFoot.IPlacement = leftLand.value;
  const rightGoal: IAutoMovieMotionHumanFoot.IPlacement = rightLand.value;
  const leadMiddle: number = (leadOff + leadOn) / 2;
  const trailMiddle: number = (trailOff + trailOn) / 2;
  // Read each carrier at the authored keys once. The endpoint check has already
  // supplied the two frames needed to change the root's reference at touchdown.
  const keys: readonly IDockKey[] = [
    { time: 0, platform: from.propFrame, deck: to.propFrame },
    ...[leadOff, leadMiddle, leadOn, trailOff, trailMiddle].map(
      (time: number): IDockKey => ({
        time,
        platform: from.rests ? from.propFrame : from.frame(offset + time),
        deck: to.rests ? to.propFrame : to.frame(offset + time),
      }),
    ),
    { time: trailOn, ...touchdown },
  ];
  const startLocal: (frame: IAutoMovieRigidTransform) => IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(from.propFrame);
  const endLocal: (frame: IAutoMovieRigidTransform) => IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(to.propFrame);
  const swingLift: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    to.localRotation,
    { x: 0, y: 0.065, z: 0 },
  );
  const left: IPreparedDockLeg = leg("left", leftGoal);
  const right: IPreparedDockLeg = leg("right", rightGoal);
  const entered: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const { posture }: IAutoMovieMotionHumanEntryState = entry;
  const root: IAutoMovieRigidTransform =
    entry.pose.root === null
      ? { position: posture.root, rotation: humanPostureHeading(posture) }
      : {
          position: entry.pose.root.translation,
          rotation: entry.pose.root.rotation,
        };
  const rootLocal: IAutoMovieRigidTransform = startLocal(root);
  const supportSide: AutoMovieHumanSide = params.lead === "left"
    ? "right"
    : "left";
  const shift: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.subtract(entry.feet[supportSide].ankle, mean),
    0.6,
  );
  shift.y = 0;
  const displacement: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    AutoMovieEngineVector3.prepareLerp(leftGoal.ankle, rightGoal.ankle)(0.5),
    mean,
  );
  const opening: (time: number) => number = phases.ratio(
    "start",
    cues.leadToeOff,
  );
  const crossing: (time: number) => number = phases.ratio(
    cues.leadToeOff,
    cues.trailToeOff,
  );
  const closing: (time: number) => number = phases.ratio(
    cues.trailToeOff,
    cues.trailContact,
  );
  const lower: ReturnType<ReturnType<typeof prepareLowerHumanPosture>> =
    prepareLowerHumanPosture(body)();
  const toStartPoint: (point: IAutoMovieVector3) => IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.prepareLocalPoint(from.propFrame);
  // Keep exact entry height. Fit the remaining root keys to the prepared
  // ankle path, including swing apexes where the pelvis has to clear the step.
  const positions: AutoMovieEngineMotionKeyCurve.IVectorKey[] = keys.map(
    (
      { time, platform, deck }: IDockKey,
      index: number,
    ): AutoMovieEngineMotionKeyCurve.IVectorKey => {
      if (index === 0) return { time, type: "stop", value: rootLocal.position };
      const across: number = crossing(time);
      const close: number = closing(time);
      const nominal: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.add(
          root.position,
          AutoMovieEngineVector3.scale(displacement, 0.5 * (across + close)),
        ),
        AutoMovieEngineVector3.scale(shift, opening(time) - 2 * across + close),
      );
      const carried: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(platform)({
        position: toStartPoint(nominal),
        rotation: rootLocal.rotation,
      });
      const point: IAutoMovieVector3 = lower({
        ...posture,
        ...humanPostureHeadingAngles(carried.rotation),
        root: carried.position,
        limbs: {
          leftLeg: {
            point: left.ankle(time, platform, deck),
            bend: carried.position,
            planted: true,
          },
          rightLeg: {
            point: right.ankle(time, platform, deck),
            bend: carried.position,
            planted: true,
          },
        },
      }).root;
      return {
        time,
        type: time === trailOn ? "stop" : "pass",
        value: AutoMovieEngineRigidTransform.prepareLocalPoint(platform)(point),
      };
    },
  );
  // Convert the final source-local key into the destination at the same film
  // instant so the change of frame makes no displacement at the boundary.
  const arrived: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(touchdown.deck)(
      AutoMovieEngineRigidTransform.prepareCompose(touchdown.platform)({
        position: positions[positions.length - 1]!.value,
        rotation: rootLocal.rotation,
      }),
    );
  return { ...timed, value: {
    phases,
    base: prepareHumanPart({
      ...entered,
      inputs: [
        { name: FROM_INPUT, target: { type: "root", entity: params.from.prop } },
        { name: TO_INPUT, target: { type: "root", entity: params.to.prop } },
      ],
      tracks: [
        ...entered.tracks.filter(({ type }) => type !== "root"),
        prepareHumanRootTrack({
          start: 0,
          end: trailOn,
          input: FROM_INPUT,
          position: positions,
          rotation: [{ time: 0, type: "stop", value: rootLocal.rotation }],
        }),
        prepareHumanRootTrack({
          start: trailOn,
          end,
          input: TO_INPUT,
          position: [{ time: trailOn, type: "stop", value: arrived.position }],
          rotation: [{ time: trailOn, type: "stop", value: arrived.rotation }],
        }),
        ...left.tracks,
        ...right.tracks,
      ],
      contacts: [
        ...entered.contacts.filter(({ part }) => part !== "leftFoot" && part !== "rightFoot"),
        ...left.contacts,
        ...right.contacts,
      ],
      ends: { kind: "standing" },
    }),
  } };

  function located(failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return {
      ...failure,
      errors: failure.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => ({
        ...error,
        performer: error.performer || context.subject,
        location: {
          ...error.location,
          subject: error.location?.subject ?? context.subject,
          filmTime: error.location?.filmTime ?? offset,
        },
      })),
    };
  }

  /** Key the swing in the deck prop and hold each plant in its own prop. */
  function leg(
    side: AutoMovieHumanSide,
    goal: IAutoMovieMotionHumanFoot.IPlacement,
  ): IPreparedDockLeg {
    const leading: boolean = side === params.lead;
    const off: number = leading ? leadOff : trailOff;
    const middle: number = leading ? leadMiddle : trailMiddle;
    const on: number = leading ? leadOn : trailOn;
    const lift: IDockKey = keys[leading ? 1 : 4]!;
    const foot: IAutoMovieMotionHumanEntryState.IFoot = entry.feet[side];
    const anchored: IAutoMovieRigidTransform = startLocal({
      position: foot.ankle,
      rotation: foot.rotation,
    });
    const launch: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareRelative(lift.deck)(
        AutoMovieEngineRigidTransform.prepareCompose(lift.platform)(anchored),
      );
    const landing: IAutoMovieRigidTransform = endLocal({
      position: goal.ankle,
      rotation: goal.rotation,
    });
    const apex: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.prepareLerp(launch.position, landing.position)(0.5),
      swingLift,
    );
    const swing: IAutoMovieMotionHumanPreparedLimb = prepareHumanLegTrack(context, {
      side,
      start: off,
      end,
      input: TO_INPUT,
      keys: [
        {
          type: "stop",
          time: off,
          ankle: launch.position,
          rotation: launch.rotation,
        },
        {
          type: "pass",
          time: middle,
          ankle: apex,
          rotation: AutoMovieEngineQuaternion.prepareSlerp(
            launch.rotation,
            landing.rotation,
          )(0.5),
        },
        {
          type: "stop",
          time: on,
          ankle: landing.position,
          rotation: landing.rotation,
        },
      ],
    });
    const ankle: (time: number) => IAutoMovieVector3 = prepareReadPreparedVector(
      swing.position,
    );
    const part: "leftFoot" | "rightFoot" = `${side}Foot`;
    const toe: readonly [number, number, number] | undefined =
      entry.posture.joints[`${side}Toes`];
    const entryContact: IAutoMovieMotionHumanEntryState.ISupport =
      entry.supports.find((contact) => contact.part === part)!;
    return {
      tracks: [
        prepareHumanLegTrack(context, {
          side,
          start: 0,
          end: off,
          input: FROM_INPUT,
          keys: [
            {
              type: "stop",
              time: 0,
              ankle: anchored.position,
              rotation: anchored.rotation,
            },
          ],
        }),
        swing,
        prepareHumanJointTrack({
          bone: `${side}Toes`,
          start: off,
          end,
          blend: "replace",
          angles: [
            {
              type: "stop",
              time: off,
              value: { x: toe?.[0] ?? 0, y: toe?.[1] ?? 0, z: toe?.[2] ?? 0 },
            },
            { type: "stop", time: on, value: { x: 0, y: 0, z: 0 } },
          ],
        }),
      ],
      contacts: [
        { ...entryContact, start: 0, end: off / end },
        {
          part,
          kind: "plant",
          start: on / end,
          end: 1,
          support: { kind: "prop", subject: params.to.prop },
        },
      ],
      ankle: (time, platform, deck) =>
        time < off
          ? AutoMovieEngineRigidTransform.preparePoint(platform)(
              anchored.position,
            )
          : AutoMovieEngineRigidTransform.preparePoint(deck)(ankle(time)),
    };
  }
}
