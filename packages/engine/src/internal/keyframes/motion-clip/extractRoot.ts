import type {
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineRigidTransform } from "../../../math/AutoMovieEngineRigidTransform";
import { AutoMovieEngineVector3 } from "../../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionClip } from "../../../motion/AutoMovieEngineMotionClip";
import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";
import { AutoMovieEngineSequence } from "../../../resolve/AutoMovieEngineSequence";
import type { ITransformKeys } from "./ITransformKeys";
import { appendEntityFrame } from "./appendEntityFrame";
import { ascending } from "./ascending";
import { entityTracks } from "./entityTracks";
import { prepareRelativeTransform } from "./prepareRelativeTransform";

/**
 * Splits an imported clip into its travel and the motion in place.
 *
 * At each baked translation or rotation key the two compose to the source. Use it to loop a walk or to drive its travel
 * by a trajectory.
 *
 * Skill and seed change nothing here.
 *
 * Follows ozz-animation 744eb9d, `src/animation/offline/motion_extractor.cc`,
 * MIT.
 *
 * @param props The clip, the node and what is moved.
 * @returns Both clips, or a refusal: `node` (axis `node`) absent from the
 *   clip: name one it moves; `track` (axis `node`) with no translation or
 *   rotation key: bake one.
 */
export function extractRoot(
  props: AutoMovieEngineMotionClip.IExtractRoot,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionClip.IExtractedRoot, never>
  | IKernelRefusal<AutoMovieEngineMotionClip.ExtractRootRefusal> {
  const { clip, node } = props;
  const named = clip.tracks.filter(
    ({ channel }) => channel.kind === "node" && channel.node === node,
  );
  const moving = named.filter(
    ({ channel }) =>
      channel.kind === "node" &&
      (channel.path === "translation" || channel.path === "rotation"),
  );
  if (!moving.length)
    return {
      success: false,
      type: named.length ? "track" : "node",
      axis: "node",
      value: 0,
      feasible: null,
      fix: "Choose a node with translation or rotation keys.",
    };
  const times = ascending(moving.flatMap((track) => track.times));
  const sampler = AutoMovieEngineSequence.prepareSampleClip({
    ...clip,
    loop: "none",
    tracks: moving,
  });
  const translation = moving.findIndex(
    ({ channel }) =>
      channel.kind === "node" && channel.path === "translation",
  );
  const rotation = moving.findIndex(
    ({ channel }) => channel.kind === "node" && channel.path === "rotation",
  );
  const frames = times.map((time): IAutoMovieRigidTransform => {
    const sampled = sampler.sample(time);
    const p = sampled[translation]?.value;
    const q = sampled[rotation]?.value;
    return {
      position: p ? { x: p[0]!, y: p[1]!, z: p[2]! } : { x: 0, y: 0, z: 0 },
      rotation: q
        ? { x: q[0]!, y: q[1]!, z: q[2]!, w: q[3]! }
        : AutoMovieEngineQuaternion.identity(),
    };
  });
  const reference: IAutoMovieRigidTransform = (props.reference ?? frames[0])!;
  const inverse = AutoMovieEngineQuaternion.inverse(reference.rotation);
  const axes = props.translation ?? ["x", "z"];
  const roots = frames.map((frame): IAutoMovieRigidTransform => {
    const position = { x: 0, y: 0, z: 0 };
    for (const axis of axes)
      position[axis] = frame.position[axis] - reference.position[axis];
    const q = AutoMovieEngineQuaternion.multiply(frame.rotation, inverse);
    const pole = q.x * q.y + q.z * q.w;
    const heading =
      props.yaw === false
        ? 0
        : Math.abs(pole) > 0.499999
        ? 2 * Math.sign(pole) * Math.atan2(q.x, q.w)
        : Math.atan2(
            2 * (q.y * q.w - q.x * q.z),
            1 - 2 * (q.y * q.y + q.z * q.z),
          );
    return {
      position,
      rotation: {
        x: 0,
        y: Math.sin(heading / 2),
        z: 0,
        w: Math.cos(heading / 2),
      },
    };
  });
  const residual = frames.map((frame, i) =>
    prepareRelativeTransform(roots[i]!)(frame),
  );
  const rootKeys: ITransformKeys = { node, positions: [], rotations: [] };
  const localKeys: ITransformKeys = { node, positions: [], rotations: [] };
  const first = residual[0]!;
  const last = residual[residual.length - 1]!;
  const drift = AutoMovieEngineVector3.subtract(first.position, last.position);
  const correction = AutoMovieEngineQuaternion.prepareSlerp(
    AutoMovieEngineQuaternion.identity(),
    AutoMovieEngineQuaternion.multiply(
      first.rotation,
      AutoMovieEngineQuaternion.inverse(last.rotation),
    ),
  );
  for (const [i, frame] of residual.entries()) {
    let root = roots[i]!;
    let local = frame;
    if (props.loop && times.length > 1) {
      const alpha =
        (times[i]! - times[0]!) / (times[times.length - 1]! - times[0]!);
      local = {
        position: AutoMovieEngineVector3.addScaled(
          frame.position,
          drift,
          alpha,
        ),
        rotation: AutoMovieEngineQuaternion.multiply(
          correction(alpha),
          frame.rotation,
        ),
      };
      root = AutoMovieEngineRigidTransform.prepareCompose(frames[i]!)(
        AutoMovieEngineRigidTransform.inverse(local),
      );
    }
    roots[i] = root;
    appendEntityFrame(rootKeys, root);
    appendEntityFrame(localKeys, local);
  }
  return {
    success: true,
    value: {
      clip: {
        ...clip,
        loop: props.loop ? "repeat" : clip.loop,
        tracks: [
          ...clip.tracks.filter((track) => !moving.includes(track)),
          ...entityTracks(localKeys, times),
        ],
      },
      root: { ...clip, tracks: entityTracks(rootKeys, times) },
      travel: prepareRelativeTransform(roots[0]!)(roots[roots.length - 1]!),
    },
  };
}
