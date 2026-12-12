import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHeldStrokeMount } from "../held-stroke/prepareHeldStrokeMount";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Publish a change of prop carrier at the given cue. */
export function custodyMount<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IMount<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { prop, onto, point, phases, time } = props;
  if (prop === onto)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "onto",
      value: onto,
      reason: "a prop cannot carry itself",
      fix: "name a separate receiving prop",
    }]);
  const cue: number = phases.time(time);
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, prop, cue);
  if (!binding.success) return binding;
  const moving: IAutoMovieMotionHumanProp = binding.value.prop;
  if (
    moving.fixed === true ||
    moving.motion !== undefined ||
    context.entry.holds.left === prop ||
    context.entry.holds.right === prop
  )
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "prop",
      value: prop,
      reason: `${prop} has its own placement or is held at entry`,
      fix: "mount a loose or mounted prop, or use a placement command to release a held prop",
    }]);
  const mount: ReturnType<typeof prepareHeldStrokeMount> = prepareHeldStrokeMount(
    context,
    { prop, point },
    onto,
    phases.end === 0 ? 0 : cue / phases.end,
    cue,
  );
  return mount.success
    ? { ...mount, value: prepareHumanPart({ mounts: [mount.value] }) }
    : mount;
}
