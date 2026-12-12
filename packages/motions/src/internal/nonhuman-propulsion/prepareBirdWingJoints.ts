import {
  AutoMovieEngineEntity,
  AutoMovieEngineTransform,
  type AutoMovieEngineMotionWing,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieJoint,
  IAutoMovieJointLimitRange,
  IAutoMovieMotionPose,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieMotionBird } from "../../entity/AutoMovieMotionBird";
import type { IWingDrive } from "./prepareBirdWingJoints-operations/IWingDrive";
import type { WingTravels } from "./prepareBirdWingJoints-operations/WingTravels";
import { refuse } from "./prepareBirdWingJoints-operations/refuse";

/**
 * Prepares independent revolute hinges for the bird's wing channels.
 *
 * Each shoulder must admit the elevation extrema, or zero travel for `glide`
 * and `soar`. A `flapBound` fold hinge must descend from its shoulder and
 * admit the full range from zero to its signed tucked travel. The rig
 * supplies the mirrored axis directions.
 *
 * Pass the wing law's admission to limit elevation checks to realized strokes.
 * Whole-entity admission and hinge checks run once. The returned reader maps
 * each sampled channel to joint travel.
 */
export function prepareBirdWingJoints<Link extends string>(
  entity: IAutoMovieEntity<Link>,
  wings: AutoMovieMotionBird.IWings<Link>,
  admitStroke: boolean = true,
): IAutoMovieResult<WingTravels<Link>, AutoMovieMotionBird.IJointError, null> {
  try {
    const { translation: position, rotation } =
      AutoMovieEngineTransform.identity();
    AutoMovieEngineEntity.prepare(entity).pose({
      root: { position, rotation },
      links: {},
      travels: {},
    });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return {
      success: false,
      value: null,
      errors: [refuse("entity.rig", entity.rig.id, error.message)],
    };
  }

  const extent: number =
    !admitStroke || wings.mode === "glide" || wings.mode === "soar"
      ? 0
      : wings.amplitude / 2;
  const drives: IWingDrive<Link>[] = [];
  const errors: AutoMovieMotionBird.IJointError[] = [];
  for (const side of ["left", "right"] as const) {
    const shoulder: Link = wings.shoulders[side];
    drives.push({
      axis: `wings.shoulders.${side}`,
      link: shoulder,
      channel: "elevation",
      scale: 1,
      minimum: -extent,
      maximum: extent,
    });
    if (wings.mode !== "flapBound") continue;
    const axis: string = `wings.folds.${side}`;
    const fold: AutoMovieMotionBird.IFoldHinge<Link> | undefined =
      wings.folds?.[side];
    if (fold === undefined) {
      errors.push(refuse(axis, fold, "Name the wing's fold hinge and tucked travel."));
      continue;
    }
    if (fold.folded === 0 || Math.abs(fold.folded) > 180) {
      errors.push(refuse(
        `${axis}.folded`,
        fold.folded,
        "Give nonzero signed tucked travel within 180 degrees.",
      ));
      continue;
    }
    drives.push({
      axis,
      link: fold.link,
      channel: "fold",
      scale: fold.folded,
      minimum: Math.min(0, fold.folded),
      maximum: Math.max(0, fold.folded),
      shoulder,
    });
  }

  function bone(link: Link): IAutoMovieArticulatedRig.IBone<Link> | undefined {
    return entity.rig.bones.find((candidate) => candidate.bone === link);
  }

  for (const [index, drive] of drives.entries()) {
    const link: IAutoMovieArticulatedRig.IBone<Link> | undefined = bone(
      drive.link,
    );
    const joint: IAutoMovieJoint | undefined = link?.joint;
    if (
      link === undefined ||
      link.parent === null ||
      joint?.type !== "revolute"
    ) {
      errors.push(refuse(drive.axis, drive.link, "Name a wing's revolute hinge."));
      continue;
    }
    if (drives.findIndex(({ link }) => link === drive.link) !== index) {
      errors.push(refuse(
        drive.axis,
        drive.link,
        "Use a different hinge for each binding.",
      ));
      continue;
    }
    if (
      joint.coupling !== undefined ||
      joint.interlock !== undefined ||
      entity.rig.bones.some(
        ({ joint }): boolean =>
          joint.type !== "fixed" &&
          joint.type !== "spherical" &&
          (joint.coupling?.leader === drive.link ||
            joint.interlock?.by === drive.link),
      )
    ) {
      errors.push(refuse(
        drive.axis,
        drive.link,
        "Use a hinge independent of rig couplings and interlocks.",
      ));
      continue;
    }
    if (drive.shoulder !== undefined) {
      let parent: Link | null = link.parent;
      while (parent !== null && parent !== drive.shoulder)
        parent = bone(parent)!.parent;
      if (parent === null) {
        errors.push(refuse(
          drive.axis,
          drive.link,
          "Use a fold hinge below its shoulder.",
        ));
        continue;
      }
    }
    const { min, max }: IAutoMovieJointLimitRange = joint.limit;
    if ((admitStroke || drive.channel === "fold") &&
        (drive.minimum < min || drive.maximum > max))
      errors.push(refuse(
        drive.axis,
        drive.minimum < min ? drive.minimum : drive.maximum,
        "Fit the wing travel inside the hinge range.",
        { kind: "range", minimum: min, maximum: max, unit: "deg" },
      ));
  }

  if (errors.length > 0) return { success: false, value: null, errors };
  return {
    success: true,
    value: (
      state: AutoMovieEngineMotionWing.IState,
    ): IAutoMovieMotionPose<Link>["travels"] => {
      const travels: Partial<Record<Link, number>> = {};
      for (const { link, channel, scale } of drives)
        travels[link] = state[channel] * scale;
      return travels;
    },
  };
}
