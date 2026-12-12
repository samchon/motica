import {
  AutoMovieEngineCanonicalJson,
  AutoMovieEnginePicture,
  AutoMovieEngineRandom,
  AutoMovieEngineRenderTarget,
  AutoMovieEngineSound,
} from "@automovie/engine";
import { AutoMovieIngestAudio } from "@automovie/ingest";
import type {
  IAutoMovieConstraintError,
  IAutoMovieFilmSound,
  IAutoMovieMixFilmSound,
  IAutoMovieProductionSoundPlan,
  IAutoMovieRenderedProductionSound,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
} from "@automovie/interface";

import { SAMPLE_RATE } from "./SAMPLE_RATE";
import { admitFilmDialogue } from "./admitFilmDialogue";
import { encodeWavPcm16 } from "./encodeWavPcm16";
import { filmSoundFinding } from "./filmSoundFinding";
import { findRepeatedFilmSoundId } from "./findRepeatedFilmSoundId";
import { readFilmSoundAsset } from "./readFilmSoundAsset";

/**
 * Mix and master dialogue, cues, room tone and the given sound events as
 * 48 kHz stereo PCM16.
 *
 * Use the host reader and default to EBU R 128 for dialogue. Refuse duplicate
 * ids within either list or a master that misses its loudness tolerance.
 *
 * @param props The sound list, film clock, reader and optional loudness.
 * @returns The WAVE bytes and digest, plan, analysis, loudness and lines.
 */
export async function mixFilmSound(
  props: IAutoMovieMixFilmSound.IProps,
): Promise<IAutoMovieResult<
  IAutoMovieMixFilmSound.IResult,
  IAutoMovieVideoEncodingError | IAutoMovieConstraintError,
  IAutoMovieMixFilmSound.IResult | Pick<IAutoMovieMixFilmSound.IResult, "lines"> | null
