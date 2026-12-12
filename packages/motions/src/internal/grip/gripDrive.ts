import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanSlot } from "../../authoring/AutoMovieMotionHumanSlot";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { prepareHumanGripFixedHingeDriveProfile } from "../prepared-tracks/prepareHumanGripFixedHingeDriveProfile";
import { prepareHumanStopScalarCurve } from "../prepared-tracks/prepareHumanStopScalarCurve";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { UP } from "../reference-frames/UP";
import type { IDriven } from "./IDriven";
import { articulation as articulationInternal } from "./articulation";
import { mechanismAmount } from "./mechanismAmount";
import { admitDriveOrder } from "./ordered";
import { ranged } from "./ranged";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare the mechanism drive, retaining authored timing and arm findings. */
export function prepareGripDrive<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IDrive<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const duration: number = props.phases.end;
  const side: AutoMovieHumanSide = props.effector.side;
  const start: number =
    props.start === undefined ? 0 : props.phases.time(props.start);
  const held: number = props.phases.time(props.time);
  const end: number =
    props.holdEnd === undefined ? duration : props.phases.time(props.holdEnd);
  const back: number | undefined =
    props.end === undefined ? undefined : props.phases.time(props.end);
  const at: ReturnType<typeof admitDriveOrder> = admitDriveOrder("at", start, held, false, context.offset + held);
  const until: ReturnType<typeof admitDriveOrder> = admitDriveOrder("until", held, end, true, context.offset + end);
  const to: ReturnType<typeof admitDriveOrder> | undefined = back === undefined ? undefined : admitDriveOrder("to", end, back, true, context.offset + back);
  const errors: readonly IAutoMovieMotionError[] = [...(at.success ? [] : at.errors), ...(until.success ? [] : until.errors), ...(to?.success === false ? to.errors : [])];
  if (errors.length !== 0) return { success: false, value: null, errors };
  if (props.profile !== undefined)
    return prepareHumanGripFixedHingeDriveProfile(context, props, {
      profile: props.profile,
      start,
      held,
      end,
      back,
      duration,
    });
  const articulated: ReturnType<typeof articulationInternal> = articulationInternal(context, props);
  if (!articulated.success) return articulated;
  const driven: IDriven | undefined = articulated.value;
  if (
    driven === undefined &&
    (props.mechanism.type === "swing" ||
      (props.mechanism.type === "turn" && props.target.type !== "world"))
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: props.mechanism.type === "swing" ? "mechanism.hinge" : "target",
      value: props.target,
      reason: "the angular drive has no supported hinge or turn frame",
      fix: "name the moving site of the prop's articulation, or a world frame for a free turn",
    }, context.offset + held);
  const measured: ReturnType<typeof mechanismAmount> = mechanismAmount(props.mechanism, driven, context.offset + held);
  if (!measured.success) return measured;
  const amount: number = measured.value;
  const travel: ReturnType<typeof ranged> | undefined = driven === undefined ? undefined : ranged(driven, amount, context.offset + end);
  if (travel?.success === false) return travel;
  if (
    driven === undefined &&
    props.mechanism.type === "turn" &&
    Math.abs(amount) >= 180
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "mechanism.angle",
      value: amount,
      feasible: { kind: "range", minimum: -180, maximum: 180, unit: "deg", open: "both" },
      reason: "a free turn follows the shorter arc between its keyed poses",
      fix: "give the turn less than half a revolution",
    }, context.offset + held);
  const goal: IAutoMovieMotionHumanEffectorGoal = {
    effector: props.effector,
    target: props.target,
  };
  // A driven site carries the hand. A free mechanism moves or turns the
  // hand's final goal in the target's frame.
  const stages: IAutoMovieMotionHumanReach.IStage<Instant>[] =
    driven !== undefined
      ? [
          {
            type: "goal",
            goal: { ...goal, track: "live" },
            start: props.time,
            ...(props.holdEnd === undefined ? {} : { end: props.holdEnd }),
          },
        ]
      : [
          { type: "goal", goal, start: props.time },
          {
            type: "goal",
            goal: {
              ...goal,
              target: {
                type: "offset",
                of: props.target,
                transform: {
                  position:
                    props.mechanism.type === "press"
                      ? { x: 0, y: -amount, z: 0 }
                      : props.mechanism.type === "slide"
                        ? { x: amount, y: 0, z: 0 }
                        : ORIGIN.position,
                  rotation:
                    props.mechanism.type === "turn"
                      ? AutoMovieEngineQuaternion.prepareAxisAngle(UP)(amount)
                      : ORIGIN.rotation,
                },
              },
            },
            start: props.holdEnd ?? ("end" as Instant),
          },
        ];
  const released: boolean = back !== undefined && props.holdEnd !== undefined;
  const reached: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(context, {
    phases: props.phases,
    side,
    stages,
    ...(props.start === undefined ? {} : { start: props.start }),
    ...(props.end === undefined ? {} : { back: props.end }),
  });
  if (!reached.success) return reached;
  const gripTarget: IAutoMovieMotionFrameTargetSite | undefined =
    props.target.type === "site" &&
    (props.effector.surface ?? "palm") === "grip"
      ? props.target
      : undefined;
  const closure: ReturnType<typeof AutoMovieMotionHumanHand.close<Instant>> | undefined =
    gripTarget === undefined
      ? undefined
      : AutoMovieMotionHumanHand.close(context, {
          phases: props.phases,
          side,
          target: gripTarget,
          start: props.time,
          ...(released ? { end: props.holdEnd } : {}),
        });
  const warnings: readonly IAutoMovieMotionError[] = [...(reached.warnings ?? []), ...(closure?.warnings ?? [])];
  const metadata: Pick<typeof reached, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (closure?.success === false) return { ...closure, ...metadata };
  const gripping: readonly IAutoMovieMotionHumanPreparedPart[] =
    closure !== undefined && gripTarget !== undefined
      ? [
          closure.value,
          AutoMovieMotionHumanSlot.claim(context, {
            phases: props.phases,
            entity: gripTarget.entity ?? context.subject,
            site: gripTarget.site,
            role: "grip",
            side,
            start: props.time,
            end: released ? props.holdEnd! : "after",
          }),
        ]
      : [];
  const value: ReturnType<typeof joinHumanParts> = joinHumanParts([
    ...reached.value.base,
    reached.value.part,
    ...gripping,
    prepareHumanPart({
      contacts:
        driven !== undefined && gripTarget !== undefined
          ? [
              {
                part: `${side}Hand`,
                kind: "grip",
                start: held / duration,
                end: end / duration,
                support: {
                  kind: "prop",
                  subject: driven.prop,
                  point: gripTarget.site,
                  carries: false,
                },
              },
            ]
          : [],
      events: [
        { name: "drive", time: held },
        { name: "driven", time: end },
      ],
      drives:
        driven === undefined
          ? []
          : [
              {
                prop: driven.prop,
                articulation: driven.articulation,
                // The travel from where the articulation rests as the
                // action enters, on a minimum-jerk move between two stops
                // (Flash and Hogan 1985), held at its end after.
                travel: prepareHumanStopScalarCurve(
                  { type: "stop", time: held, value: driven.base },
                  { type: "stop", time: end, value: driven.base + amount },
                ),
              },
            ],
    }),
  ]);
  return { ...reached, value, ...metadata };
}
