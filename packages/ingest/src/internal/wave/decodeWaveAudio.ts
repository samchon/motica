import type { IAutoMovieDecodedProductionAudioAsset } from "@automovie/interface";

import { formatCount } from "../text/formatCount";
import { describeWaveAudioMetadata } from "./describeWaveAudioMetadata";
import { resampleProductionAudio } from "./resampleProductionAudio";

/**
 * Current deterministic source subset accepted by the production decoder.
 */
const SUPPORTED_AUDIO: string =
  'Supported audio assets are RIFF/WAVE ("*.wav") containers carrying 16-bit PCM or 32-bit IEEE float samples, mono front-center or stereo front-left/front-right.';

const WAVE_FORMAT_PCM: number = 0x0001;

const WAVE_FORMAT_FLOAT: number = 0x0003;

const WAVE_FORMAT_EXTENSIBLE: number = 0xfffe;

/**
 * SPEAKER_FRONT_CENTER.
 */
const MONO_MASK: number = 0x0000_0004;

/**
 * SPEAKER_FRONT_LEFT | SPEAKER_FRONT_RIGHT.
 */
const STEREO_MASK: number = 0x0000_0003;

/**
 * SubFormat GUID bytes 2 through 15 shared by every `WAVE_FORMAT_*` GUID.
 */
const SUBFORMAT_TAIL: Uint8Array = Uint8Array.from([
  0x00, 0x00, 0x00, 0x00, 0x10, 0x00, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b,
  0x71,
]);

/**
 * Decode one complete supported RIFF/WAVE file into mono samples at a
 * requested rate.
 *
 * The parser walks the RIFF chunks by id, requires the declared RIFF extent,
 * `nBlockAlign`, and `nAvgBytesPerSec` to agree with the format fields, and
 * refuses a duplicate `fmt ` or `data` chunk, an odd chunk without its pad
 * byte, and terminal bytes too short for a chunk header. An extensible header
 * follows the Microsoft WAVEFORMATEXTENSIBLE contract: "The cbSize member must
 * be at least 22", `wValidBitsPerSample` "can be any value not exceeding the
 * container size", "the channels specified in dwChannelMask must be present in
 * the prescribed order (from least significant bit up)" with
 * SPEAKER_FRONT_LEFT `0x1`, SPEAKER_FRONT_RIGHT `0x2`, and
 * SPEAKER_FRONT_CENTER `0x4`, and "the number of bits set in dwChannelMask
 * should be the same as the number of channels". The SubFormat is admitted
 * only when every byte after its leading 16-bit tag equals the
 * `xxxxxxxx-0000-0010-8000-00aa00389b71` template that Ksmedia.h's
 * `IS_VALID_WAVEFORMATEX_GUID` compares, so a vendor GUID whose low word
 * happens to read as PCM is not decoded as PCM.
 *
 * The supported subset is deliberately narrow: 16-bit PCM in a 16-bit
 * container, 32-bit IEEE float in a 32-bit container, mono front-center, and
 * stereo front-left/front-right. A legal declaration outside it, such as 20
 * valid bits in a 24-bit container or a front-left/front-center pair, is
 * refused as unsupported by field rather than misread as the nearest supported
 * layout. Decoding follows the byte grammar alone; sample values are copied as
 * stored.
 *
 * PCM codes scale by 1/32768, so -32768 reads as exactly -1 and 32767 just
 * under 1. Stereo folds to the mean of its two channels. A source at another
 * rate is converted by band-limited windowed-sinc interpolation with fixed
 * coefficients (`resampleProductionAudio`, after Smith and Gossett, ICASSP
 * 1984) to `round(frames * rate / sourceRate)` samples, which may round to
 * zero for a short source and a low target rate; its low-pass leaves no images
 * when upsampling and folds no alias when downsampling.
 *
 * Buffer size follows source frames and the requested rate ratio; this
 * function imposes no product memory budget, so platform allocation errors may
 * propagate outside the refusal format.
 *
 * @param props.path Asset path, used only in refusal messages.
 * @param props.bytes Complete file bytes; they are only read.
 * @param props.sampleRate Output rate in samples per second; a positive safe
 *   integer.
 * @returns The source facts as declared and new mono samples the caller owns.
 * @throws `Audio asset "<path>" [<reason>] <message>` for a refused field,
 *   where the reason names the field, such as `riff-size`, `block-align`, or
 *   `unsupported-wave-layout`.
 * @see https://learn.microsoft.com/en-us/windows/win32/api/mmreg/ns-mmreg-waveformatextensible
 * @see https://learn.microsoft.com/en-us/windows-hardware/drivers/audio/converting-between-format-tags-and-subformat-guids
 */
