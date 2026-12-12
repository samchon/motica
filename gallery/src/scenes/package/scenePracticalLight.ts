import type { IAutoMovieAffordance, IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";
import { type Group, PointLight } from "three";

import type { IPlaygroundTimeline } from "../../playground/structures/IPlaygroundTimeline";
import { PlaygroundConstraintRefusal } from "../../playground/package/PlaygroundConstraintRefusal";
import type { IScene } from "../structures/IScene";
import type { SceneArchetype } from "./SceneArchetype";

/**
 * Mount an authored practical light at its prop's emitter and link its
 * intensity to the take's switch cue. Seeking before the cue turns it off.
 *
 * @param group The prop's moving world frame.
 * @param model The prop that owns the fixed emitter.
 * @param timeline The published take's film clock.
 * @param binding The emitter and its switching cue.
 * @returns A light reader or the authored binding findings.
 */
export function scenePracticalLight(
  group: Group,
  model: SceneArchetype.Model,
  timeline: IPlaygroundTimeline,
  binding: IScene.IPracticalLight,
): IAutoMovieResult<(seconds: number) => void, IAutoMovieConstraintError, null> {
  const emitter: IAutoMovieAffordance | undefined = model.affordances.find(
    (candidate: IAutoMovieAffordance): boolean =>
      candidate.id === binding.emitter,
  );
  if (emitter === undefined || emitter.rides !== undefined)
    return PlaygroundConstraintRefusal.unavailable(
      binding.prop, "practicalLights.emitter", binding.emitter,
      `No fixed light emitter "${binding.emitter}" on "${binding.prop}".`,
      "Choose a fixed emitter affordance on the placed prop.",
    );
  const event: IPlaygroundTimeline.IEvent | undefined = timeline.tracks
    .find(
      (track: IPlaygroundTimeline.ITrack): boolean =>
        track.subject === binding.on.subject,
    )
    ?.spans.find(
      (span: IPlaygroundTimeline.ISpan): boolean =>
        span.id === binding.on.action,
    )
    ?.events.find(
      (cue: IPlaygroundTimeline.IEvent): boolean =>
        cue.name === binding.on.event,
    );
  if (event === undefined)
    return PlaygroundConstraintRefusal.unavailable(
      binding.on.subject, "practicalLights.on", binding.on,
      `No light cue "${binding.on.subject}.${binding.on.action}.${binding.on.event}".`,
      "Use a cue realized by the take's installed action.",
    );
  const light: PointLight = new PointLight(binding.color, 0);
  light.position.set(
    emitter.frame.translation.x,
    emitter.frame.translation.y,
    emitter.frame.translation.z,
  );
  group.add(light);
  return { success: true, value: (seconds): void => {
    light.intensity = seconds >= event.seconds ? binding.intensity : 0;
  } };
}
