import type { IAutoMovieProductionVideoProfile } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { writeDeliveryMp4Header } from "../../test/cli/writeDeliveryMp4Header";
import type { IMp4File } from "./IMp4File";
import type { IAutoMovieCliDeliveryProbe } from "../../../delivery/IAutoMovieCliDeliveryProbe";
import { readMp4DeliveryProbe } from "./readMp4DeliveryProbe";

const SRGB: IAutoMovieProductionVideoProfile["color"] = {
  primaries: 1,
  transfer: 13,
  matrix: 1,
  fullRange: true,
};

describe("readMp4DeliveryProbe", () => {
  test("reads picture timing, coded raster and container colour from separate boxes", () => {
    const fileType: Buffer = Buffer.from("69736f6d0000020069736f6d61766331", "hex");
    const result: IAutoMovieCliDeliveryProbe = readMp4DeliveryProbe(
      { fileType, movie: movie(video("avc1")) },
      SRGB,
    );
    assert.equal(result.audio, null);
    assert.deepEqual(result.video.brands, {
      major: "isom",
      compatible: ["isom", "avc1"],
    });
    assert.deepEqual(result.video.coded, { width: 1280, height: 720 });
    assert.deepEqual(result.video.trackDisplay, {
      width16_16: 125_829_120,
      height16_16: 70_778_880,
    });
    assert.deepEqual(result.video.pixelAspect, {
      kind: "explicit",
      hSpacing: 8,
      vSpacing: 9,
    });
    assert.deepEqual(result.video.frameRate, { numerator: 24_000, denominator: 1001 });
    assert.equal(result.video.samples.count, 2);
    assert.deepEqual(result.video.presentation, {
      movieTimescale: 1000,
      mediaTimescale: 24_000,
      movieDuration: 83,
      mediaDuration: 2002,
      edits: [],
    });
    assert.deepEqual(result.video.color, {
      container: { kind: "nclx", primaries: 1, transfer: 13, matrix: 1, fullRange: true },
      resolved: { kind: "srgb", source: "container" },
    });
  });

  test("refuses a missing movie, ambiguous video tracks and a foreign sample entry", () => {
    const named: Buffer = video("avc1");
    const cases: readonly [Buffer | undefined, RegExp][] = [
      [undefined, /no moov box/u],
      [movie(), /0 video tracks/u],
      [movie(named, named), /2 video tracks/u],
      [movie(video("hev1")), /video sample entry is hev1/u],
    ];
    for (const [metadata, reason] of cases)
      assert.throws(
        () => readMp4DeliveryProbe({ fileType: undefined, movie: metadata }, SRGB),
        reason,
      );
  });
});

describe("readMp4DeliveryProbe of a written header", () => {
  // 241 frames at 24 fps on one 24-tick movie and track clock.
  const clip = {
    timescale: 24,
    frames: 241,
    delta: 1,
    movieDuration: 241,
    width: 64,
    height: 48,
    colour: SRGB,
  };

  test("reads every picture fact of a conforming file from its own boxes", () => {
    const conforming: IAutoMovieCliDeliveryProbe = readMp4DeliveryProbe(
      split(writeDeliveryMp4Header({ movieTimescale: 24, video: clip })),
      SRGB,
    );
    assert.deepEqual(conforming.video, {
      kind: "video",
      container: "mp4",
      codec: "h264",
      runtimeSeconds: 241 / 24,
      frameRate: { numerator: 24, denominator: 1 },
      brands: { major: "isom", compatible: ["isom", "iso2", "avc1", "mp41"] },
      coded: { width: 64, height: 48 },
      trackDisplay: { width16_16: 64 * 65_536, height16_16: 48 * 65_536 },
      trackMatrix: [65_536, 0, 0, 0, 65_536, 0, 0, 0, 1_073_741_824],
      pixelAspect: { kind: "implicit-square" },
      presentation: { movieTimescale: 24, mediaTimescale: 24, movieDuration: 241, mediaDuration: 241, edits: [] },
      samples: { count: 241, duration: 1, timescale: 24, firstDts: 0, lastDts: 240, firstCts: 0, lastCts: 240 },
      color: {
        container: { kind: "nclx", ...SRGB },
        resolved: { kind: "srgb", source: "container" },
      },
    });
    assert.equal(conforming.audio, null);
  });

  test("reads an absent colour, a stored matrix, an edit, composition offsets and an explicit pixel aspect", () => {
    const probe = (bytes: Buffer): IAutoMovieCliDeliveryProbe =>
      readMp4DeliveryProbe(split(bytes), SRGB);
    const absent: IAutoMovieCliDeliveryProbe = probe(
      writeDeliveryMp4Header({ movieTimescale: 24, video: { ...clip, colour: undefined } }),
    );
    assert.deepEqual(absent.video.color, { container: { kind: "absent" }, resolved: { kind: "absent" } });
    // A 90-degree rotation.
    const rotation: number[] = [0, 65_536, 0, -65_536, 0, 0, 0, 0, 1_073_741_824];
    const rotated: IAutoMovieCliDeliveryProbe = probe(
      writeDeliveryMp4Header({ movieTimescale: 24, video: { ...clip, matrix: rotation } }),
    );
    assert.deepEqual([...rotated.video.trackMatrix], rotation);
    const edited: IAutoMovieCliDeliveryProbe = probe(
      writeDeliveryMp4Header({ movieTimescale: 24, video: { ...clip, edit: { segment: 241, mediaTime: 1024 } } }),
    );
    assert.deepEqual(edited.video.presentation.edits, [
      { segmentDuration: 241, mediaTime: 1024, mediaRateInteger: 1, mediaRateFraction: 0 },
    ]);
    const delayed: IAutoMovieCliDeliveryProbe = probe(
      writeDeliveryMp4Header({
        movieTimescale: 24,
        video: { ...clip, aspect: [1, 1], offsets: Array.from({ length: 241 }, (): number => 1) },
      }),
    );
    assert.deepEqual(
      [delayed.video.samples.firstCts, delayed.video.samples.lastCts, delayed.video.pixelAspect],
      [1, 241, { kind: "explicit", hSpacing: 1, vSpacing: 1 }],
    );
  });

  test("reads an AAC-LC stereo track with its priming edit", () => {
    const sound: IAutoMovieCliDeliveryProbe = readMp4DeliveryProbe(
      split(
        writeDeliveryMp4Header({
          movieTimescale: 24,
          video: clip,
          timescale: 48_000,
          samples: [[472, 1024]],
          edit: { segment: 241, mediaTime: 1024 },
          aac: { objectType: 2, sampleRate: 48_000, channels: 2 },
        }),
      ),
      SRGB,
    );
    assert.deepEqual(sound.audio, {
      kind: "audio",
      container: "mp4",
      codec: "mp4a.40.2",
      runtimeSeconds: 241 / 24,
      channels: 2,
      sampleRate: 48_000,
      sampleCount: 472,
      primingSamples: 1024,
      timebase: {
        movieTimescale: 24,
        mediaTimescale: 48_000,
        movieDuration: 241,
        mediaDuration: 472 * 1024,
        edits: [{ segmentDuration: 241, mediaTime: 1024, mediaRateInteger: 1, mediaRateFraction: 0 }],
      },
      sampleEntry: { codec: "mp4a", audioObjectType: 2, sampleRate: 48_000, channelCount: 2 },
    });
  });
});