export function decodeWaveAudio(
  props: IAutoMovieDecodedProductionAudioAsset.IProps,
): IAutoMovieDecodedProductionAudioAsset {
  if (props.sampleRate <= 0)
    fail(
      props.path,
      "decode-rate",
      `cannot be decoded at ${props.sampleRate} Hz: a decode target rate is a positive whole number of samples per second.`,
    );
  const bytes: Uint8Array = props.bytes;
  if (bytes.byteLength < 12)
    fail(
      props.path,
      "riff-header",
      `is ${formatCount(bytes.byteLength, "byte")}, too short to carry a RIFF/WAVE header. ${SUPPORTED_AUDIO}`,
    );
  const view: DataView = new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  );
  const riff: string = asciiTag(bytes, 0);
  const form: string = asciiTag(bytes, 8);
  if (riff !== "RIFF" || form !== "WAVE")
    fail(
      props.path,
      "riff-form",
      `is not a RIFF/WAVE container: it begins "${riff}" (${leadingHex(bytes)}) and declares form "${form}". ${SUPPORTED_AUDIO}`,
    );
  const declaredRiffBytes: number = view.getUint32(4, true) + 8;
  if (declaredRiffBytes !== bytes.byteLength)
    fail(
      props.path,
      "riff-size",
      `declares a RIFF extent of ${declaredRiffBytes} bytes but contains ${bytes.byteLength} bytes.`,
    );

  let cursor: number = 12;
  let format: IChunk | null = null;
  let data: IChunk | null = null;
  while (cursor < bytes.byteLength) {
    if (cursor + 8 > bytes.byteLength)
      fail(
        props.path,
        "chunk-header",
        `has ${formatCount(bytes.byteLength - cursor, "terminal RIFF byte")} that cannot carry a chunk header.`,
      );
    const id: string = asciiTag(bytes, cursor);
    const size: number = view.getUint32(cursor + 4, true);
    const body: number = cursor + 8;
    const paddedEnd: number = body + size + (size % 2);
    if (paddedEnd > bytes.byteLength)
      fail(
        props.path,
        "chunk-extent",
        `is a truncated RIFF/WAVE container: its "${id}" chunk declares ${formatCount(size, "byte")}${size % 2 === 0 ? "" : " and a pad byte"}, but the file ends ${formatCount(bytes.byteLength - body, "byte")} after the chunk header.`,
      );
    if (id === "fmt ") {
      if (format !== null)
        fail(
          props.path,
          "duplicate-fmt",
          'has more than one RIFF/WAVE "fmt " chunk.',
        );
      format = { offset: body, size };
    } else if (id === "data") {
      if (data !== null)
        fail(
          props.path,
          "duplicate-data",
          'has more than one RIFF/WAVE "data" chunk.',
        );
      data = { offset: body, size };
    }
    cursor = paddedEnd;
  }
  if (format === null)
    return fail(
      props.path,
      "missing-fmt",
      `has no RIFF/WAVE "fmt " chunk. ${SUPPORTED_AUDIO}`,
    );
  if (format.size < 16)
    fail(
      props.path,
      "fmt-size",
      `has a "fmt " chunk of ${formatCount(format.size, "byte")}; a WAVE format chunk is at least 16 bytes.`,
    );

  const declaredTag: number = view.getUint16(format.offset, true);
  const channels: number = view.getUint16(format.offset + 2, true);
  const sourceSampleRate: number = view.getUint32(format.offset + 4, true);
  const averageBytesPerSecond: number = view.getUint32(format.offset + 8, true);
  const blockAlign: number = view.getUint16(format.offset + 12, true);
  const containerBits: number = view.getUint16(format.offset + 14, true);
  const extensible: boolean = declaredTag === WAVE_FORMAT_EXTENSIBLE;
  let sampleTag: number = declaredTag;
  let validBits: number = containerBits;
  let channelMask: number | null = null;
  if (extensible) {
    if (format.size < 18)
      fail(
        props.path,
        "extensible.cbSize",
        `declares an extensible WAVE format in a "fmt " chunk of ${format.size} bytes, which cannot carry cbSize.`,
      );
    const extensionBytes: number = view.getUint16(format.offset + 16, true);
    if (extensionBytes < 22)
      fail(
        props.path,
        "extensible.cbSize",
        `declares extensible cbSize ${extensionBytes}; at least 22 bytes are required.`,
      );
    if (18 + extensionBytes > format.size)
      fail(
        props.path,
        "extensible.truncated",
        `declares ${extensionBytes} extensible bytes but its "fmt " chunk carries only ${format.size - 18}.`,
      );
    validBits = view.getUint16(format.offset + 18, true);
    channelMask = view.getUint32(format.offset + 20, true);
    sampleTag = view.getUint16(format.offset + 24, true);
    const guidBytes: Uint8Array = bytes.subarray(
      format.offset + 24,
      format.offset + 40,
    );
    const subFormatGuid: string = waveGuid(guidBytes);
    if (
      SUBFORMAT_TAIL.some(
        (byte: number, index: number): boolean => guidBytes[index + 2] !== byte,
      )
    )
      fail(
        props.path,
        "unsupported-wave-subformat",
        `carries unsupported extensible SubFormat ${subFormatGuid}. ${SUPPORTED_AUDIO}`,
      );
    if (sampleTag !== WAVE_FORMAT_PCM && sampleTag !== WAVE_FORMAT_FLOAT)
      fail(
        props.path,
        "unsupported-wave-subformat",
        `carries unsupported extensible SubFormat ${subFormatGuid}. ${SUPPORTED_AUDIO}`,
      );
    if (validBits === 0 || validBits > containerBits)
      fail(
        props.path,
        "extensible.valid-bits",
        `declares ${formatCount(validBits, "valid bit")} in a ${containerBits}-bit container.`,
      );
  }

  const float: boolean =
    sampleTag === WAVE_FORMAT_FLOAT && containerBits === 32;
  const pcm: boolean = sampleTag === WAVE_FORMAT_PCM && containerBits === 16;
  if (float === false && pcm === false)
    fail(
      props.path,
      "unsupported-wave-precision",
      `carries WAVE sample format 0x${hex4(sampleTag)} at ${formatCount(containerBits, "bit")} per sample. ${SUPPORTED_AUDIO}`,
    );
  if (validBits !== containerBits)
    fail(
      props.path,
      "unsupported-wave-precision",
      `carries ${formatCount(validBits, "valid bit")} in a ${containerBits}-bit container. ${SUPPORTED_AUDIO}`,
    );
  if (channels !== 1 && channels !== 2)
    fail(
      props.path,
      "unsupported-wave-channels",
      `declares ${channels} channels. ${SUPPORTED_AUDIO}`,
    );
  if (sourceSampleRate === 0)
    fail(
      props.path,
      "sample-rate",
      "declares a sample rate of 0 Hz; a WAV asset states a positive rate.",
    );
  const bytesPerSample: number = containerBits / 8;
  const expectedBlockAlign: number = channels * bytesPerSample;
  if (blockAlign !== expectedBlockAlign)
    fail(
      props.path,
      "block-align",
      `declares nBlockAlign ${blockAlign}, expected ${expectedBlockAlign} for ${formatCount(channels, "channel")} at ${containerBits} bits.`,
    );
  const expectedAverageBytesPerSecond: number = sourceSampleRate * blockAlign;
  if (averageBytesPerSecond !== expectedAverageBytesPerSecond)
    fail(
      props.path,
      "average-bytes-per-second",
      `declares nAvgBytesPerSec ${averageBytesPerSecond}, expected ${expectedAverageBytesPerSecond}.`,
    );

  if (channelMask !== null) {
    if (channelMask === 0)
      fail(
        props.path,
        "unsupported-wave-layout",
        `declares unsupported channel mask ${hex8(channelMask)}. ${SUPPORTED_AUDIO}`,
      );
    const count: number = bitCount(channelMask);
    if (count !== channels)
      fail(
        props.path,
        "wave-channel-mask-count",
        `declares ${formatCount(channels, "channel")} but channel mask ${hex8(channelMask)} names ${count}.`,
      );
    const supportedMask: number = channels === 1 ? MONO_MASK : STEREO_MASK;
    if (channelMask !== supportedMask)
      fail(
        props.path,
        "unsupported-wave-layout",
        `declares unsupported channel mask ${hex8(channelMask)}. ${SUPPORTED_AUDIO}`,
      );
  }
  if (data === null)
    return fail(
      props.path,
      "missing-data",
      `has no RIFF/WAVE "data" chunk. ${SUPPORTED_AUDIO}`,
    );
  if (data.size % blockAlign !== 0)
    fail(
      props.path,
      "data-frame",
      `has a "data" chunk of ${formatCount(data.size, "byte")}, which is not a whole number of ${channels}-channel ${containerBits}-bit sample frames.`,
    );
  const sourceFrames: number = data.size / blockAlign;
  if (sourceFrames === 0)
    fail(
      props.path,
      "empty-data",
      "carries no sample frames; a declared cue asset has to contain the sound it is cued for.",
    );

  const mono: Float32Array = new Float32Array(sourceFrames);
  for (let frame: number = 0; frame < sourceFrames; ++frame) {
    // A mono sample is stored as read, so a float source's -0 stays -0.
    let sum: number = 0;
    let monoSample: number = 0;
    for (let channel: number = 0; channel < channels; ++channel) {
      const at: number =
        data.offset + (frame * channels + channel) * bytesPerSample;
      const sample: number = float
        ? view.getFloat32(at, true)
        : view.getInt16(at, true) / 32_768;
      if (channels === 1) monoSample = sample;
      else sum += sample;
    }
    mono[frame] = channels === 1 ? monoSample : sum / channels;
  }
  const resampling: boolean = sourceSampleRate !== props.sampleRate;
  const samples: Float32Array = resampling
    ? resampleProductionAudio(mono, sourceSampleRate, props.sampleRate)
    : mono;
  return {
    sourceSampleRate,
    sourceChannels: channels,
    sourceFrames,
    durationSeconds: sourceFrames / sourceSampleRate,
    ...describeWaveAudioMetadata(
      sourceSampleRate,
      channels,
      extensible ? "wave-format-extensible" : "wave-format-ex",
      float ? "float-f32le" : "pcm-s16le",
      props.sampleRate,
    ),
    samples,
  };
}

