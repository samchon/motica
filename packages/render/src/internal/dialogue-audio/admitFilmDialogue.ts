import { AutoMovieEngineSound } from "@automovie/engine";
import { AutoMovieIngestAudio } from "@automovie/ingest";
import type {
  IAutoMovieAdmitProductionTtsReceipt,
  IAutoMovieMixFilmSound,
  IAutoMovieProductionSoundPlan,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
} from "@automovie/interface";

import { SAMPLE_RATE } from "./SAMPLE_RATE";
import { filmSoundFinding } from "./filmSoundFinding";
import { findRepeatedFilmSoundId } from "./findRepeatedFilmSoundId";
import { readFilmSoundAsset } from "./readFilmSoundAsset";
import { spokenLineSpan } from "./spokenLineSpan";

/**
 * Decode admitted dialogue at 48 kHz and place each line on the film clock.
 *
 * Reject duplicate ids before calling the host reader. Refuse missing assets,
 * invalid receipts and speech beyond the final frame.
 */
export async function admitFilmDialogue(
  props: Pick<
    IAutoMovieMixFilmSound.IProps,
    "sound" | "frameRate" | "totalFrames" | "read"
  >,
): Promise<IAutoMovieResult<IAutoMovieMixFilmSound.ILine[], IAutoMovieVideoEncodingError, IAutoMovieMixFilmSound.ILine[] | null>> {
  const authored: typeof props.sound.lines = props.sound.lines;
  const repeated: number | null = findRepeatedFilmSoundId(authored);
  if (repeated !== null) {
    const id: string = authored[repeated]!.id;
    return { success: false, value: null, errors: [filmSoundFinding(`$input.sound.lines[${repeated}].id`, id,
      "A unique film dialogue line ID.", `Film sound declares line id "${id}" more than once.`,
      "Assign a distinct line ID before rendering.")] };
  }

  const clock: Pick<
    IAutoMovieProductionSoundPlan,
    "fps" | "frameRate" | "sampleRate"
  > = {
    fps: props.frameRate.numerator / props.frameRate.denominator,
    frameRate: props.frameRate,
    sampleRate: SAMPLE_RATE,
  };
  const lines: IAutoMovieMixFilmSound.ILine[] = [];
  for (const [index, line] of authored.entries()) {
    const path: string = `$input.sound.lines[${index}]`;
    const pcm: Awaited<ReturnType<typeof readFilmSoundAsset>> =
      await readFilmSoundAsset(props.read, line.pcm, `${path}.pcm`);
    if (!pcm.success) return retain(pcm.errors);
    const receipt: Awaited<ReturnType<typeof readFilmSoundAsset>> =
      await readFilmSoundAsset(props.read, line.receipt, `${path}.receipt`);
    if (!receipt.success) return retain(receipt.errors);
    let admitted: IAutoMovieAdmitProductionTtsReceipt.IResult;
    try {
      admitted = AutoMovieIngestAudio.admitReceipt({
        line,
        pcmPath: line.pcm,
        pcm: pcm.value,
        receiptPath: line.receipt,
        receipt: receipt.value,
        sampleRate: SAMPLE_RATE,
      });
    } catch (cause: unknown) {
      return retain([filmSoundFinding(path, cause, "A receipt and PCM recording matching the dialogue line.",
        cause instanceof Error ? cause.message : String(cause), "Restore the recorded PCM and its original receipt.",
        line.startFrame / clock.fps)]);
    }
    const endFrame: number = AutoMovieEngineSound.speechEndFrame(
      clock,
      line.startFrame,
      admitted.audio.samples.length,
    );
    if (endFrame > props.totalFrames)
      return retain([filmSoundFinding(`${path}.startFrame`, { startFrame: line.startFrame, endFrame, totalFrames: props.totalFrames },
        "The adopted speech span fits on the film clock.",
        `Film sound line "${line.id}" speaks until frame ${endFrame}, past the film's last frame ${props.totalFrames}.`,
        "Start the dialogue earlier or use a recording that fits the film.", line.startFrame / clock.fps)]);
    lines.push({
      line: spokenLineSpan(line, endFrame),
      receipt: admitted.receipt,
      samples: admitted.audio.samples,
    });
  }
  return { success: true, value: lines };

  function retain(errors: readonly IAutoMovieVideoEncodingError[]): IAutoMovieResult.IFailure<IAutoMovieMixFilmSound.ILine[] | null, IAutoMovieVideoEncodingError> {
    return { success: false, value: lines.length === 0 ? null : lines, errors };
  }
}
