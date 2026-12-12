import type { SceneTrack } from "@automovie/gallery";
import type { IScenePlaybackProp } from "./IScenePlaybackProp";
import type { IScenePropBinding } from "./IScenePropBinding";

/**
 * Place every prop's bound frame and parts at the reader's last seek, and set
 * its practical lights for the second.
 *
 * Each prop places its frame, then sets its lights, which read the frame's
 * world placement, then places its parts. It decodes one row per binding into
 * the one workspace transform.
 *
 * @param reader The track's reader, already sought to `seconds`.
 * @param props The props.
 * @param seconds The film second.
 * @param into The workspace transform each row decodes into.
 */
export function poseSceneProps(
  reader: SceneTrack.IReader,
  props: readonly IScenePlaybackProp[],
  seconds: number,
  into: SceneTrack.ITransform,
): void {
  for (const { bindings, lights } of props)
    for (let i: number = 0; i < bindings.length; i++) {
      const { target, offset }: IScenePropBinding = bindings[i]!;
      reader.read(offset, into);
      target.position.set(into.position.x, into.position.y, into.position.z);
      target.quaternion.set(into.rotation.x, into.rotation.y, into.rotation.z, into.rotation.w);
      if (i === 0) for (const setLight of lights) setLight(seconds);
    }
}
