import type { IAutoMovieLoudnessIntent } from "./IAutoMovieLoudnessIntent";
import type { IAutoMovieProductionSoundPlan } from "./IAutoMovieProductionSoundPlan";

/** Sound-plan arithmetic inputs and optional adopted mono PCM generations. */
export namespace IAutoMovieRenderProductionSound {
  /**
   * Mix semantic events, authored cue trims and supplied dialogue into a fresh
   * stereo master.
   *
   * Buffers and plan records are read synchronously and not retained by the
   * result. A refused room response retains its dry event. Refused cue or
   * speech spans leave the other samples and carry their original findings.
   * Each dialogue line is levelled to the dialogue target as placed. The mix
   * has no master stage, so its samples may leave [−1, 1]; engine's
   * `masterProductionSound` masters it. Analysis measures the mix, not isolated
   * event energy.
   */
  export interface IProps {
    /**
     * Borrowed admitted 48000 Hz stereo plan. Cue source/presentation spans are
     * revalidated and mapped to half-open sample intervals; other plan
     * quantities remain typed/caller premises.
     */
    plan: IAutoMovieProductionSoundPlan;
    /**
     * Optional line-id map of nonempty finite mono PCM at the plan sample rate,
     * such as ingest's decode at 48 kHz. Missing map or id omits speech.
     * Present samples play at unit rate from the start frame's sample tick,
     * edge-faded over 240 samples, levelled to the dialogue target as that
     * dual-mono pair and mixed equally into both channels without mutating the
     * buffer. A line with more samples than its speech span holds is refused
     * with its location. The levelling bound is ±12 dB.
     */
    dialogue?: ReadonlyMap<string, Float32Array<ArrayBufferLike>> | undefined;
    /**
     * Optional asset-id map of nonempty finite mono PCM at the plan sample
     * rate. Missing assets use deterministic bus stand-ins; present assets are
     * read at unit rate through the cue's source trim, with zero beyond the
     * supplied buffer or trim.
     */
    assets?: ReadonlyMap<string, Float32Array<ArrayBufferLike>> | undefined;
    /**
     * Optional loudness targets of the production; absent, the mix uses
     * engine's `AutoMovieEngineEbuR128Loudness`. The mix levels dialogue to
     * them and carries them to the master stage. A negative tolerance throws.
     */
    loudness?: IAutoMovieLoudnessIntent | undefined;
  }
}
