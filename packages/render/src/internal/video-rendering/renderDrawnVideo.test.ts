import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieCaptureSubject,
  IAutoMovieDrawnPass,
  IAutoMovieDrawnVideoResult,
  IAutoMovieFilmSound,
  IAutoMovieProductionSoundEvent,
} from "@automovie/interface";

import type { IAutoMovieRenderDrawnVideoProps } from "../../draw/IAutoMovieRenderDrawnVideoProps";
import { createDialogueReceiptFixture } from "../test/engine/createDialogueReceiptFixture";
import { renderDrawnVideo } from "./renderDrawnVideo";
import { requireVideoValue } from "../test/requireVideoValue";

describe("renderDrawnVideo", (): void => {
  /** A 4 fps, half-second subject: two frames at exact binary seconds. */
  const SUBJECT: IAutoMovieCaptureSubject = {
    name: "clip",
    durationSeconds: 0.5,
    fps: 4,
    width: 2,
    height: 2,
    views: ["film"],
    drawables: [],
    marks: [],
  };

  /** The PNG signature every written frame starts with. */
  const PNG_SIGNATURE: number[] = [137, 80, 78, 71, 13, 10, 26, 10];

  /** Byte offset of the IHDR colour type: 8 signature, 8 chunk head, 9 fields. */
  const COLOUR_TYPE_OFFSET: number = 25;

  interface IHost {
    events: string[];
    files: Map<string, Uint8Array>;
    props: IAutoMovieRenderDrawnVideoProps;
  }

  /**
   * An in-memory session and file host that logs every effect; the session
   * refuses the frame at `refuse` seconds when given.
   */
  function host(
    subject: IAutoMovieCaptureSubject,
    overrides: Partial<IAutoMovieRenderDrawnVideoProps>,
    refuse?: number,
  ): IHost {
    const events: string[] = [];
    const files: Map<string, Uint8Array> = new Map();
    const props: IAutoMovieRenderDrawnVideoProps = {
      session: {
        subject,
        frame: async (
          seconds: number,
          passes: readonly string[],
          inspectionDiagnostics?: unknown,
          background?: unknown,
          diagnosticPass?: unknown,
        ): Promise<IAutoMovieDrawnPass[]> => {
          events.push(
            `frame ${seconds} ${passes.join(",")} ${inspectionDiagnostics} ${background} ${diagnosticPass}`,
          );
          if (seconds === refuse) throw new Error("frame refused");
          return [
            {
              pass: "beauty",
              picture: {
                width: 2,
                height: 2,
                pixels: new Uint8ClampedArray([
                  255, 0, 0, 128, 0, 0, 255, 255,
                  0, 255, 0, 255, 255, 255, 0, 128,
                ]),
              },
            },
          ];
        },
        speak: async (): Promise<void> => {
          events.push("speak");
        },
      },
      spec: {
        target: "clip",
        toneMapping: "none",
        codec: "h264",
        pixelFormat: "yuv420p",
        crf: 20,
      },
      frameDir: "frames",
      outputPath: "out.mp4",
      audio: null,
      write: async (path: string, data: Uint8Array): Promise<void> => {
        events.push(`write ${path}`);
        files.set(path, data);
      },
      read: async (path: string): Promise<Uint8Array> => {
        throw new Error(`unexpected read of ${path}`);
      },
      encode: async (
        args: readonly string[],
        drawn: Pick<
          IAutoMovieDrawnVideoResult,
          "frames" | "diagnostics" | "sound" | "cut" | "controls"
        >,
      ): Promise<void> => {
        events.push(`encode ${args.at(-1)} ${drawn.frames.length}`);
      },
      frameWritten: (
        frame: IAutoMovieDrawnVideoResult["frames"][number],
      ): void => {
        events.push(`written ${frame.index}`);
      },
      ...overrides,
    };
    return { events, files, props };
  }

  test("draws, writes and reports every native frame in order, then encodes once", async (): Promise<void> => {
    const { events, files, props }: IHost = host(SUBJECT, {});
    const result: IAutoMovieDrawnVideoResult = requireVideoValue(await renderDrawnVideo(props));
    // Both frames are asked for before the first is written.
    assert.deepEqual(events, [
      "frame 0 beauty delivery undefined beauty",
      "frame 0.25 beauty delivery undefined beauty",
      "write frames/frame_00000.png",
      "written 0",
      "write frames/frame_00001.png",
      "written 1",
      "encode out.mp4 2",
    ]);
    assert.deepEqual(
      result.frames.map(
        (frame: IAutoMovieDrawnVideoResult["frames"][number]): [number, number, string] => [
          frame.index,
          frame.seconds,
          frame.file,
        ],
      ),
      [
        [0, 0, "frames/frame_00000.png"],
        [1, 0.25, "frames/frame_00001.png"],
      ],
    );
    // One picture drawn twice hashes the same.
    assert.equal(result.frames[0]?.hash, result.frames[1]?.hash);
    assert.deepEqual(result.frameRate, { numerator: 4, denominator: 1 });
    assert.equal(result.args.at(-1), "out.mp4");
    assert.equal(result.args[result.args.indexOf("-i") + 1], "frames/frame_%05d.png");
    assert.equal("diagnostics" in result, false);
    assert.equal("sound" in result, false);
    assert.equal("cut" in result, false);
    assert.equal("controls" in result, false);
    // The opaque film drops alpha: an 8-bit RGB PNG, colour type 2.
    const png: Uint8Array | undefined = files.get("frames/frame_00000.png");
    assert.ok(png !== undefined, "the first frame is written");
    assert.deepEqual([...png.subarray(0, 8)], PNG_SIGNATURE);
    assert.equal(png[COLOUR_TYPE_OFFSET], 2);
  });

  test("reports the sound host failure before drawing a transparent layer", async (): Promise<void> => {
    const cause: Error = new Error("Dialogue track rejected by the draw host");
    const { events, props }: IHost = host({
      ...SUBJECT,
      sound: { lines: [], cues: [], speakers: [] },
    }, { background: "transparent" });
    const result: Awaited<ReturnType<typeof renderDrawnVideo>> = await renderDrawnVideo({
      ...props,
      session: {
        ...props.session,
        async speak(): Promise<void> {
          throw cause;
        },
      },
    });
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.kind, "audio");
    assert.equal(result.errors[0]?.path, "$input.session.speak");
    assert.equal(result.errors[0]?.value, cause);
    assert.deepEqual(events, []);
  });

  test("asks for two frames beyond the one it writes, never more", async (): Promise<void> => {
    const { events, props }: IHost = host({ ...SUBJECT, durationSeconds: 1.25 }, {});
    await renderDrawnVideo(props);
    assert.deepEqual(
      events.map((event: string): string => event.split(" ").slice(0, 2).join(" ")),
      [
        "frame 0",
        "frame 0.25",
        "frame 0.5",
        "write frames/frame_00000.png",
        "written 0",
        "frame 0.75",
        "write frames/frame_00001.png",
        "written 1",
        "frame 1",
        "write frames/frame_00002.png",
        "written 2",
        "write frames/frame_00003.png",
        "written 3",
        "write frames/frame_00004.png",
        "written 4",
        "encode out.mp4",
      ],
    );
  });

  test("settles the frames in flight before it reports a failed write", async (): Promise<void> => {
    const { events, props }: IHost = host({ ...SUBJECT, durationSeconds: 1 }, {});
    const frame: IAutoMovieRenderDrawnVideoProps["session"]["frame"] = props.session.frame;
    const failing: IAutoMovieRenderDrawnVideoProps = {
      ...props,
      session: {
        ...props.session,
        // Every frame after the first answers a little later.
        frame: async (...args: Parameters<typeof frame>): Promise<IAutoMovieDrawnPass[]> => {
          const pictures: IAutoMovieDrawnPass[] = await frame(...args);
          if (args[0] !== 0) await new Promise<void>((resolve: () => void): void => void setTimeout(resolve, 20));
          events.push(`settled ${args[0]}`);
          return pictures;
        },
      },
      write: async (path: string): Promise<void> => {
        events.push(`write ${path}`);
        throw new Error("disk full");
      },
    };
    const result: Awaited<ReturnType<typeof renderDrawnVideo>> = await renderDrawnVideo(failing);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.path, "$input.write");
    assert.equal(result.errors[0]?.reason, "disk full");
    events.push("reported");
    assert.deepEqual(events.slice(-4), ["write frames/frame_00000.png", "settled 0.25", "settled 0.5", "reported"]);
  });

  test("wraps a transparent layer's straight-alpha frames as they are", async (): Promise<void> => {
    const { events, files, props }: IHost = host(SUBJECT, {
      background: "transparent",
      outputPath: "out.mov",
    });
    const result: IAutoMovieDrawnVideoResult = requireVideoValue(await renderDrawnVideo(props));
    assert.deepEqual(events, [
      "frame 0 beauty delivery transparent beauty",
      "frame 0.25 beauty delivery transparent beauty",
      "write frames/frame_00000.png",
      "written 0",
      "write frames/frame_00001.png",
      "written 1",
      "encode out.mov 2",
    ]);
    assert.deepEqual(result.args, [
      "-y", "-v", "error",
      "-framerate", "4/1",
      "-i", "frames/frame_%05d.png",
      "-frames:v", "2",
      "-map", "0:v:0",
      "-c:v", "copy",
      "-an",
      "-map_metadata", "-1",
      "-fflags", "+bitexact",
      "-flags:v", "+bitexact",
      "out.mov",
    ]);
    // Straight alpha survives: an 8-bit RGBA PNG, colour type 6.
    assert.equal(files.get("frames/frame_00001.png")?.[COLOUR_TYPE_OFFSET], 6);
  });

  test("streams opaque raw RGBA frames straight to streamEncode with zero disk PNG writes", async (): Promise<void> => {
    const streamed: IAutoMovieRenderDrawnVideoProps.IStreamFrame[] = [];
    let begunFormat: IAutoMovieRenderDrawnVideoProps.IStreamFormat | undefined;
    let endedCount: number = 0;
    const { events, files, props }: IHost = host(SUBJECT, {
      streamEncode: {
        begin: async (
          args: readonly string[],
          format: IAutoMovieRenderDrawnVideoProps.IStreamFormat,
        ): Promise<IAutoMovieRenderDrawnVideoProps.IStreamEncoderSession> => {
          begunFormat = format;
          events.push(`stream-begin ${args[args.indexOf("-i") + 1]}`);
          return {
            writeFrame: async (
              frame: IAutoMovieRenderDrawnVideoProps.IStreamFrame,
            ): Promise<void> => {
              streamed.push(frame);
              events.push(`stream-frame ${frame.rgba.byteLength}`);
            },
            end: async (drawn): Promise<void> => {
              endedCount = drawn.frames.length;
              events.push(`stream-end ${drawn.frames.length}`);
            },
            abort: async (): Promise<void> => {
              events.push("stream-abort");
            },
          };
        },
      },
    });
    const result: IAutoMovieDrawnVideoResult = requireVideoValue(await renderDrawnVideo(props));
    assert.equal(files.size, 0);
    assert.deepEqual(begunFormat, {
      width: 2,
      height: 2,
      frameCount: 2,
      frameRate: { numerator: 4, denominator: 1 },
      transparent: false,
    });
    assert.equal(streamed.length, 2);
    assert.equal(streamed[0]?.png, undefined);
    assert.equal(endedCount, 2);
    assert.equal(result.args[result.args.indexOf("-f") + 1], "rawvideo");
    assert.equal(result.args[result.args.indexOf("-i") + 1], "pipe:0");
    assert.deepEqual(events, [
      "stream-begin pipe:0",
      "frame 0 beauty delivery undefined beauty",
      "frame 0.25 beauty delivery undefined beauty",
      "stream-frame 16",
      "written 0",
      "stream-frame 16",
      "written 1",
      "stream-end 2",
    ]);
  });

  test("streams transparent straight-alpha PNGs over image2pipe and aborts streamEncode on draw failure", async (): Promise<void> => {
    const streamed: IAutoMovieRenderDrawnVideoProps.IStreamFrame[] = [];
    const { files, props }: IHost = host(SUBJECT, {
      background: "transparent",
      outputPath: "out.mov",
      streamEncode: {
        begin: async (): Promise<IAutoMovieRenderDrawnVideoProps.IStreamEncoderSession> => ({
          writeFrame: async (
            frame: IAutoMovieRenderDrawnVideoProps.IStreamFrame,
          ): Promise<void> => {
            streamed.push(frame);
          },
          end: async (): Promise<void> => undefined,
          abort: async (): Promise<void> => undefined,
        }),
      },
    });
    const result: IAutoMovieDrawnVideoResult = requireVideoValue(await renderDrawnVideo(props));
    assert.equal(files.size, 0);
    assert.equal(result.args[result.args.indexOf("-f") + 1], "image2pipe");
    assert.equal(result.args[result.args.indexOf("-i") + 1], "pipe:0");
    assert.equal(streamed[0]?.png?.[COLOUR_TYPE_OFFSET], 6);

    let aborted: boolean = false;
    const failing: IHost = host(
      SUBJECT,
      {
        streamEncode: {
          begin: async (): Promise<IAutoMovieRenderDrawnVideoProps.IStreamEncoderSession> => ({
            writeFrame: async (): Promise<void> => undefined,
            end: async (): Promise<void> => undefined,
            abort: async (): Promise<void> => {
              aborted = true;
            },
          }),
        },
      },
      0.25,
    );
    const interrupted: Awaited<ReturnType<typeof renderDrawnVideo>> = await renderDrawnVideo(failing.props);
    assert.equal(interrupted.success, false);
    assert.equal(interrupted.value, null);
    assert.equal(interrupted.errors[0]?.kind, "draw");
    assert.equal(interrupted.errors[0]?.reason, "frame refused");
    assert.equal(aborted, true);
  });

  test("mixes the subject's sound events into the soundtrack it writes", async (): Promise<void> => {
    // A half-second 1 kHz line fills the clip, so the mix has a level to master.
    const line = createDialogueReceiptFixture({
      line: "l1",
      text: "hello",
      samples: Float32Array.from(
        { length: 24_000 },
        (_: unknown, index: number): number => 0.25 * Math.sin((2 * Math.PI * 1000 * index) / 48_000),
      ),
      sampleRate: 48_000,
    });
    const sources: Map<string, Uint8Array> = new Map([
      ["l1.pcm", line.pcm],
      ["l1.json", line.receiptBytes],
    ]);
    const sound: IAutoMovieFilmSound = {
      lines: [{ id: "l1", text: "hello", language: "en", startFrame: 0, pcm: "l1.pcm", receipt: "l1.json" }],
      cues: [],
      speakers: [],
    };
    const knock: IAutoMovieProductionSoundEvent = {
      id: "0:yard:knock",
      shot: "yard",
      event: "knock",
      kind: "contact",
      frame: 1,
      timeSeconds: 0.25,
      emitter: { x: 0, y: 0, z: -1 },
      listener: { x: 0, y: 0, z: 0 },
      distanceMeters: 1,
      memberCount: 1,
      spreadRadiusMeters: 0,
      densityGain: 1,
      pan: 0,
      attenuation: 1 / 1.08,
      contact: { participants: [{ subject: "door", material: "wood", sizeMeters: 0.9 }], impactSpeed: 2 },
      seed: 7,
    };
    const read = async (path: string): Promise<Uint8Array> => sources.get(path)!;
    const quiet: IHost = host({ ...SUBJECT, sound }, { read });
    const knocked: IHost = host({ ...SUBJECT, sound, soundEvents: { events: [knock] } }, { read });
    const plain: IAutoMovieDrawnVideoResult = requireVideoValue(await renderDrawnVideo(quiet.props));
    const struck: IAutoMovieDrawnVideoResult = requireVideoValue(await renderDrawnVideo(knocked.props));
    assert.notEqual(struck.sound?.sha256, plain.sound?.sha256);
    assert.notDeepEqual(knocked.files.get("frames/soundtrack.wav"), quiet.files.get("frames/soundtrack.wav"));

    // A film whose only sound is its events mixes them over an empty list
    // into the soundtrack it writes.
    const alone: IHost = host({ ...SUBJECT, soundEvents: { events: [knock] } }, {});
    const evented: IAutoMovieDrawnVideoResult = requireVideoValue(await renderDrawnVideo(alone.props));
    assert.ok(alone.files.has("frames/soundtrack.wav"));
    assert.ok(alone.events.includes("write frames/soundtrack.wav"));
    assert.deepEqual(evented.sound?.receipts, []);
    assert.ok((evented.sound?.analysis.samplePeak ?? 0) > 0, "the knock alone is audible");
  });

  test("refuses sound events beside a soundtrack before any effect", async (): Promise<void> => {
    const { events, props }: IHost = host(
      { ...SUBJECT, soundEvents: { events: [] } },
      { audio: "song.wav" },
    );
    const result: Awaited<ReturnType<typeof renderDrawnVideo>> = await renderDrawnVideo(props);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.kind, "audio");
    assert.equal(result.errors[0]?.reason,
        'Subject "clip" declares both sound events and the soundtrack "song.wav"; a film\'s sound comes from one of them.',
    );
    assert.deepEqual(events, []);
  });

  test("refuses a sound list beside a soundtrack before any effect", async (): Promise<void> => {
    const { events, props }: IHost = host(
      { ...SUBJECT, sound: { lines: [], cues: [], speakers: [] } },
      { audio: "song.wav" },
    );
    const result: Awaited<ReturnType<typeof renderDrawnVideo>> = await renderDrawnVideo(props);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.kind, "audio");
    assert.equal(result.errors[0]?.reason,
        'Subject "clip" declares both a sound list and the soundtrack "song.wav"; a film\'s sound comes from one of them.',
    );
    assert.deepEqual(events, []);
  });

  test("refuses control passes over a transparent background before any effect", async (): Promise<void> => {
    const { events, props }: IHost = host(SUBJECT, {
      background: "transparent",
      controls: { passes: ["depth"], frameDir: "controls" },
    });
    const result: Awaited<ReturnType<typeof renderDrawnVideo>> = await renderDrawnVideo(props);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.kind, "controls");
    assert.equal(result.errors[0]?.reason,
        'Subject "clip" cannot draw control passes over a transparent background; guide passes keep their own black background',
    );
    assert.deepEqual(events, []);
  });

  test("stops at a refused frame without a later write or an encode", async (): Promise<void> => {
    const { events, props }: IHost = host(SUBJECT, {}, 0.25);
    const result: Awaited<ReturnType<typeof renderDrawnVideo>> = await renderDrawnVideo(props);
    assert.equal(result.success, false);
    assert.equal(result.errors[0]?.reason, "frame refused");
    assert.equal(result.errors[0]?.location?.filmTime, 0.25);
    assert.deepEqual(result.value?.frames.map(({ index }) => index), [0]);
    assert.deepEqual(events, [
      "frame 0 beauty delivery undefined beauty",
      "frame 0.25 beauty delivery undefined beauty",
      "write frames/frame_00000.png",
      "written 0",
    ]);
  });

  test("asks for no frame after one it already knows is refused", async (): Promise<void> => {
    const { events, props }: IHost = host({ ...SUBJECT, durationSeconds: 1.25 }, {}, 0.5);
    const result: Awaited<ReturnType<typeof renderDrawnVideo>> = await renderDrawnVideo(props);
    assert.equal(result.success, false);
    assert.equal(result.errors[0]?.reason, "frame refused");
    assert.equal(result.errors[0]?.location?.filmTime, 0.5);
    assert.deepEqual(result.value?.frames.map(({ index }) => index), [0, 1]);
    assert.deepEqual(
      events.map((event: string): string => event.split(" ").slice(0, 2).join(" ")),
      [
        "frame 0",
        "frame 0.25",
        "frame 0.5",
        "write frames/frame_00000.png",
        "written 0",
        "write frames/frame_00001.png",
        "written 1",
      ],
    );
  });
});
