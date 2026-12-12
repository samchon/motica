import { AutoMovieEnginePicture } from "@automovie/engine";
import type {
  AutoMovieGuidePass,
  IAutoMovieControlRecord,
} from "@automovie/interface";

import { guidePassFramePattern } from "../capture-guides/guidePassFramePattern";
import { controlConvention } from "../encoded-media/controlConvention";
import type { IControlChannelWriter } from "./IControlChannelWriter";
import { readSha256Hex } from "./readSha256Hex";

/**
 * The channels written, in pass order, each with its convention, its input
 * pattern, its frames and its sequence digest.
 *
 * The `mask` pass's convention is taken from the palette the first mask frame
 * reported, or the positional ramp when none was written.
 */
export function finishControlChannels(
  writer: IControlChannelWriter,
): IAutoMovieControlRecord.IChannel[] {
  return writer.passes.map(
    (
      pass: Exclude<AutoMovieGuidePass, "beauty">,
      slot: number,
    ): IAutoMovieControlRecord.IChannel => {
      const frames: IAutoMovieControlRecord.IFrame[] = writer.frames[slot]!;

      // The sequence digest hashes the frame digests as text lines, so a
      // reader recomputes it from the record alone.
      const lines: string = frames
        .map(
          (frame: IAutoMovieControlRecord.IFrame): string =>
            `${frame.sha256}\n`,
        )
        .join("");
      return {
        pass,
        convention: controlConvention(pass, writer.mask ?? null, {
          depth: writer.depth,
          pose: writer.pose,
        }),
        inputPattern: guidePassFramePattern(pass),
        frameCount: frames.length,
        sequenceSha256: readSha256Hex(
          AutoMovieEnginePicture.digestAutoMovieBytes(
            new TextEncoder().encode(lines),
          ),
        ),
        frames,
      };
    },
  );
}
