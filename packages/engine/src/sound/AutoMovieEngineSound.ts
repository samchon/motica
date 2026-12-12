import {
  IAutoMovieProductionAcousticResponse,
  IAutoMovieProductionFrameRate,
  IAutoMovieProductionSoundEvent,
  type IAutoMovieApplyInteriorAcousticResponse,
  type IAutoMovieDeriveInteriorAcousticResponse,
  type IAutoMovieDeriveSoundPropagation,
  type IAutoMovieDialogueExpressionLayers,
  type IAutoMovieDialogueMouth,
  type IAutoMovieDialogueVisemeCompilation,
  type IAutoMovieDialogueVisemeTimeline,
  type IAutoMovieHumanVisemeWeights,
  type IAutoMovieJoinDialogueVisemes,
  type IAutoMovieLoudnessMeter,
  type IAutoMovieLowerFilmSoundEvents,
  type IAutoMovieMasterProductionSound,
  type IAutoMovieMeasureLipSyncLag,
  type IAutoMovieMixFilmSound,
  type IAutoMovieProductionPhonemesToVisemes,
  type IAutoMovieProductionSoundRaster,
  type IAutoMovieProductionViseme,
  type IAutoMovieRenderProductionSound,
  type IAutoMovieRenderedProductionSound,
  type IAutoMovieSampleDialogueExpression,
  type IAutoMovieSampleDialogueMouth,
} from "@automovie/interface";

import { soundEventTone as soundEventToneInternal } from "../internal/contact-foley/soundEventTone";
import { joinDialogueVisemes as joinDialogueVisemesInternal } from "../internal/dialogue-visemes/joinDialogueVisemes";
import { phonemesToVisemes as phonemesToVisemesInternal } from "../internal/dialogue-visemes/phonemesToVisemes";
import { sampleDialogueExpression as sampleDialogueExpressionInternal } from "../internal/dialogue-visemes/sampleDialogueExpression";
import { sampleDialogueMouth as sampleDialogueMouthInternal } from "../internal/dialogue-visemes/sampleDialogueMouth";
import { sampleDialogueVisemeWeights as sampleDialogueVisemeWeightsInternal } from "../internal/dialogue-visemes/sampleDialogueVisemeWeights";
import { applyInteriorAcousticResponse as applyInteriorAcousticResponseInternal } from "../internal/interior-acoustics/applyInteriorAcousticResponse";
import { deriveInteriorAcousticResponse as deriveInteriorAcousticResponseInternal } from "../internal/interior-acoustics/deriveInteriorAcousticResponse";
import { measureLipSyncLag as measureLipSyncLagInternal } from "../internal/lip-sync/measureLipSyncLag";
import { createLoudnessMeter as createLoudnessMeterInternal } from "../internal/loudness-metering/createLoudnessMeter";
import { masterProductionSound as masterProductionSoundInternal } from "../internal/sound-limiting/masterProductionSound";
import { dialogueEnvelopeJaw as dialogueEnvelopeJawInternal } from "../internal/sound-mixing/dialogueEnvelopeJaw";
import { dialogueFrameLevels as dialogueFrameLevelsInternal } from "../internal/sound-mixing/dialogueFrameLevels";
import { speechEndFrame as speechEndFrameInternal } from "../internal/sound-mixing/speechEndFrame";
import { lowerFilmSoundEvents as lowerFilmSoundEventsInternal } from "../internal/sound-planning/lowerFilmSoundEvents";
import { deriveSoundPropagation as deriveSoundPropagationInternal } from "../internal/sound-propagation/deriveSoundPropagation";
import { assertRasterInput as assertRasterInputInternal } from "../internal/sound-rasters/assertRasterInput";
import { soundSpectrogram as soundSpectrogramInternal } from "../internal/sound-rasters/soundSpectrogram";
import { soundWaveform as soundWaveformInternal } from "../internal/sound-rasters/soundWaveform";
import { renderProductionSound as renderProductionSoundInternal } from "../internal/sound-rendering/renderProductionSound";
import {
  AutoMovieEngineProductionSoundEvidenceRasters,
} from "./AutoMovieEngineProductionSoundEvidenceRasters";