>> {
  const { sound }: IAutoMovieMixFilmSound.IProps = props;
  const prepared: IAutoMovieMixFilmSound.IEventPreparation | undefined = props.eventPreparation;
  const events: IAutoMovieMixFilmSound.IEvents | undefined = prepared === undefined
    ? props.events : prepared.value ?? undefined;
  const errors: (IAutoMovieConstraintError | IAutoMovieVideoEncodingError)[] =
    prepared !== undefined && !prepared.success ? [...prepared.errors] : [];
  const warnings: (IAutoMovieConstraintError | IAutoMovieVideoEncodingError)[] =
    [...(prepared?.warnings ?? [])];
  function refuse(
    value: Pick<IAutoMovieMixFilmSound.IResult, "lines"> | null,
    findings: readonly (IAutoMovieConstraintError | IAutoMovieVideoEncodingError)[],
  ): IAutoMovieResult.IFailure<Pick<IAutoMovieMixFilmSound.IResult, "lines"> | null, IAutoMovieConstraintError | IAutoMovieVideoEncodingError> {
    return { success: false, value, errors: [...errors, ...findings],
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }
  const repeated: number | null = findRepeatedFilmSoundId(sound.cues);
  if (repeated !== null) {
    const id: string = sound.cues[repeated]!.id;
    return refuse(null, [filmSoundFinding(`$input.sound.cues[${repeated}].id`, id,
      "A unique film sound cue ID.", `Film sound declares cue id "${id}" more than once.`,
      "Assign a distinct cue ID before rendering.")]);
  }

  // Lines: admitted against their receipts, decoded at the mix rate and
  // placed over their speech spans.
  const admitted: Awaited<ReturnType<typeof admitFilmDialogue>> = await admitFilmDialogue(props);
  warnings.push(...(admitted.warnings ?? []));
  if (!admitted.success)
    return refuse(admitted.value === null ? null : { lines: admitted.value }, admitted.errors);
  const lines: IAutoMovieMixFilmSound.ILine[] = admitted.value;

  // Cues: each distinct asset read and decoded once, and digested for the
  // plan's identity.
  const assets: Map<string, Float32Array> = new Map();
  const assetDigests: Record<string, string> = {};
  for (const [index, cue] of sound.cues.entries()) {
    if (assets.has(cue.asset)) continue;
    const path: string = `$input.sound.cues[${index}].asset`;
    const supplied: Awaited<ReturnType<typeof readFilmSoundAsset>> = await readFilmSoundAsset(props.read, cue.asset, path);
    warnings.push(...(supplied.warnings ?? []));
    if (!supplied.success) return refuse(lines.length === 0 ? null : { lines }, supplied.errors);
    const bytes: Uint8Array = supplied.value;
    assetDigests[cue.asset] =
      AutoMovieEnginePicture.digestAutoMovieBytes(bytes);
    try {
      assets.set(cue.asset, AutoMovieIngestAudio.decodeAsset({ path: cue.asset, bytes, sampleRate: SAMPLE_RATE }).samples);
    } catch (cause: unknown) {
      return refuse(lines.length === 0 ? null : { lines }, [filmSoundFinding(path, cause, "A supported PCM or WAVE cue asset.",
        cause instanceof Error ? cause.message : String(cause), "Replace the cue asset with a supported decoded recording.")]);
    }
  }

  const fingerprint: string = AutoMovieEngineRenderTarget.autoMovieRenderDigest(
    AutoMovieEngineCanonicalJson.canonicalize({
      sound,
      lines: lines.map(
        (entry: IAutoMovieMixFilmSound.ILine): string =>
          entry.receipt.pcmDigest,
      ),
      assets: assetDigests,
      ...(events === undefined ? {} : { events }),
    }),
  );
  const clock: Pick<
    IAutoMovieProductionSoundPlan,
    "fps" | "frameRate" | "sampleRate"
  > = {
    fps: props.frameRate.numerator / props.frameRate.denominator,
    frameRate: props.frameRate,
    sampleRate: SAMPLE_RATE,
  };
  const dialogue: IAutoMovieProductionSoundPlan["dialogue"] = lines.map(
    (
      entry: IAutoMovieMixFilmSound.ILine,
    ): IAutoMovieProductionSoundPlan["dialogue"][number] => entry.line,
  );
  const plan: IAutoMovieProductionSoundPlan = {
    version: 1,
    inputFingerprint: fingerprint,
    ...clock,
    totalFrames: props.totalFrames,
    sampleRate: SAMPLE_RATE,
    channels: 2,
    ...(events?.propagationProfile === undefined
      ? {}
      : { propagationProfile: events.propagationProfile }),
    ...(sound.scoreDucking === undefined
      ? {}
      : { scoreDucking: { ...sound.scoreDucking } }),
    events: [...(events?.events ?? [])],
    cues: sound.cues.map(
      (
        cue: IAutoMovieFilmSound.ICue,
      ): IAutoMovieProductionSoundPlan["cues"][number] => ({
        ...cue,
        seed: Number.parseInt(
          AutoMovieEngineRandom.hashFnv1a64(
            AutoMovieEnginePicture.utf8Bytes(`${fingerprint}|cue|${cue.id}`),
          ).slice(8),
          16,
        ),
      }),
    ),
    dialogue,
    ...(sound.roomTone === undefined
      ? {}
      : {
          roomTone: sound.roomTone.map(
            (
              bed: NonNullable<IAutoMovieFilmSound["roomTone"]>[number],
            ): NonNullable<IAutoMovieFilmSound["roomTone"]>[number] => ({
              ...bed,
            }),
          ),
        }),
  };

  // The mix levels each line to the dialogue target; the master stage then
  // meets the integrated target under the true-peak ceiling.
  const mix: ReturnType<typeof AutoMovieEngineSound.renderProductionSound> =
    AutoMovieEngineSound.renderProductionSound({
      plan,
      dialogue: new Map(
        lines.map(
          (entry: IAutoMovieMixFilmSound.ILine): [string, Float32Array] => [
            entry.receipt.line,
            entry.samples,
          ],
        ),
      ),
      assets,
      ...(props.loudness === undefined ? {} : { loudness: props.loudness }),
    });
  const rendered: IAutoMovieRenderedProductionSound =
    AutoMovieEngineSound.masterProductionSound({ plan, rendered: mix.value });
  const frames: number = rendered.pcm.length / 2;
  const left: Float32Array = new Float32Array(frames);
  const right: Float32Array = new Float32Array(frames);
  for (let frame: number = 0; frame < frames; ++frame) {
    left[frame] = rendered.pcm[frame * 2]!;
    right[frame] = rendered.pcm[frame * 2 + 1]!;
  }
  const wav: Uint8Array = encodeWavPcm16(left, right, SAMPLE_RATE);
  const adopted: ReadonlySet<string> = new Set(rendered.loudness.lines.map(({ id }) => id));
  const value: IAutoMovieMixFilmSound.IResult = {
    wav,
    sha256: AutoMovieEnginePicture.digestAutoMovieBytes(wav),
    plan,
    analysis: rendered.analysis,
    loudness: rendered.loudness,
    lines: lines.filter(({ line }) => adopted.has(line.id)),
  };
  warnings.push(...(mix.warnings ?? []));
  if (!mix.success) errors.push(...mix.errors);
  return errors.length === 0
    ? { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) }
    : { success: false, value, errors, ...(warnings.length === 0 ? {} : { warnings }) };
}
