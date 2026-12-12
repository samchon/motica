import type {
  IAutoMovieDeliveryContentAudit,
  IAutoMovieLoudnessMeter,
} from "@automovie/interface";

/**
 * Measures silence at exact sample frame boundaries in f32le PCM. Every channel
 * must be within the amplitude limit. Separate pipe chunks can split a float or
 * an interleaved sample frame. Sample frames from the presented count on are
 * counted for coverage but not measured, and an interval still open there ends
 * with the stream.
 *
 * When a loudness meter is supplied, the presented samples also feed it, so the
 * decoded delivery's loudness and true peak exclude codec padding. The meter
 * measures 48 kHz mono or stereo; other formats are not measured.
 *
 * @param format Decoded sample rate and interleaved channel count.
 * @param settings Maximum normalized amplitude and minimum qualifying duration.
 * @param presented Sample frames the container presents, after which decoded
 *   samples are padding.
 * @param meter Creates the render's BS.1770-5 meter for the channel count, when
 *   loudness is measured.
 * @returns A byte stream consumer and its complete sample, interval and
 *   loudness evidence.
 */
export function createDeliveryAudioScan(
  format: ICreateDeliveryAudioScanFormat,
  settings: IAutoMovieDeliveryContentAudit.IThresholds["silence"],
  presented: number,
  meter?: (channels: 1 | 2) => IAutoMovieLoudnessMeter,
) {
  const floatBytes: number = 4;
  const carry: Buffer = Buffer.alloc(floatBytes);
  let carryLength: number = 0;
  let sampleFrames: number = 0;
  let channel: number = 0;
  let quiet: boolean = true;
  let quietStart: number | undefined;
  const silent: ISampleRange[] = [];

  const {
    maximumAmplitude,
    minimumDuration,
  }: IAutoMovieDeliveryContentAudit.IThresholds["silence"] = settings;
  const [seconds, timeTicks]: typeof minimumDuration.timeBase =
    minimumDuration.timeBase;
  // The frame log decoder admits the format's channels and rate; the exact
  // tick arithmetic below needs whole thresholds and a whole presented span.
  if (
    ![seconds, timeTicks, presented].every(
      (value) => Number.isSafeInteger(value) && value > 0,
    ) ||
    !Number.isSafeInteger(minimumDuration.ticks) ||
    minimumDuration.ticks < 0 ||
    maximumAmplitude < 0 ||
    maximumAmplitude > 1
  )
    throw new Error("Invalid presented audio span or silence thresholds");

  const ticks: bigint = BigInt(timeTicks);
  const rate: bigint = BigInt(format.sampleRate);
  const minimumSamples: number = Number(
    (BigInt(minimumDuration.ticks) * BigInt(seconds) * rate + ticks - 1n) /
      ticks,
  );

  // Presented samples reach the meter in batches of whole frames.
  const loudness: IAutoMovieLoudnessMeter | undefined =
    meter !== undefined &&
    format.sampleRate === 48_000 &&
    (format.channels === 1 || format.channels === 2)
      ? meter(format.channels)
      : undefined;
  const batch: Float32Array = new Float32Array(4096 * format.channels);
  let batched: number = 0;

  function flush(end: number | null): void {
    if (
      quietStart !== undefined &&
      Math.min(sampleFrames, presented) - quietStart >= minimumSamples
    )
      silent.push({ start: quietStart, end });
    quietStart = undefined;
  }
  function take(sample: number): void {
    quiet &&= Math.abs(sample) <= maximumAmplitude;
    if (loudness !== undefined && sampleFrames < presented) {
      batch[batched++] = sample;
      if (batched === batch.length) {
        loudness.push(batch);
        batched = 0;
      }
    }
    if (++channel !== format.channels) return;
    if (sampleFrames < presented) {
      if (quiet) quietStart ??= sampleFrames;
      else flush(sampleFrames);
    }
    sampleFrames++;
    channel = 0;
    quiet = true;
  }

  return {
    push(chunk: Buffer): void {
      let offset: number = 0;
      if (carryLength > 0) {
        offset = Math.min(floatBytes - carryLength, chunk.length);
        chunk.copy(carry, carryLength, 0, offset);
        carryLength += offset;
        if (carryLength !== floatBytes) return;
        take(carry.readFloatLE(0));
      }
      for (; offset + floatBytes <= chunk.length; offset += floatBytes)
        take(chunk.readFloatLE(offset));
      carryLength = chunk.length - offset;
      if (carryLength > 0) chunk.copy(carry, 0, offset);
    },
    finish(): {
      sampleFrames: number;
      valid: boolean;
      silent: ISampleRange[];
      loudness?: Omit<IAutoMovieLoudnessMeter.IMeasurement, "sampleFrames">;
    } {
      flush(null);
      let measured: IAutoMovieLoudnessMeter.IMeasurement | undefined;
      if (loudness !== undefined) {
        loudness.push(batch.subarray(0, batched));
        batched = 0;
        measured = loudness.measure();
      }
      return {
        sampleFrames,
        valid: carryLength === 0 && channel === 0,
        silent,
        ...(measured === undefined
          ? {}
          : {
              loudness: {
                integratedLufs: measured.integratedLufs,
                truePeakDbtp: measured.truePeakDbtp,
              },
            }),
      };
    },
  };
}

/**
 * A qualifying quiet run in sample frames; a null end runs to the stream end.
 */
interface ISampleRange {
  start: number;
  end: number | null;
}

interface ICreateDeliveryAudioScanFormat {
  sampleRate: number;
  channels: number;
}
