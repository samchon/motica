import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareReadPreparedRotation } from "../prepared-track-sampling/prepareReadPreparedRotation";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { readHumanPostureRootFrame } from "../reference-frames/readHumanPostureRootFrame";
import type { IPrepareHumanWarpRootRootReader as IRootReader } from "./IPrepareHumanWarpRootRootReader";
import type { IPrepareHumanWarpRootRootTrack as IRootTrack } from "./IPrepareHumanWarpRootRootTrack";

/**
 * The root's world frame: the last track the parts beneath place the body by at
 * the second, a root's, read in its input's frame, or a posture's; the body as
 * it is entered where no part places it then. The action's `end` is read by the
 * track that lasts until it.
 */
export function prepareHumanWarpRootRootAt(
  context: IAutoMovieMotionHumanActionContext,
  end: number,
  beneath: (t: number) => IAutoMovieMotionHumanPosture,
): IRootReader {
  const parts: readonly IAutoMovieMotionHumanPreparedPart[] =
    context.beneath ?? [];
  const inputs: readonly IAutoMovieMotionHumanPreparedInput[] = parts.flatMap(
    (
      part: IAutoMovieMotionHumanPreparedPart,
    ): readonly IAutoMovieMotionHumanPreparedInput[] => part.inputs,
  );
  const entered: IAutoMovieRigidTransform = {
    position: context.entry.posture.root,
    rotation: humanPostureHeading(context.entry.posture),
  };
  const tracks: readonly IRootTrack[] = parts
    .flatMap(
      (
        part: IAutoMovieMotionHumanPreparedPart,
      ): readonly IAutoMovieMotionHumanPreparedTrack[] => part.tracks,
    )
    .flatMap((track: IAutoMovieMotionHumanPreparedTrack): IRootTrack[] => {
      if (track.type === "posture")
        return track.channels.includes("root")
          ? [
              {
                track,
                read: (t: number): IAutoMovieRigidTransform =>
                  readHumanPostureRootFrame(beneath(t)),
              },
            ]
          : [];
      if (track.type !== "root") return [];
      const input: IAutoMovieMotionHumanPreparedInput | undefined =
        track.input === undefined
          ? undefined
          : inputs.find(
              (input: IAutoMovieMotionHumanPreparedInput): boolean =>
                input.name === track.input,
            );
      const root: IAutoMovieMotionHumanPreparedRoot = track;
      const position: (t: number) => IAutoMovieVector3 =
        prepareReadPreparedVector(root.position);
      const rotation: (t: number) => IAutoMovieQuaternion =
        prepareReadPreparedRotation(root.rotation);
      function local(t: number): IAutoMovieRigidTransform {
        return { position: position(t), rotation: rotation(t) };
      }
      if (input === undefined) return [{ track, read: local }];
      const frame: (t: number) => IAutoMovieRigidTransform = prepareHumanFrame(
        context,
        input.target,
      )().pose;
      const delay: number = input.delay ?? 0;
      return [
        {
          track,
          read: (t: number): IAutoMovieRigidTransform =>
            AutoMovieEngineRigidTransform.prepareCompose(frame(t - delay))(
              local(t),
            ),
        },
      ];
    });
  // The track that places the body at the action's last instant.
  const closing: IRootTrack | undefined = tracks.reduce(
    (held: IRootTrack | undefined, next: IRootTrack): IRootTrack | undefined =>
      next.track.end >= end ? next : held,
    undefined,
  );
  function last(t: number): IRootTrack | undefined {
    return t >= end
      ? closing
      : tracks.reduce(
          (
            held: IRootTrack | undefined,
            next: IRootTrack,
          ): IRootTrack | undefined =>
            next.track.start <= t && t < next.track.end ? next : held,
          undefined,
        );
  }
  return {
    at: (t: number): IAutoMovieRigidTransform => last(t)?.read(t) ?? entered,
    times: (t: number): readonly number[] => {
      const track: IRootTrack["track"] | undefined = last(t)?.track;
      return track?.type === "root" ? track.position.times : [];
    },
  };
}