/**
 * One RIFF chunk body: its byte offset in the file and its declared size.
 */
interface IChunk {
  offset: number;
  size: number;
}

/**
 * Throw the decoder's refusal, `Audio asset "<asset>" [<reason>] <message>`.
 */
function fail(asset: string, reason: string, message: string): never {
  throw new Error(`Audio asset "${asset}" [${reason}] ${message}`);
}

function asciiTag(bytes: Uint8Array, offset: number): string {
  let text: string = "";
  for (let index: number = offset; index < offset + 4; ++index) {
    const byte: number = bytes[index]!;
    text += byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : ".";
  }
  return text;
}

function leadingHex(bytes: Uint8Array): string {
  return `0x${hexBytes(bytes, 0, 4)}`;
}

/**
 * Canonical GUID text: the first three fields are little-endian in the file,
 * the last two are byte strings.
 */
function waveGuid(bytes: Uint8Array): string {
  return `${hexBytes(bytes, 3, -1)}-${hexBytes(bytes, 5, 3)}-${hexBytes(bytes, 7, 5)}-${hexBytes(bytes, 8, 10)}-${hexBytes(bytes, 10, 16)}`;
}

/**
 * Hex digits of `bytes[from]` toward `to` (exclusive), in either direction.
 */
function hexBytes(bytes: Uint8Array, from: number, to: number): string {
  const direction: number = to > from ? 1 : -1;
  let text: string = "";
  for (let index: number = from; index !== to; index += direction)
    text += bytes[index]!.toString(16).padStart(2, "0");
  return text;
}

function bitCount(value: number): number {
  let remaining: number = value >>> 0;
  let count: number = 0;
  while (remaining !== 0) {
    count += remaining & 1;
    remaining >>>= 1;
  }
  return count;
}

function hex4(value: number): string {
  return value.toString(16).padStart(4, "0");
}

function hex8(value: number): string {
  return `0x${(value >>> 0).toString(16).padStart(8, "0")}`;
}
