import type { IAutoMovieDeliveryContentAudit } from "@automovie/interface";

import { planDeliveryInput } from "./planDeliveryInput";

/**
 * Plans a read-only FFmpeg pass over the primary decoded video stream.
 *
 * The native freeze detector starts early so a freeze extending to EOF can
 * qualify after the last frame's duration is included. The audit decides the
 * final minimum duration and removes detector intervals containing one frame.
 *
 * The same plan measures the encoder's own image-sequence input when given the
 * input options the encoder used, such as its `-framerate`.
 *
 * @param path The delivery file, or the encoder's input pattern, to decode.
 * @param frameRate The commissioned rational delivery frame rate.
 * @param thresholds The delivery audit's detector settings.
 * @param inputOptions Demuxer options placed before the input, empty for a
 *   delivery file.
 * @returns Arguments for a shell-free invocation with evidence on stderr.
 */
export function planDeliveryDecode(
  path: string,
  frameRate: IAutoMovieDeliveryContentAudit.Ratio,
  thresholds: IAutoMovieDeliveryContentAudit.IThresholds,
  inputOptions: readonly string[] = [],
): string[] {
  const [frames, seconds]: IAutoMovieDeliveryContentAudit.Ratio = frameRate;
  const {
    minimumDuration,
    maximumMeanDifference,
  }: IAutoMovieDeliveryContentAudit.IThresholds["frozen"] = thresholds.frozen;
  const freezeSeconds: number =
    (minimumDuration.ticks * minimumDuration.timeBase[0]) /
    minimumDuration.timeBase[1];
  const detectorMicroseconds: number = Math.max(
    0,
    Math.floor((freezeSeconds - seconds / frames) * 1_000_000) - 1,
  );

  return [
    ...planDeliveryInput(path, inputOptions),
    "-map",
    "0:v:0",
    "-an",
    "-vf",
    [
      "showinfo=checksum=0",
      "blackdetect=d=0:" +
        "pic_th=" +
        thresholds.black.minimumPictureRatio +
        ":pix_th=" +
        thresholds.black.maximumPixelThreshold,
      "freezedetect=n=" +
        maximumMeanDifference +
        ":d=" +
        detectorMicroseconds +
        "us",
      "metadata=mode=print",
    ].join(","),
    "-fps_mode",
    "passthrough",
    "-f",
    "null",
    "-",
  ];
}
