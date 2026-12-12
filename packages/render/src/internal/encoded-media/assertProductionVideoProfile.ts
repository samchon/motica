import { AutoMovieEngineProduction } from "@automovie/engine";
import type {
  IAutoMovieAssertProductionVideoProfileProps,
  IAutoMovieProductionFrameRate,
  IAutoMovieProductionVideoProbe,
  IAutoMovieProductionVideoProfile,
} from "@automovie/interface";

/**
 * Refuse every presentation, timing or color fact of a probed H.264-in-MP4
 * video that differs from its delivery profile.
 *
 * The file must be MP4 with H.264, the profile's major brand and every required
 * compatible brand, the profile raster as coded size and as 16.16 track display
 * size, and the unity track matrix. Its samples must share one positive
 * constant duration, run at exactly the profile's frame rate and stamp decode
 * and composition times from zero to the last sample's slot, their durations
 * must sum to the media duration, and both runtimes, media and movie, must
 * equal the reported runtime. Pixels must be square, the
 * `nclx` color box must declare the profile's sRGB code points, and the edit
 * list must be empty or one full-length edit starting at media time zero. The
 * first difference throws an `Error` whose message starts with
 * `unsupported-video-profile.<field>` and names the expected and observed
 * values.
 */
export function assertProductionVideoProfile(
  props: IAutoMovieAssertProductionVideoProfileProps,
): void {
  const expected: IAutoMovieProductionVideoProfile = props.expected;
  const actual: IAutoMovieProductionVideoProbe = props.actual;
  const clockValid: boolean =
    actual.samples.timescale > 0 && actual.samples.duration > 0;
  const actualRate: IAutoMovieProductionFrameRate = {
    numerator: actual.samples.timescale,
    denominator: actual.samples.duration,
  };
  const lastSampleTime: number =
    (actual.samples.count - 1) * actual.samples.duration;
  const comparisons: Array<[string, unknown, unknown]> = [
    ["container", "mp4", actual.container],
    ["codec", "h264", actual.codec],
    ["brands.major", expected.brands.major, actual.brands.major],
    ["coded.width", expected.width, actual.coded.width],
    ["coded.height", expected.height, actual.coded.height],
    [
      "trackDisplay.width16_16",
      expected.width * 65_536,
      actual.trackDisplay.width16_16,
    ],
    [
      "trackDisplay.height16_16",
      expected.height * 65_536,
      actual.trackDisplay.height16_16,
    ],
    [
      "trackMatrix",
      JSON.stringify(expected.trackMatrix),
      JSON.stringify(actual.trackMatrix),
    ],
    ["samples.duration", true, actual.samples.duration > 0],
    ["samples.timescale", true, actual.samples.timescale > 0],
    [
      "frameRate",
      true,
      clockValid &&
        AutoMovieEngineProduction.equalProductionFrameRates(
          expected.frameRate,
          actualRate,
        ) &&
        AutoMovieEngineProduction.equalProductionFrameRates(
          actual.frameRate,
          actualRate,
        ),
    ],
    ["samples.firstDts", 0, actual.samples.firstDts],
    ["samples.lastDts", lastSampleTime, actual.samples.lastDts],
    ["samples.firstCts", 0, actual.samples.firstCts],
    ["samples.lastCts", lastSampleTime, actual.samples.lastCts],
    [
      "presentation.movieTimescale",
      true,
      actual.presentation.movieTimescale > 0,
    ],
    [
      "presentation.mediaTimescale",
      actual.samples.timescale,
      actual.presentation.mediaTimescale,
    ],
    [
      "presentation.mediaDuration",
      actual.samples.count * actual.samples.duration,
      actual.presentation.mediaDuration,
    ],
    [
      "runtimeSeconds.media",
      actual.presentation.mediaDuration / actual.presentation.mediaTimescale,
      actual.runtimeSeconds,
    ],
    [
      "runtimeSeconds.movie",
      actual.presentation.movieDuration / actual.presentation.movieTimescale,
      actual.runtimeSeconds,
    ],
    ["color.container.kind", "nclx", actual.color.container.kind],
    ["color.resolved.kind", "srgb", actual.color.resolved.kind],
  ];
  for (const brand of expected.brands.requiredCompatible)
    comparisons.push([
      `brands.compatible.${brand}`,
      true,
      actual.brands.compatible.includes(brand),
    ]);
  if (actual.pixelAspect.kind === "explicit")
    comparisons.push([
      "pixelAspect",
      actual.pixelAspect.hSpacing,
      actual.pixelAspect.vSpacing,
    ]);
  if (actual.color.container.kind === "nclx") {
    comparisons.push(
      [
        "color.primaries",
        expected.color.primaries,
        actual.color.container.primaries,
      ],
      [
        "color.transfer",
        expected.color.transfer,
        actual.color.container.transfer,
      ],
      ["color.matrix", expected.color.matrix, actual.color.container.matrix],
      [
        "color.fullRange",
        expected.color.fullRange,
        actual.color.container.fullRange,
      ],
    );
  }
  const edits: IAutoMovieProductionVideoProbe["presentation"]["edits"] =
    actual.presentation.edits;
  if (
    edits.length > 1 ||
    !edits.every(
      (edit: IAutoMovieProductionVideoProbe.IPresentationEdit): boolean =>
        edit.mediaTime === 0 &&
        edit.mediaRateInteger === 1 &&
        edit.mediaRateFraction === 0 &&
        edit.segmentDuration === actual.presentation.movieDuration,
    )
  )
    comparisons.push([
      "presentation.edits",
      "none or one full zero-start edit",
      JSON.stringify(edits),
    ]);
  const mismatch: [string, unknown, unknown] | undefined = comparisons.find(
    ([, wanted, observed]: [string, unknown, unknown]): boolean =>
      wanted !== observed,
  );
  if (mismatch !== undefined)
    throw new Error(
      `unsupported-video-profile.${mismatch[0]}: expected ${String(mismatch[1])}, observed ${String(mismatch[2])}.`,
    );
}