/** Deterministic sound planning, synthesis, dialogue and analysis operations. */
export namespace AutoMovieEngineSound {
  /** Film clock consumed by sound frame calculations. */
  export interface IFrameClock {
    /** Film frames per second. */
    fps: number;
    /** Optional exact rational representation of the film rate. */
    frameRate?: IAutoMovieProductionFrameRate;
    /** Production sound sample rate, fixed at 48 kHz. */
    sampleRate: 48_000;
  }

  /** Exclusive film-frame span used for per-frame sound levels. */
  export interface ILineFrames {
    /** Inclusive first frame. */
    startFrame: number;
    /** Exclusive frame after the span. */
    endFrame: number;
  }

  /** Timeline and film frame used to sample viseme weights. */
  export interface IVisemeFrame {
    /** Borrowed joined dialogue viseme timeline. */
    timeline: IAutoMovieDialogueVisemeTimeline;
    /** Film-global frame, which may be fractional. */
    frame: number;
    /** Film frames per second. */
    fps: number;
  }
  /** Applies a declared room-path response to interleaved PCM. */
  export function applyInteriorAcousticResponse(
    props: IAutoMovieApplyInteriorAcousticResponse.IProps,
  ): ReturnType<typeof applyInteriorAcousticResponseInternal> {
    return applyInteriorAcousticResponseInternal(props);
  }

  /** Checks raster input dimensions and PCM before a sound image is emitted. */
  export function assertRasterInput(
    pcm: Float32Array,
    width: number,
    height: number,
    source: string,
  ): void {
    return assertRasterInputInternal(pcm, width, height, source);
  }

  /** Computes a dialogue jaw opening from one frame's linear RMS level. */
  export function dialogueEnvelopeJaw(level: number): number {
    return dialogueEnvelopeJawInternal(level);
  }

  /** Derives the selected room-path response from a request and profile. */
  export function deriveInteriorAcousticResponse(
    props: IAutoMovieDeriveInteriorAcousticResponse.IProps,
  ): IAutoMovieProductionAcousticResponse {
    return deriveInteriorAcousticResponseInternal(props);
  }

  /** Derives distance, arrival and spectral propagation for a sound cue. */
  export function deriveSoundPropagation(
    props: IAutoMovieDeriveSoundPropagation.IProps,
  ): NonNullable<IAutoMovieProductionSoundEvent["propagation"]> {
    return deriveSoundPropagationInternal(props);
  }

  /** Binds timed visemes to the uniquely resolved dialogue speaker. */
  export function joinDialogueVisemes(
    props: IAutoMovieJoinDialogueVisemes.IProps,
  ): IAutoMovieDialogueVisemeCompilation {
    return joinDialogueVisemesInternal(props);
  }

  /**
   * Lowers the events and footfalls a film's played shots realize onto its
   * frame grid, heard from each shot's camera, for render's `mixFilmSound`.
   *
   * The frame count is a nonnegative safe integer. An entry that extends past
   * the film contributes only the events on frames the film actually draws.
   *
   * @throws {Error} When the frame clock is invalid, an entry plays an
   *   undeclared shot, or the compiled shot's sound evidence is inconsistent.
   */
  export function lowerFilmSoundEvents(
    props: IAutoMovieLowerFilmSoundEvents.IProps,
  ): IAutoMovieMixFilmSound.IEvents {
    const lowered: ReturnType<typeof lowerFilmSoundEventsInternal> = lowerFilmSoundEventsInternal(props);
    if (lowered.success) return lowered.value;
    throw new Error(lowered.errors[0]!.reason);
  }

  /** Lower independent played events and retain findings from refused sounds. */
  export function prepareFilmSoundEvents(
    props: IAutoMovieLowerFilmSoundEvents.IProps,
  ): ReturnType<typeof lowerFilmSoundEventsInternal> {
    return lowerFilmSoundEventsInternal(props);
  }

  /** Masters a rendered mix to its integrated loudness and true-peak targets. */
  export function masterProductionSound(
    props: IAutoMovieMasterProductionSound.IProps,
  ): IAutoMovieRenderedProductionSound {
    return masterProductionSoundInternal(props);
  }

