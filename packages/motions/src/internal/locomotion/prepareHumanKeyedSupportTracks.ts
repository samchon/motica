import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanPreparedTrack,
} from "@automovie/interface";

import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import type { IPrepareHumanKeyedSupportKey as IKey } from "./IPrepareHumanKeyedSupportKey";

/**
 * Key the root and the joints through the fitted postures. A key on a
 * flight's arc keys the root at the arc's rate, a root-only key (a flight's
 * apex) keys the root's place alone, and a key aloft keys all but the root's
 * place.
 */
export function prepareHumanKeyedSupportTracks(keys: readonly IKey[], end: number): IAutoMovieMotionHumanPreparedTrack[] {
  const posed: readonly IKey[] = keys.filter((key: IKey): boolean => key.rootOnly !== true);
  const bones: Set<AutoMovieHumanoidBone> = new Set<AutoMovieHumanoidBone>();
  for (const { posture } of posed)
    for (const bone of Object.keys(posture.joints) as AutoMovieHumanoidBone[]) bones.add(bone);
  return [
    prepareHumanRootTrack({
      start: 0, end,
      position: keys.filter((key: IKey): boolean => key.aloft !== true).map(
        ({ time, type, root, flown }: IKey): AutoMovieEngineMotionKeyCurve.IVectorKey =>
          flown !== undefined
            ? { time, type: "velocity", value: flown.position, velocity: flown.velocity }
            : { time, type, value: root.position },
      ),
      rotation: posed.map(
        ({ time, type, root }: IKey): AutoMovieEngineMotionKeyCurve.IRotationKey =>
          ({ time, type, value: root.rotation }),
      ),
    }),
    ...[...bones].map((bone: AutoMovieHumanoidBone) =>
      prepareHumanJointTrack({
        bone, start: 0, end, blend: "replace",
        angles: posed.map(({ time, type, posture }: IKey): AutoMovieEngineMotionKeyCurve.IVectorKey => {
          const [x, y, z] = posture.joints[bone] ?? [0, 0, 0];
          return { time, type, value: { x, y, z } };
        }),
      }),
    ),
  ];
}
