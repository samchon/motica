import type {
  IAutoMovieDeliveryContentAudit,
  IAutoMovieDeliveryDecodeError,
  IAutoMovieLoudnessMeter,
  IAutoMovieResult,
} from "@automovie/interface";

import { runFfmpeg } from "../ffmpeg/runFfmpeg";
import type { IDeliveryAudioTiming } from "./IDeliveryAudioTiming";
import { decodeDeliveryAudio } from "./decodeDeliveryAudio";
import { planDeliveryAudioDecode } from "./planDeliveryAudioDecode";
import { readDeliveryAudioTrack } from "./readDeliveryAudioTrack";

/**
 * Audits audio from the same encoded artifact as the video decode. Uses
 * streamed PCM for content, the decoder's native sample clock for coverage and
 * the container's presented duration to separate codec padding.
 *
 * @param binary The FFmpeg executable already resolved by the delivery host.
 * @param path The encoded artifact to decode without modification.
 * @param streamIndex The primary audio stream observed in the input listing.
 * @param thresholds The audio silence threshold and minimum duration.
 * @param run The established FFmpeg process owner with separate output
 *   consumers.
 * @param meter Creates the render's loudness meter, when the decoded loudness
 *   and true peak are measured.
 * @returns Audio evidence or a reason decoded content is uncovered.
 */
export async function runDeliveryAudioDecode(
  binary: string,
  path: string,
  streamIndex: number,
  thresholds: IAutoMovieDeliveryContentAudit.IThresholds["silence"],
  run: typeof runFfmpeg,
  meter?: (channels: 1 | 2) => IAutoMovieLoudnessMeter,
): Promise<IAutoMovieDeliveryContentAudit.IStream> {
  const track: IAutoMovieResult<IDeliveryAudioTiming, IAutoMovieDeliveryDecodeError, null> = await readDeliveryAudioTrack(
    path,
    streamIndex,
  );
  if (!track.success || track.value === null)
    return {
      success: false,
      type: "uncovered",
      reason: track.success
        ? "The audio track has no verified presented timing"
        : track.errors.map(({ reason }) => reason).join("\n"),
    };
  return decodeDeliveryAudio(
    binary,
    planDeliveryAudioDecode(path),
    streamIndex,
    thresholds,
    run,
    track.value,
    meter,
  );
}
