import {
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionFlight,
  AutoMovieEngineMotionWing,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
} from "@automovie/interface";

import type { AutoMovieMotionBird } from "../../../entity/AutoMovieMotionBird";
import { bindEntityRootMotion } from "../../nonhuman-transport/bindEntityRootMotion";
import type { WingTravels } from "../prepareBirdWingJoints-operations/WingTravels";
import { prepareBirdWingJoints } from "../prepareBirdWingJoints";

/**
 * Bind the wings to a prepared course.
 *
 * Link binding and separate wing animation follow three.js
 * `55ac1a2b1c21705e768cac2d0542f48d7e69bd32`,
 * `src/animation/PropertyBinding.js:277` and
 * `examples/webgl_gpgpu_birds_gltf.html:235`.
 */
export function bindWings<Link extends string>(
  props: AutoMovieMotionBird.IBindWings<Link>,
  course: AutoMovieEngineMotionFlight.IPlan,
): AutoMovieMotionBird.IBindingResult<Link> {
  const { entity, wings }: AutoMovieMotionBird.IBindWings<Link> = props;
  const wing: ReturnType<typeof AutoMovieEngineMotionWing.prepare> =
    AutoMovieEngineMotionWing.prepare(wings);
  const joints: ReturnType<typeof prepareBirdWingJoints<Link>> =
    prepareBirdWingJoints(entity, wings, wing.success);
  const warnings: AutoMovieMotionBird.IBindingError[] = [
    ...(wing.warnings?.map((error) => ({
      ...error,
      path: "$input.wings" + error.path.slice("$input".length),
    })) ?? []),
    ...(joints.warnings ?? []),
  ];
  const advice: Pick<AutoMovieMotionBird.IBindingResult<Link>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (!wing.success || !joints.success) {
    const rigRefused: boolean = !joints.success &&
      joints.errors.some((error) => error.axis === "entity.rig");
    return {
      success: false,
      value: rigRefused ? null : bindEntityRootMotion(entity, course).value,
      errors: [
        ...(wing.success ? [] : wing.errors.map((error) => ({
          ...error,
          path: "$input.wings" + error.path.slice("$input".length),
        }))),
        ...(joints.success ? [] : joints.errors),
      ],
      ...advice,
    };
  }
  const { start, end }: AutoMovieEngineMotionFlight.IPlan = course;
  if (end === start)
    return { ...bindEntityRootMotion(entity, course), ...advice };
  const stroke: AutoMovieEngineMotionWing.IPrepared = wing.value;
  const write: WingTravels<Link> = joints.value;
  const cycle: ReturnType<typeof AutoMovieEngineMotionCycle.prepareFromTime> | undefined =
    wings.mode === "flap"
      ? AutoMovieEngineMotionCycle.prepareFromTime({
          name: "wingbeat",
          start,
          end,
          frequency: stroke.frequency,
        })
      : undefined;
  for (const warning of cycle?.warnings ?? []) warnings.push(locateClockFinding(warning));
  const advisory: Pick<AutoMovieMotionBird.IBindingResult<Link>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (cycle?.success === false)
    return {
      success: false,
      value: bindEntityRootMotion(entity, course).value,
      errors: cycle.errors.map(locateClockFinding),
      ...advisory,
    };
  const travels: (t: number) => IAutoMovieMotionPose<Link>["travels"] =
    stroke.frequency === 0
      ? (): IAutoMovieMotionPose<Link>["travels"] => ({})
      : (t: number): IAutoMovieMotionPose<Link>["travels"] =>
          write(
            stroke.at(Math.max(start, Math.min(t, end)) - start),
          );
  const plan: IAutoMovieMotionEntityPlan<Link> = bindEntityRootMotion(entity, course, travels).value;
  return {
    success: true,
    value: cycle === undefined ? plan : { ...plan, cycles: [cycle.value] },
    ...advisory,
  };

  function locateClockFinding(
    finding: IAutoMovieEngineKernelError<"frequency" | "end">,
  ): AutoMovieMotionBird.IBindingError {
    return {
      ...finding,
      path: finding.cause === "frequency" ? "$input.wings.frequency" : "$input.course.end",
    };
  }
}
