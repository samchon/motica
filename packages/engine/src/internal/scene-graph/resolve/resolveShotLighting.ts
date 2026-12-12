import {
  type IAutoMovieConstraintError,
  IAutoMovieLight,
  type IAutoMovieLightChannelProperty,
  type IAutoMovieLightOverride,
  type IAutoMovieLightPointer,
  type IAutoMovieShotLightingInput,
} from "@automovie/interface";

import { animatedLightProperties } from "../../animation-channels/animatedLightProperties";
import { parseAnimationLightPointer } from "../../animation-channels/light-pointers/parseAnimationLightPointer";
import { ClipPlaybackInputError } from "../../keyframes/clip-playback/ClipPlaybackInputError";
import { prepareSampleClip } from "../../keyframes/clip-playback/prepareSampleClip";
import { withArticle } from "../../text-phrasing/withArticle";
import { applyLightOverride } from "./applyLightOverride";

/**
 * Apply sampled shot-light channels to staged lights in staging order.
 *
 * Each track must name a canonical pointer to an existing light and an
 * animatable property carried by its light kind. Untouched lights are
 * returned by reference. Reconstructed lights retain unanimated fields. Admit
 * shots before resolving their producer uniqueness.
 */
export function resolveShotLighting(
  input: IAutoMovieShotLightingInput,
  clipsPath: string = "$shot.lightMotions",
): IAutoMovieShotLightingInput.IResult {
  const staged: Map<string, IAutoMovieLight> = new Map(
    input.lights.map((light: IAutoMovieLight): [string, IAutoMovieLight] => [
      light.id,
      light,
    ]),
  );
  const overrides: Map<string, IAutoMovieLightOverride> = new Map<
    string,
    IAutoMovieLightOverride
  >();

  const errors: IAutoMovieConstraintError[] = [];
  for (const [index, clip] of input.clips.entries()) {
    const path: string = `${clipsPath}[${index}]`;
    let prepared: ReturnType<typeof prepareSampleClip>;
    try {
      prepared = prepareSampleClip(clip, path);
    } catch (error) {
      if (!(error instanceof ClipPlaybackInputError)) throw error;
      errors.push(lightError({
        kind: error.kind,
        path: error.path,
        value: error.value,
        expected: "The light motion clip has sampleable tracks.",
        reason: error.message,
        fix: "Correct the named light motion track or clip duration.",
      }));
      continue;
    }
    for (const [track, { channel, value }] of prepared.sample(input.seconds).entries()) {
      const channelPath: string = `${path}.tracks[${track}].channel`;
      const target: IAutoMovieLightPointer | null =
        channel.kind === "pointer"
          ? parseAnimationLightPointer(channel.pointer)
          : null;
      if (target === null) {
        errors.push(lightError({
          kind: "type",
          path: channelPath,
          value: channel,
          expected: "A canonical /lights/<id>/<property> pointer.",
          reason: `light clip "${clip.id}" track must address /lights/<id>/<property>`,
          fix: "Use a light pointer naming the intended light and property.",
        }));
        continue;
      }
      const light: IAutoMovieLight | undefined = staged.get(target.light);
      if (light === undefined) {
        errors.push(lightError({
          kind: "type",
          path: channelPath,
          value: channel,
          location: { subject: target.light },
          expected: "The pointer addresses a light in this staging.",
          reason: `light clip "${clip.id}" addresses missing light "${target.light}"`,
          fix: "Stage the named light or change the pointer to a staged light.",
        }));
        continue;
      }
      const property: IAutoMovieLightChannelProperty =
        animatedLightProperties[target.property];
      if (!property.carries(light.type)) {
        errors.push(lightError({
          kind: "type",
          path: channelPath,
          value: channel,
          location: { subject: target.light },
          expected: "The selected light kind carries the animated property.",
          reason: `light clip "${clip.id}" addresses "${target.property}", which ${withArticle(light.type)} light does not carry`,
          fix: "Choose an animatable property on this light or select a compatible light.",
        }));
        continue;
      }
      const carried: IAutoMovieLightOverride | undefined = overrides.get(
        target.light,
      );
      const override: IAutoMovieLightOverride = carried ?? {};
      if (carried === undefined) overrides.set(target.light, override);
      property.write(override, value);
    }
  }

  const value: IAutoMovieLight[] = input.lights.map((light: IAutoMovieLight): IAutoMovieLight => {
    const override: IAutoMovieLightOverride | undefined = overrides.get(
      light.id,
    );
    return override === undefined ? light : applyLightOverride(light, override);
  });
  return errors.length === 0
    ? { success: true, value }
    : { success: false, value, errors };
}

function lightError(
  error: Omit<IAutoMovieConstraintError, "domain" | "severity">,
): IAutoMovieConstraintError {
  return { ...error, domain: "constraint", severity: "error" };
}