/** Split a written `ftyp` + `moov` file into the payloads `readMp4File` returns. */
function split(bytes: Buffer): IMp4File {
  const fileTypeSize: number = bytes.readUInt32BE(0);
  const movieSize: number = bytes.readUInt32BE(fileTypeSize);
  assert.equal(bytes.toString("latin1", 4, 8), "ftyp");
  assert.equal(bytes.toString("latin1", fileTypeSize + 4, fileTypeSize + 8), "moov");
  return {
    fileType: bytes.subarray(8, fileTypeSize),
    movie: bytes.subarray(fileTypeSize + 8, fileTypeSize + movieSize),
  };
}

function movie(...tracks: Buffer[]): Buffer {
  return Buffer.concat([boxed("mvhd", clock(1000, 83)), ...tracks]);
}

function clock(timescale: number, duration: number): Buffer {
  const data: Buffer = Buffer.alloc(20);
  data.writeUInt32BE(timescale, 12);
  data.writeUInt32BE(duration, 16);
  return data;
}

function video(sampleType: string): Buffer {
  const track: Buffer = Buffer.alloc(84);
  track.writeUInt32BE(83, 20);
  track.writeInt32BE(65_536, 40);
  track.writeInt32BE(65_536, 56);
  track.writeInt32BE(1_073_741_824, 72);
  track.writeUInt32BE(1920 << 16, 76);
  track.writeUInt32BE(1080 << 16, 80);

  const sample: Buffer = Buffer.alloc(78);
  sample.writeUInt16BE(1280, 24);
  sample.writeUInt16BE(720, 26);
  const description: Buffer = boxed(
    "stsd",
    Buffer.concat([
      Buffer.from("0000000000000001", "hex"),
      boxed(
        sampleType,
        Buffer.concat([
          sample,
          boxed("pasp", Buffer.from("0000000800000009", "hex")),
          boxed("colr", Buffer.from("6e636c780001000d000180", "hex")),
        ]),
      ),
    ]),
  );
  const timing: Buffer = boxed(
    "stts",
    Buffer.from("000000000000000100000002000003e9", "hex"),
  );
  const media: Buffer = boxed(
    "mdia",
    Buffer.concat([
      boxed("mdhd", clock(24_000, 2002)),
      boxed("hdlr", Buffer.from("000000000000000076696465", "hex")),
      boxed("minf", boxed("stbl", Buffer.concat([description, timing]))),
    ]),
  );
  return boxed("trak", Buffer.concat([boxed("tkhd", track), media]));
}

function boxed(type: string, bytes: Buffer): Buffer {
  const header: Buffer = Buffer.alloc(8);
  header.writeUInt32BE(header.length + bytes.length, 0);
  header.write(type, 4, "ascii");
  return Buffer.concat([header, bytes]);
}
