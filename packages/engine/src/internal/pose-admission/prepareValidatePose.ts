import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointPose,
  IAutoMovieValidatePose,
  IAutoMovieViolationAppendRotationSink,
} from "@automovie/interface";

import { prepareValidateJointRom } from "../joint-rom/prepareValidateJointRom";
import { readJointRomConstraint } from "../joint-rom/readJointRomConstraint";
import { validateTransformScalars } from "../model-validation/validateTransformScalars";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import type { IPreparedPoseInput } from "./IPreparedPoseInput";
import type { IValidatePreparedPose } from "./IValidatePreparedPose";
import { prepareValidateHelperPoses } from "./prepareValidateHelperPoses";

/** Prepare a rig's per-bone rotation validators for repeated pose reads. */
export function prepareValidatePose(
  skeleton: IAutoMovieValidatePose.IInput["skeleton"],
): IValidatePreparedPose {
  type Validate = ReturnType<typeof prepareValidateJointRom>;
  const byBone = new Map<AutoMovieHumanoidBone, Validate | null>();
  for (const bone of skeleton.bones) {
    try {
      const constraint = readJointRomConstraint(bone.bone, bone.constraint);
      byBone.set(
        bone.bone,
        constraint === null
          ? null
          : prepareValidateJointRom(bone.bone, constraint),
      );
    } catch (error) {
      byBone.set(bone.bone, () => {
        throw error;
      });
    }
  }
  const validateHelpers = prepareValidateHelperPoses(skeleton);
  function read<Sink extends IAutoMovieViolationAppendRotationSink>(
    props: IPreparedPoseInput & { collector: Sink },
  ): Sink;
  function read(
    props: IPreparedPoseInput & { collector?: AutoMovieEngineViolationCollector },
  ): AutoMovieEngineViolationCollector;
  function read(
    props: IPreparedPoseInput & { collector?: IAutoMovieViolationAppendRotationSink },
  ): IAutoMovieViolationAppendRotationSink;
  function read(
    props: IPreparedPoseInput & { collector?: IAutoMovieViolationAppendRotationSink },
  ): IAutoMovieViolationAppendRotationSink {
    const path: string = props.path ?? "$input";
    const collector: IAutoMovieViolationAppendRotationSink =
      props.collector ?? new AutoMovieEngineViolationCollector();
    const seen = new Set<AutoMovieHumanoidBone>();

    if (props.pose.skeleton !== skeleton.id)
      collector.push(
        "type",
        `${path}.skeleton`,
        `pose skeleton "${props.pose.skeleton}" does not match target skeleton "${skeleton.id}"`,
        props.pose.skeleton,
      );
    if (props.pose.root !== null)
      validateTransformScalars({
        transform: props.pose.root,
        path: `${path}.root`,
        label: "root transform",
        collector,
      });

    props.pose.joints.forEach((joint: IAutoMovieJointPose, i: number): void => {
      const jointPath: string = `${path}.joints[${i}]`;
      const validate = byBone.get(joint.bone);
      if (validate === undefined) {
        collector.push(
          "type",
          `${jointPath}.bone`,
          `bone "${joint.bone}" is not present in the target skeleton`,
          joint.bone,
        );
        return;
      }
      if (seen.has(joint.bone))
        collector.push(
          "type",
          `${jointPath}.bone`,
          `bone "${joint.bone}" is articulated more than once in this pose`,
          joint.bone,
        );
      seen.add(joint.bone);
      validate?.(joint, jointPath, collector);
    });
    if (props.pose.helpers !== undefined)
      validateHelpers(props.pose.helpers, `${path}.helpers`, collector);

    return collector;
  }
  return read;
}
