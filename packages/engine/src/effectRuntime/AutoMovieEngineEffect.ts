import type {
  IAutoMovieCompiledEffect,
  IAutoMovieEffectRecipe,
  IAutoMovieEffectSample,
  IAutoMovieMaterializeCompiledEffects,
} from "@automovie/interface";

import { admitEffectTransport as admitEffectTransportOwner } from "../internal/effect-runtime/admitEffectTransport";
import { materializeCompiledEffects as materializeCompiledEffectsOwner } from "../internal/effect-runtime/materializeCompiledEffects";
import { prepareEffectSample } from "../internal/effect-runtime/prepareEffectSample";

/** Deterministic sampling of compiled effect cues. */
export namespace AutoMovieEngineEffect {
  /**
   * Sample an admitted compiled cue at `time` in seconds on its clock. The
   * requested time determines whether the cue is active in `[start, end)`.
   * Active state follows the clock's fixed step with a 1e-9 quotient allowance.
   * It uses the cue start when the step precedes it and the requested time when
   * the rounded step reaches the exclusive end. Inactive samples contain no
   * particles and have zero intensity.
   *
   * `cameraDistance` is finite, measured in metres, and defaults to zero. Far
   * level of detail retains spawn indices divisible by four. The recipe caps
   * the number of live particles. Spawn identity depends only on the compiled
   * cue and particle index, so sampling order and worker count cannot change
   * it.
   */
  export function sample(
    effect: IAutoMovieCompiledEffect,
    time: number,
    cameraDistance: number = 0,
  ): IAutoMovieEffectSample {
    return prepareEffectSample(effect)(time, cameraDistance);
  }

  /** Prepare the fixed controls of a cue for repeated absolute-time reads. */
  export function prepareSample(
    effect: IAutoMovieCompiledEffect,
  ): (time: number, cameraDistance?: number) => IAutoMovieEffectSample {
    return prepareEffectSample(effect);
  }

  /**
   * Refuse malformed optional transport, opacity-envelope and final-size
   * controls before compiled bytes are published.
   */
  export function admitEffectTransport(recipe: IAutoMovieEffectRecipe): void {
    admitEffectTransportOwner(recipe);
  }

  /**
   * Materialize effect cues into builder-owned deterministic streams.
   *
   * A shot contract owns shot-local cues and a production and film pair owns
   * film-global cues; each owner derives a domain-separated stream seed from
   * its identity, the cue, and the recipe and zone it activates. The shot
   * protocol `automovie.effect-stream.v1` hashes the shot id with the recipe
   * and zone seeds, and the film protocol `automovie.film-effect-seed.v1`
   * hashes the owner pair with the whole recipe and zone records. The seed is
   * the first 13 hex digits of that SHA-256, a 52-bit safe integer. Domain tags
   * distinguish the serialized inputs; truncation still permits different
   * inputs to share a seed.
   *
   * A cue whose zone or recipe is absent materializes nothing, because the
   * owner's validator reports that refusal. Streams are ordered by code-unit
   * cue id, every stream steps at the caller's `fixedStepSeconds`, and each
   * carries the SHA-256 of its canonical JSON, computed without a Node built-in
   * and equal to the Node builder digest of the same stream. Bounds, recipe and
   * intensity are deep copies, so editing a stream never edits the world or the
   * cue.
   */
  export function materializeCompiledEffects(
    props: IAutoMovieMaterializeCompiledEffects.IProps,
  ): IAutoMovieCompiledEffect[] {
    return materializeCompiledEffectsOwner(props);
  }
}