  /** Measures the relative timing of one dialogue line's mouth and level. */
  export function measureLipSyncLag(
    props: IAutoMovieMeasureLipSyncLag.IProps,
  ): IAutoMovieMeasureLipSyncLag.IResult {
    return measureLipSyncLagInternal(props);
  }

  /** Samples one dialogue line's linear RMS level on its film-frame clock. */
  export function dialogueFrameLevels(
    clock: IFrameClock,
    line: ILineFrames,
    samples: ArrayLike<number>,
  ): Float64Array {
    return dialogueFrameLevelsInternal(clock, line, samples);
  }

  /** Maps admitted IPA phoneme chunks to timed production visemes. */
  export function phonemesToVisemes(
    props: IAutoMovieProductionPhonemesToVisemes.IProps,
  ): IAutoMovieProductionViseme[] {
    return phonemesToVisemesInternal(props);
  }

  /**
   * Returns the deterministic tone assigned to one production sound event.
   *
   * Every kind but `contact` is a fixed tone the mixer shapes with its shared
   * envelope. `contact` returns the default contact, one `"soft"` participant
   * of 0.3 m struck at 1 m/s, whose modes already carry their own decay; the
   * mixer plays each contact event's own planned `contact` quantities.
   */
  export function soundEventTone(
    kind: IAutoMovieProductionSoundEvent["kind"],
    t: number,
    normalized: number,
    noise: number,
  ): number {
    return soundEventToneInternal(kind, t, normalized, noise);
  }

  /** Produces a spectrogram raster from mono or stereo production PCM. */
  export function soundSpectrogram(
    pcm: Float32Array<ArrayBufferLike>,
    width: number = AutoMovieEngineProductionSoundEvidenceRasters.spectrogram
      .width,
    height: number = AutoMovieEngineProductionSoundEvidenceRasters.spectrogram
      .height,
  ): IAutoMovieProductionSoundRaster {
    return soundSpectrogramInternal(pcm, width, height);
  }

  /** Produces a waveform raster from mono or stereo production PCM. */
  export function soundWaveform(
    pcm: Float32Array<ArrayBufferLike>,
    width: number = AutoMovieEngineProductionSoundEvidenceRasters.waveform.width,
    height: number = AutoMovieEngineProductionSoundEvidenceRasters.waveform
      .height,
  ): IAutoMovieProductionSoundRaster {
    return soundWaveformInternal(pcm, width, height);
  }

  /** Converts an admitted speech sample count to its exclusive end frame. */
  export function speechEndFrame(
    clock: IFrameClock,
    startFrame: number,
    samples: number,
  ): number {
    return speechEndFrameInternal(clock, startFrame, samples);
  }

  /** Renders an admitted production sound plan into fresh stereo PCM. */
  export function renderProductionSound(
    props: IAutoMovieRenderProductionSound.IProps,
  ): ReturnType<typeof renderProductionSoundInternal> {
    return renderProductionSoundInternal(props);
  }

  /** Samples one actor's dialogue expression at an arbitrary film second. */
  export function sampleDialogueExpression(
    props: IAutoMovieSampleDialogueExpression.IProps,
  ): IAutoMovieDialogueExpressionLayers {
    return sampleDialogueExpressionInternal(props);
  }

  /** Samples one actor's dialogue mouth at an arbitrary film second. */
  export function sampleDialogueMouth(
    props: IAutoMovieSampleDialogueMouth.IProps,
  ): IAutoMovieDialogueMouth {
    return sampleDialogueMouthInternal(props);
  }

  /** Samples the viseme weights active at an arbitrary film second. */
  export function sampleDialogueVisemeWeights(
    props: IVisemeFrame,
  ): IAutoMovieHumanVisemeWeights {
    return sampleDialogueVisemeWeightsInternal(props);
  }
  /** Create a streaming ITU-R BS.1770-5 meter for mono or stereo PCM. */
  export function createLoudnessMeter(
    channels: 1 | 2,
  ): IAutoMovieLoudnessMeter {
    return createLoudnessMeterInternal(channels);
  }
}
