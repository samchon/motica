import type {
  IAutoMovieDrawnPicture,
  IAutoMovieDrawnVideoResult,
  IAutoMovieInspectionView,
  IAutoMovieInspectionViewError,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
  IAutoMovieVideoEncodingPlan,
} from "@automovie/interface";

import type { IAutoMovieRenderDrawnVideoProps } from "../../draw/IAutoMovieRenderDrawnVideoProps";
import type { IAutoMovieRenderPreviewProps } from "../../draw/IAutoMovieRenderPreviewProps";
import { readInspectionView } from "../inspection-identity/readInspectionView";
import { hashRasterImage } from "../raster-processing/hashRasterImage";
import { MAXIMUM_FRAMES } from "./MAXIMUM_FRAMES";
import { planVideoRawPipeEncoding } from "./planVideoRawPipeEncoding";
import { refuseVideoEncoding } from "./refuseVideoEncoding";
import { videoBackendFailure } from "./videoBackendFailure";

/**
 * Stream a review view using an independent source and presentation clock.
 *
 * Sample at `from + index / fps` while the instant lies before `to`. Give
 * the encoder each picture once at `fps * slowMotion` with no soundtrack.
 * Invoke no delivery checks or publication steps. On failure, release the
 * encoder before returning the draw or encode error to the host.
 */
export async function renderPreview(
  props: IAutoMovieRenderPreviewProps,
): Promise<IAutoMovieResult<IAutoMovieDrawnVideoResult, IAutoMovieInspectionViewError | IAutoMovieVideoEncodingError, null>> {
  const { from, to, fps, slowMotion, width, height }: IAutoMovieRenderPreviewProps =
    props;
  if (from < 0 || to <= from || to > props.session.subject.durationSeconds)
    return refuseVideoEncoding(
      "preview-range", "$input", { from, to },
      "An increasing interval within the subject's duration.",
      "The preview interval must lie within the subject's duration",
      "Choose a source interval within the subject's duration.",
    );
  if (fps <= 0 || slowMotion <= 0 || slowMotion > 1)
    return refuseVideoEncoding(
      "frame-rate", "$input", { fps, slowMotion },
      "A positive frame rate and a playback speed above zero and at most one.",
      "A preview requires a positive frame rate and speed in (0, 1]",
      "Adjust the frame rate or playback speed.",
    );

  const last: number = Math.ceil((to - from) * fps) - 1;
  const count: number = from + last / fps < to ? last + 1 : last;
  if (count < 1 || count > MAXIMUM_FRAMES)
    return refuseVideoEncoding(
      "clock", "$input", { from, to, fps, frameCount: count },
      `A preview containing 1 to ${MAXIMUM_FRAMES} frames.`,
      `A preview requires between 1 and ${MAXIMUM_FRAMES} frames`,
      "Adjust the interval or frame rate.",
    );
  const playback: number = fps * slowMotion;
  const planned = planVideoRawPipeEncoding({
    spec: { ...props.spec, frameFormat: { fps: playback, width, height } },
    durationSeconds: count / playback,
    frameDir: "",
    outputPath: props.outputPath,
    audio: null,
  });
  if (!planned.success) return planned;
  const plan: IAutoMovieVideoEncodingPlan = planned.value;
  const reading = readInspectionView(props.view);
  if (!reading.success) return reading;
  const view: IAutoMovieInspectionView = reading.value;
  const times: number[] = Array.from(
    { length: plan.frameCount },
    (_: unknown, index: number): number => from + index / fps,
  );
  const steadyFit: boolean = view.type === "named" && !view.follow;
  const clock: string = steadyFit ? `${from}/${fps}/${count}` : "";
  let encoder: IAutoMovieRenderDrawnVideoProps.IStreamEncoderSession | undefined;
  let kind: "draw" | "encode" = "encode";
  let path: string = "$input.streamEncode.begin";
  let filmTime: number | undefined;
  const frames: IAutoMovieDrawnVideoResult["frames"] = [];
  try {
    encoder = await props.streamEncode.begin(plan.args, {
      width,
      height,
      frameCount: plan.frameCount,
      frameRate: plan.frameRate,
      transparent: false,
    });
    for (const [index, seconds] of times.entries()) {
      kind = "draw";
      path = "$input.session.draw";
      filmTime = seconds;
      const { picture }: Pick<IAutoMovieDrawnPicture, "picture"> = await props.session.draw(
        {
          seconds,
          view: props.view,
          request: props.request,
          width,
          height,
          frame: steadyFit ? (index === 0 ? times : []) : [seconds],
          ...(steadyFit && {
            framing: { type: index === 0 ? "prepare" : "reuse", clock },
          }),
          scale: 1,
          ...(props.overlay
            ? { drawInspectionDiagnostics: true, witnessWindow: {
                start: index === 0 ? from : from + (index - 0.5) / fps,
                end: index === times.length - 1 ? to : from + (index + 0.5) / fps,
              } }
            : { omitInspectionDiagnostics: true }),
        },
        `Preview frame ${index} at ${seconds} s`,
      );
      kind = "encode";
      path = "$input.streamEncode.writeFrame";
      await encoder.writeFrame({
        rgba: new Uint8Array(
          picture.pixels.buffer,
          picture.pixels.byteOffset,
          picture.pixels.byteLength,
        ),
      });
      frames.push({
        index,
        seconds,
        file: props.outputPath,
        hash: hashRasterImage(picture),
      });
    }
    path = "$input.streamEncode.end";
    filmTime = undefined;
    await encoder.end({ frames });
  } catch (cause: unknown) {
    const errors: IAutoMovieVideoEncodingError[] = [
      videoBackendFailure(kind, path, cause, filmTime),
    ];
    try {
      await encoder?.abort();
    } catch (abort: unknown) {
      errors.push(videoBackendFailure("cleanup", "$input.streamEncode.abort", abort));
    }
    return { success: false, value: null, errors };
  }
  return { success: true, value: { frames, args: plan.args, frameRate: plan.frameRate } };
}
