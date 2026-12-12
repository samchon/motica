import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointAxes,
  IAutoMovieJointPose,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRestFrame,
  IAutoMovieSkeleton,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieSkeletonTopology,
} from "@automovie/interface";

import { preparePoseOverlay } from "../../pose-overlay/preparePoseOverlay";
import { BONE_INDEX } from "../../skeleton-bones/BONE_INDEX";
import type { IPoseFrames } from "./IPoseFrames";
import type { IPreparedPoseDemand } from "./IPreparedPoseDemand";
import type { IPreparedPoseReading } from "./IPreparedPoseReading";
import type { IPreparedRigReaders } from "./IPreparedRigReaders";
import type { IPreparedSkeletonRig } from "./IPreparedSkeletonRig";
import { indexSkeletonTopology } from "./indexSkeletonTopology";
import { prepareAdmitPreparedJoints } from "./prepareAdmitPreparedJoints";
import { prepareComposePreparedPose } from "./prepareComposePreparedPose";
import { prepareNeutralChildDirection } from "./prepareNeutralChildDirection";
import { preparePoseBones } from "./preparePoseBones";
import { preparePoseDemand } from "./preparePoseDemand";
import { preparePoseTuples } from "./preparePoseTuples";
import { prepareReadPreparedPose } from "./prepareReadPreparedPose";
import { prepareResolvePoseBoneDemand } from "./prepareResolvePoseBoneDemand";
import { prepareSkeletonRig } from "./prepareSkeletonRig";

/** Bind one captured rig to its reusable admission and frame readers. */
export function prepareSkeletonPoseResolution(
  skeleton: IAutoMovieSkeleton,
  jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
  restFrames?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>,
  topology: IAutoMovieSkeletonTopology = indexSkeletonTopology(skeleton),
): IAutoMovieSkeletonPoseResolution.IRig {
  const rig: IPreparedSkeletonRig = prepareSkeletonRig(
    skeleton,
    jointAxes,
    restFrames,
    topology,
  );
  const complete: IPreparedPoseDemand = preparePoseDemand(rig);
  const admitJoints: (
    joints: readonly IAutoMovieJointPose[],
    into?: Float64Array,
  ) => Float64Array = prepareAdmitPreparedJoints(rig);
  const wholeDemand: Pick<
    IAutoMovieSkeletonPoseResolution.IBoneDemand,
    "resolve" | "map"
  > = prepareResolvePoseBoneDemand(rig, complete);
  const composeWhole: (
    articulations: Float64Array,
    root: IAutoMoviePose["root"],
  ) => IPoseFrames = prepareComposePreparedPose(rig);
  const readPose: (
    frames: IPoseFrames,
  ) => IPreparedPoseReading = prepareReadPreparedPose(rig);
  let articulationsWorkspace: Float64Array | undefined = new Float64Array(
    4 * rig.tables.count,
  );
  const resolve: (pose: IAutoMoviePose) => IAutoMovieResolvedBone[] =
    wholeDemand.resolve;
  const resolveMap: (pose: IAutoMoviePose) => IAutoMovieResolvedBones =
    wholeDemand.map;
  function prepareBones(
    requested: readonly AutoMovieHumanoidBone[],
  ): IAutoMovieSkeletonPoseResolution.IBoneDemand {
    return preparePoseBones(rig, requested);
  }
  const readers: IPreparedRigReaders = {
    get owner(): IPreparedRigReaders {
      return readers;
    },
    jointAxes: rig.axes,
    // The joint names its bone, whose admission the rig prepared.
    joint: (joint: IAutoMovieJointPose): IAutoMovieQuaternion =>
      rig.joints[BONE_INDEX[joint.bone]]!.admit(
        joint.flexion,
        joint.abduction,
        joint.twist,
      ),
    prepareTuples: (
      requested?: readonly AutoMovieHumanoidBone[],
    ): ReturnType<IAutoMovieSkeletonPoseResolution.IRig["prepareTuples"]> =>
      preparePoseTuples(rig, requested),
    preparePose: (
      source: IAutoMoviePose,
      requested?: readonly AutoMovieHumanoidBone[],
    ): IAutoMovieSkeletonPoseResolution.IOverlayReader =>
      preparePoseOverlay(rig, source, requested),
    prepareBones,
    read: (
      pose: IAutoMoviePose,
    ): IAutoMovieSkeletonPoseResolution.IReading => {
      const into: Float64Array | undefined = articulationsWorkspace;
      articulationsWorkspace = undefined;
      try {
        return readPose(
          composeWhole(admitJoints(pose.joints, into), pose.root),
        );
      } finally {
        articulationsWorkspace = into;
      }
    },
    resolve,
    resolveMap,
    admits: resolveMap,
    admit: (pose: IAutoMoviePose): void => {
      const into: Float64Array | undefined = articulationsWorkspace;
      articulationsWorkspace = undefined;
      try {
        admitJoints(pose.joints, into);
      } finally {
        articulationsWorkspace = into;
      }
    },
    rests: resolve,
    demand: prepareBones,
    childDirection: (joint, child) => prepareNeutralChildDirection(rig, joint, child),
  };
  return readers;
}
