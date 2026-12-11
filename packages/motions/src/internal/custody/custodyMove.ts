import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { humanHeldHold } from "../held-prop/humanHeldHold";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { humanCustodyGrip } from "../prop-custody/humanCustodyGrip";
import { uprightPose } from "./uprightPose";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Moves a held prop along authored poses with one hand or two: a long tool
 * swung through its stroke, an infant laid in a cradle hold, a loop lifted
 * over a head.
 */
export function custodyMove<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IMove<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const grip: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    context,
    props.lead,
    props.prop,
  );
  if (!grip.success) return grip;
  const held: NonNullable<typeof grip.value> = grip.value;
  const first: IAutoMovieMotionHumanCustody.IKey<Instant> | undefined =
    props.path[0];
  if (first === undefined)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "path",
      value: 0,
      reason: "a move names no pose of the prop",
      fix: "give the prop's pose at one instant at least",
    }]);
  const last: IAutoMovieMotionHumanCustody.IKey<Instant> = props.path.at(-1)!;
  const upright: Instant = props.upright ?? last.time;
  const uprightTime: number = props.phases.time(upright);
  const frameAt: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> | undefined =
    props.orientation === "upright"
      ? AutoMovieMotionHumanFrame.prepareAt(context, { target: props.frame })
      : undefined;
  const stages: IAutoMovieMotionHumanReach.IStage<Instant>[] = [];
  const warnings: IAutoMovieMotionError[] = [...(grip.warnings ?? [])];
  const errors: IAutoMovieMotionError[] = [];
  for (const key of props.path) {
    const frame: ReturnType<NonNullable<typeof frameAt>> | undefined = frameAt?.(props.phases.time(key.time));
    warnings.push(...(frame?.warnings ?? []));
    if (frame?.success === false) {
      errors.push(...frame.errors);
      continue;
    }
    stages.push({
      type: "goal",
      goal: {
        effector: { type: "held", prop: props.prop },
        target: {
          type: "offset",
          of: props.frame,
          transform: frame === undefined
            ? key.pose
            : uprightPose(key.pose, frame.value.rotation),
        },
        align: "frame",
        track: "live",
      },
      start: key.time,
    });
  }
  if (errors.length > 0) return { success: false, value: null, errors, warnings };
  if (uprightTime < props.phases.time(last.time))
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "parameter",
      axis: "upright",
      value: upright,
      reason: "the upright instant precedes the last prop key",
      fix: "return the body at or after the last key",
    }], uprightTime), { warnings });
  const reached: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(
    context,
    {
      phases: { ...props.phases, end: uprightTime },
      side: props.lead,
      stages,
      upright,
      ...(props.recourse === undefined ? {} : { recourse: props.recourse }),
    },
  );
  if (!reached.success) return withContactWarnings(reached, { warnings });
  const reach: IAutoMovieMotionHumanPreparedPart =
    joinHumanParts([...reached.value.base, reached.value.part]);
  const lead: IAutoMovieMotionHumanPreparedPart = {
    ...reach,
    tracks: reach.tracks.map((track) =>
      track.type === "limb" && track.limb === `${props.lead}Arm`
        ? { ...track, end: props.phases.end }
        : track,
    ),
  };
  const support: ReturnType<typeof AutoMovieMotionHumanGrip.on> | undefined = props.support === undefined
    ? undefined
    : AutoMovieMotionHumanGrip.on(
            AutoMovieMotionHumanAuthoring.over(context, [lead]),
            {
              phases: props.phases,
              target: {
                type: "site",
                entity: props.prop,
                site: props.support.site,
              },
              side: props.support.side,
              freedom: props.support.freedom,
              time: props.support.start ?? first.time,
              ...(props.support.end === undefined
                ? {}
                : { release: props.support.end }),
            },
    );
  const custody: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
      contacts: [humanCustodyGrip(props.lead, props.prop, 0, 1)],
      holds: [humanHeldHold(context, held)],
  });
  warnings.push(
    ...(reached.warnings ?? []),
    ...(support?.warnings ?? []),
  );
  const findings: { warnings?: typeof warnings } = warnings.length === 0 ? {} : { warnings };
  return support?.success === false
    ? { ...support, ...findings }
    : {
        success: true,
        value: joinHumanParts(support === undefined ? [lead, custody] : [lead, support.value, custody]),
        ...findings,
      };
}
