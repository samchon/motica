import type { AutoMovieEngineMotionProfile } from "../../../motion/AutoMovieEngineMotionProfile";
import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";

/** Refuse a transfer whose travel leaves the joint's range, naming the first side crossed. */
export function refuseMotionTransferBounds(joint: AutoMovieEngineMotionProfile.ITransferJoint, index: number,
  minimum: number, maximum: number): IKernelRefusal<"bounds"> | undefined {
  const below = minimum < (joint.minimum ?? -Infinity);
  if (!below && maximum <= (joint.maximum ?? Infinity)) return undefined;
  return {
    success: false,
    type: "bounds",
    axis: `joints[${index}]`,
    value: below ? minimum : maximum,
    feasible: {
      type: "range",
      minimum: joint.minimum ?? null,
      maximum: joint.maximum ?? null,
      unit: "unit",
    },
    fix: "Widen the joint range.",
  };
}
