import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Looses a prop that rests on a launcher the hand holds back (an arrow on a
 * drawn string, a dart in a blowpipe): at the instant the hand opens, the
 * prop leaves along its own line from one of its points to another, at the
 * launcher's speed plus the releasing hand's velocity.
 */
export function custodyLoose<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.ILoose<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  if (props.speed < 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "speed",
      value: props.speed,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "m/s" },
      reason: "a loosed prop leaves at a speed that is not negative",
      fix: "give the launcher's launch speed in metres per second",
    });
  const release: number = props.phases.time(props.time);
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop, release);
  if (!binding.success) return binding;
  const reader: IAutoMovieMotionHumanPropReader = binding.value;
  function local(axis: "from" | "to", name: string): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    const point: IAutoMovieMotionHumanProp["points"][string] | undefined =
      reader.prop.points[name];
    if (point === undefined)
      return refuseHumanMotion({
        kind: "affordance",
        axis,
        value: `${props.prop}.${name}`,
        feasible: {
          kind: "alternatives",
          values: Object.keys(reader.prop.points),
        },
        reason: `${props.prop} has no point named ${name}`,
        fix: "name points the loosed prop declares",
      });
    return { success: true, value: point.point };
  }
  const to: ReturnType<typeof local> = local("to", props.to);
  if (!to.success) return to;
  const from: ReturnType<typeof local> = local("from", props.from);
  if (!from.success) return from;
  const along: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(
      to.value,
      from.value,
    ),
  );
  const frame: IAutoMovieRigidTransform = reader.frame(
    context.offset + release,
  );
  // The releasing hand's velocity on the body the parts beneath carry.
  const hand: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>> = AutoMovieMotionHumanFrame.prepareSample(
    context,
    {
      target: {
        type: "link",
        link: props.side === "left" ? "leftHand" : "rightHand",
      },
    },
  )(release);
  if (!hand.success) return hand;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    launches: [
      {
        prop: props.prop,
        time: release,
        point: frame.position,
        rotation: frame.rotation,
        velocity: AutoMovieEngineVector3.add(
          hand.value.velocity,
          AutoMovieEngineVector3.scale(
            AutoMovieEngineQuaternion.rotateVector(frame.rotation, along),
            props.speed,
          ),
        ),
      },
    ],
  });
  return { ...hand, value };
}
