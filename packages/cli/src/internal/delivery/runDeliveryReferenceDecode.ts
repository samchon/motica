import type { IAutoMovieDeliveryContentAudit } from "@automovie/interface";

import { runFfmpeg } from "../ffmpeg/runFfmpeg";
import { planDeliveryDecode } from "./planDeliveryDecode";
import { readDeliveryDecode } from "./readDeliveryDecode";
import { runDeliverySourceAudioDecode } from "./runDeliverySourceAudioDecode";

/**
 * Measures what the encoder was given, with the same detectors and thresholds
 * as the delivered file: the drawn image sequence and the soundtrack as the
 * encoder pads and cuts it. The audit attributes a delivered black, frozen or
 * silent interval to the drawn source when this reference shows it too.
 *
 * Both inputs are read from the encoder's own argument vector, so the reference
 * is exactly what produced the delivery: the first `-i` with the `-framerate`
 * before it is the picture, a second `-i` is the soundtrack, and the last `-t`
 * is the cut. Call it while the drawn frames still exist.
 *
 * @param binary The FFmpeg executable already resolved by the delivery host.
 * @param encoder The argument vector the delivery encode ran with.
 * @param expected The commissioned frame count and rational frame rate.
 * @param thresholds The effective detector settings of the delivery audit.
 * @param run The established FFmpeg process owner.
 * @returns Reference evidence per medium: decoded, missing when the encoder
 *   had no soundtrack, or uncovered with its reason.
 */
export async function runDeliveryReferenceDecode(
  binary: string,
  encoder: readonly string[],
  expected: Pick<IAutoMovieDeliveryContentAudit.IProps["expected"], "frameCount" | "frameRate">,
  thresholds: IAutoMovieDeliveryContentAudit.IProps["thresholds"],
  run: typeof runFfmpeg = runFfmpeg,
): Promise<IRunDeliveryReferenceDecodeResult> {
  const inputs: IReadEncoderInputsResult | null = readEncoderInputs(encoder);
  if (inputs === null) {
    const reason: string = "The delivery encoder arguments name no picture input";
    return {
      video: { success: false, type: "uncovered", reason },
      audio: { success: false, type: "uncovered", reason },
    };
  }

  let video: IAutoMovieDeliveryContentAudit.IStream;
  try {
    const log: string = await run(
      binary,
      planDeliveryDecode(inputs.picture, expected.frameRate, thresholds, [
        "-framerate",
        inputs.frameRate,
      ]),
    );
    video = (await readDeliveryDecode(log, expected)).video;
  } catch (error) {
    video = {
      success: false,
      type: "uncovered",
      reason: error instanceof Error ? error.message : String(error),
    };
  }

  const audio: IAutoMovieDeliveryContentAudit.IStream =
    inputs.soundtrack === null
      ? { success: false, type: "missing" }
      : inputs.seconds === null
        ? {
            success: false,
            type: "uncovered",
            reason: "The delivery encoder arguments name no duration",
          }
        : await runDeliverySourceAudioDecode(
            binary,
            inputs.soundtrack,
            inputs.seconds,
            thresholds.silence,
            run,
          );
  return { video, audio };
}

/**
 * Reads the picture input, its frame rate, an optional soundtrack and the cut
 * from an encoder vector.
 */
function readEncoderInputs(
  encoder: readonly string[],
): IReadEncoderInputsResult | null {
  const first: number = encoder.indexOf("-i");
  const rate: number = encoder.lastIndexOf("-framerate", first);
  const picture: string | undefined = encoder[first + 1];
  const frameRate: string | undefined = encoder[rate + 1];
  if (first < 0 || rate < 0 || picture === undefined || frameRate === undefined)
    return null;
  const second: number = encoder.indexOf("-i", first + 2);
  const cut: number = encoder.lastIndexOf("-t");
  return {
    picture,
    frameRate,
    soundtrack: second < 0 ? null : (encoder[second + 1] ?? null),
    seconds: cut < 0 ? null : (encoder[cut + 1] ?? null),
  };
}

interface IRunDeliveryReferenceDecodeResult {
  video: IAutoMovieDeliveryContentAudit.IStream;
  audio: IAutoMovieDeliveryContentAudit.IStream;
}

interface IReadEncoderInputsResult {
  picture: string;
  frameRate: string;
  soundtrack: string | null;
  seconds: string | null;
}
