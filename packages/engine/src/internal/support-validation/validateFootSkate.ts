import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieFootContactWindow,
  IAutoMovieSkeletonTopology,
  IAutoMovieValidateFootSkate,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { indexSkeletonTopology } from "../kinematics/forward-kinematics/indexSkeletonTopology";
import { DEFAULT_FRAME_RATE } from "../production-clock/DEFAULT_FRAME_RATE";
import { roundToThousandths } from "../scalar-arithmetic/scalarArithmetic/roundToThousandths";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { admitMotionSampleRate } from "../validation-shared/admitMotionSampleRate";
import { prepareValidationPose } from "../validation-shared/prepareValidationPose";
import { DEFAULT_MAX_HORIZONTAL_SPEED } from "./DEFAULT_MAX_HORIZONTAL_SPEED";
import type { ITimedPosition } from "./ITimedPosition";
import { horizontalSpeed } from "./horizontalSpeed";
import { sampleWindow } from "./sampleWindow";

/**
 * Sample admitted contact windows, resolve FK and warn when adjacent foot XZ
 * displacement divided by elapsed seconds exceeds the declared speed. Rates
 * must be positive and contact speed limits nonnegative.
 */
export function validateFootSkate(
  props: IAutoMovieValidateFootSkate.IProps,
): IAutoMovieConstraintValidation {
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const suppressed: boolean = props.physicsIntent !== undefined;
  const sampleRate: number = props.sampleRate ?? DEFAULT_FRAME_RATE;
  const path: string = props.path ?? "$input";
  const skeletonBones: Set<AutoMovieHumanoidBone> = new Set(
    props.skeleton.bones.map(
      (bone: IAutoMovieBone): AutoMovieHumanoidBone => bone.bone,
    ),
  );
  const topology: IAutoMovieSkeletonTopology = indexSkeletonTopology(
    props.skeleton,
  );
  const reachable = new Map(
    topology.reachableBones.map((bone, place) => [bone, place] as const),
  );
  const readPose = prepareValidationPose(props, topology);

  const sampleRateValid: boolean = admitMotionSampleRate(
    collector,
    path,
    sampleRate,
  );

  props.contacts.forEach(
    (contact: IAutoMovieFootContactWindow, contactIndex: number): void => {
      const cp: string = `${path}.contacts[${contactIndex}]`;
      const maxHorizontalSpeed: number =
        contact.maxHorizontalSpeed ?? DEFAULT_MAX_HORIZONTAL_SPEED;
      const speedInvalid: boolean = maxHorizontalSpeed < 0;
      const temporalInvalid: boolean = contact.end <= contact.start;
      const declared = skeletonBones.has(contact.bone);
      const place = reachable.get(contact.bone);

      if (!declared)
        collector.push(
          "type",
          `${cp}.bone`,
          `contact bone "${contact.bone}" must exist in the target skeleton`,
          contact.bone,
        );
      // A declared-but-detached bone (its parent chain never reaches a root) is
      // never returned by FK, so reading its resolved position would crash rather
      // than report the malformed rig. Gate on FK-reachability, not just
      // declaration, and skip sampling when it is unreachable.
      const boneUnreachable = declared && place === undefined;
      if (boneUnreachable)
        collector.push(
          "type",
          `${cp}.bone`,
          `contact bone "${contact.bone}" is declared but not reachable from a root bone via forward kinematics`,
          contact.bone,
        );
      if (temporalInvalid)
        collector.push(
          "temporal",
          cp,
          `contact window must have end > start, but was [${contact.start}, ${contact.end}]`,
          { start: contact.start, end: contact.end },
        );
      if (speedInvalid)
        collector.push(
          "range",
          `${cp}.maxHorizontalSpeed`,
          `maxHorizontalSpeed must be >= 0, but was ${maxHorizontalSpeed}`,
          maxHorizontalSpeed,
        );
      if (
        !declared ||
        place === undefined ||
        temporalInvalid ||
        speedInvalid ||
        !sampleRateValid
      )
        return;

      const samples: ITimedPosition[] = sampleWindow(
        contact,
        sampleRate,
        place,
        readPose,
      );
      for (let index: number = 1; index < samples.length; index++) {
        const previous: ITimedPosition = samples[index - 1]!;
        const current: ITimedPosition = samples[index]!;
        const speed: number = horizontalSpeed(previous, current);
        if (speed > maxHorizontalSpeed && !suppressed)
          collector.warn(
            "physics",
            `${cp}.samples[${index}].${contact.bone}.horizontalSpeed`,
            `${contact.bone} planted horizontal speed must stay <= ${maxHorizontalSpeed}m/s between t=${roundToThousandths(previous.time)}s and t=${roundToThousandths(current.time)}s (a planted foot usually should not skate; mark physicsIntent if the slide is deliberate)`,
            speed,
            speed - maxHorizontalSpeed,
          );
      }
    },
  );

  return collector.toValidation();
}
