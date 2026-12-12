import type { IAutoMovieDeliveryContentAudit } from "@automovie/interface";

import type { IDeliveryAudioTiming } from "./IDeliveryAudioTiming";
import type { createDeliveryAudioScan } from "./createDeliveryAudioScan";

/**
 * Accumulates exact decoded coverage from FFmpeg's audio frame log.
 *
 * The decoder returns whole codec frames, so the last one can extend past the
 * presentation the container records. Samples beyond that end, all within the
 * final decoded frame, are codec padding: they leave the stream's coverage and
 * content and are reported as trailing padding. A longer overrun is kept, so
 * the audit still sees the real duration.
 *
 * @returns A line consumer, the first decoded frame format and a completion
 *   operation that reconciles timing with the PCM byte stream and the
 *   container.
 */
export function createDeliveryAudioLog() {
  let format: IAudioFormat | undefined;
  let firstPts: number = 0;
  let nextPts: number = 0;
  let frames: number = 0;
  let sampleFrames: number = 0;
  let lastSamples: number = 0;
  let malformed: boolean = false;
  let continuous: boolean = true;

  return {
    push(line: string): void {
      const output: string | undefined =
        /^\[Parsed_ashowinfo_\d+ @ [^\]]+\]\s+(n:.*)$/u.exec(line)?.[1];
      if (output === undefined) return;
      const row: RegExpExecArray | null =
        /^n:(\d+)\s+pts:(-?\d+)\s+pts_time:\S+\s+fmt:flt\s+channels:(\d+)\s+chlayout:.*?\s+rate:(\d+)\s+nb_samples:(\d+)\s/u.exec(
          output,
        );
      const index: number = Number(row?.[1]);
      const pts: number = Number(row?.[2]);
      const channels: number = Number(row?.[3]);
      const sampleRate: number = Number(row?.[4]);
      const samples: number = Number(row?.[5]);
      if (
        ![
          index,
          pts,
          channels,
          sampleRate,
          samples,
          pts + samples,
          sampleFrames + samples,
        ].every(Number.isSafeInteger) ||
        channels < 1 ||
        sampleRate < 1 ||
        samples < 1
      ) {
        malformed = true;
        return;
      }
      if (format === undefined) {
        format = { channels, sampleRate };
        firstPts = pts;
        nextPts = pts;
      } else if (
        format.channels !== channels ||
        format.sampleRate !== sampleRate
      )
        malformed = true;

      continuous &&= index === frames && pts === nextPts;
      frames++;
      sampleFrames += samples;
      lastSamples = samples;
      nextPts = pts + samples;
    },
    format: (): IAudioFormat | undefined => format,
    finish(
      index: number,
      pcm: PcmEvidence,
      presented: IDeliveryAudioTiming | undefined,
    ): IAutoMovieDeliveryContentAudit.IStream {
      if (malformed || format === undefined)
        return {
          success: false,
          type: "uncovered",
          reason: "Incomplete or invalid audio frame evidence",
        };
      if (!pcm.valid || pcm.sampleFrames !== sampleFrames)
        return {
          success: false,
          type: "uncovered",
          reason: "Decoded audio samples and frame evidence do not agree",
        };
      const sampleRate: number = format.sampleRate;
      if (presented !== undefined && presented.timescale !== sampleRate)
        return {
          success: false,
          type: "uncovered",
          reason: "The container and decoded audio clocks differ",
        };
      const overrun: number =
        presented === undefined ? 0 : sampleFrames - presented.duration;
      const padding: number =
        overrun > 0 && overrun < lastSamples ? overrun : 0;
      function timestamp(ticks: number): IAutoMovieDeliveryContentAudit.ITimestamp {
        return {
          ticks,
          timeBase: [1, sampleRate],
        };
      }
      return {
        success: true,
        index,
        start: timestamp(firstPts),
        end: timestamp(nextPts - padding),
        sampleRate,
        continuous,
        ...(padding === 0 ? {} : { trailingPadding: padding }),
        ...(pcm.loudness === undefined ? {} : { loudness: pcm.loudness }),
        observations:
          continuous && overrun < lastSamples
            ? pcm.silent.map(
                (range): IAutoMovieDeliveryContentAudit.IObservation => ({
                  detector: "silence",
                  start: timestamp(firstPts + range.start),
                  end:
                    range.end === null ? null : timestamp(firstPts + range.end),
                }),
              )
            : [],
      };
    },
  };
}
type PcmEvidence = ReturnType<
  ReturnType<typeof createDeliveryAudioScan>["finish"]
>;

/**
 * The decoded sample rate and interleaved channel count.
 */
interface IAudioFormat {
  sampleRate: number;
  channels: number;
}
