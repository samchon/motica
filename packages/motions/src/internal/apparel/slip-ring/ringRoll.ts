import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionContactFreedomSlab,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanSlipRing,
} from "@automovie/interface";

import { AutoMovieMotionHumanCustody } from "../../../authoring/AutoMovieMotionHumanCustody";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The hole's axis in the hand's frame, for the placement owner to free its
 * roll without tilting it off the finger. The placement refuses a missing
 * hold itself.
 */
export function ringRoll(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSlipRing>,
  side: AutoMovieHumanSide,
): IAutoMovieResult<IAutoMovieMotionContactFreedomSlab | undefined, IAutoMovieMotionError, null> {
  const custody: ReturnType<typeof AutoMovieMotionHumanCustody.held> =
    AutoMovieMotionHumanCustody.held(context, {
      prop: context.params.prop,
      time: 0,
    });
  if (!custody.success) return custody;
  const held: IAutoMovieMotionHumanCustody.ICustody | null = custody.value;
  if (held?.side !== side) return { ...custody, value: undefined };
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, context.params.prop);
  if (!binding.success) return withContactWarnings(binding, custody);
  const wear: IAutoMovieAffordance | undefined = binding.value.prop
    .affordances?.find((site: IAutoMovieAffordance): boolean => site.id === "wear" && site.kind === "socket");
  if (wear === undefined)
    return withContactWarnings(refuseHumanMotion({
      kind: "affordance",
      axis: "opening",
      value: "wear",
      reason: "the wearable does not declare a compatible contact",
      fix: "use a staged ring with a wear socket",
    }, context.offset), custody);
  return { ...custody, value: {
    type: "slab",
    normal: AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.multiply(
        held.offset.rotation,
        wear.frame.rotation,
      ),
      { x: 0, y: 1, z: 0 },
    ),
  } };
}
