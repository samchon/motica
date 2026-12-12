import { AutoMovieEngineSound } from "@automovie/engine";
import type {
  IAutoMovieDeliveryContentAudit,
  IAutoMovieInspectionDiagnostics,
  IAutoMoviePlaybackTimeline,
} from "@automovie/interface";
import {
  AutoMovieRenderDelivery,
  AutoMovieRenderMp4SrgbColour,
  AutoMovieRenderVideo,
} from "@automovie/render";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import { renderVideoImplementation } from "../../render/renderVideoImplementation";
import type { AutoMovieCliRender } from "../../../render/AutoMovieCliRender";
import { writeDeliveryMp4Header } from "./writeDeliveryMp4Header";

/**
 * An in-memory render host under a caller-owned root: Render's real composer and
 * validators, a draw session of four white 2 by 2 frames at 4 fps, and an FFmpeg
 * process whose encoder writes `state.encoded` and whose decoder logs black from
 * 0.25 s and, for audio, one 72,000-sample frame with a quarter second of sound.
 * The `state` fields steer the next attempt.
 */
export function createRenderDeliveryHost(root: string) {
  const video: string = path.join(root, "out", "film.mp4");
  const report: string = path.join(root, "out", "render-report.json");
  const state: IRenderDeliveryHostState = {
    intent: undefined,
    cut: undefined,
    sceneError: false,
    sceneFindings: undefined,
    includeAudio: false,
    refuseEncode: false,
    encoded: silent(),
    candidates: [],
    soundtrack: undefined,
    sessionsClosed: 0,
  };
  const input: Parameters<typeof AutoMovieCliRender.renderVideo>[0] = {
    host: {
      render: {
        AutoMovieRenderVideo,
        createAutoMovieLoudnessMeter: AutoMovieEngineSound.createLoudnessMeter,
        AutoMovieRenderMp4SrgbColour,
        AutoMovieRenderDelivery,
      },
      session: async () => ({
        backend: "fixture",
        subject: {
          name: "test",
          durationSeconds: 1,
          fps: 4,
          width: 2,
          height: 2,
          views: [],
          marks: [],
          drawables: [],
          ...(state.intent === undefined ? {} : { delivery: state.intent }),
          ...(state.cut === undefined ? {} : { cut: state.cut }),
        },
        frame: async (seconds: number) => [
          {
            pass: "beauty",
            picture: { width: 2, height: 2, pixels: new Uint8ClampedArray(16).fill(255) },
            ...(state.sceneError || state.sceneFindings !== undefined
              ? { diagnostics: diagnostics(seconds, state.sceneFindings) }
              : {}),
          },
        ],
        // No sound list, so no dialogue mouth is handed.
        speak: async () => {},
        close: async () => {
          state.sessionsClosed++;
        },
      }),
    },
    subject: null,
    root,
    out: "out",
    props: null,
    ffmpeg: "fixture-ffmpeg",
  };
  const run: NonNullable<Parameters<typeof AutoMovieCliRender.renderVideo>[1]> = async (
    _binary,
    args,
    _accept,
    output,
  ) => {
    if (!args.includes("-xerror")) {
      if (state.refuseEncode) throw new Error("Fixture encoder refused input");
      const audio: number = args.indexOf("-i", args.indexOf("-i") + 1);
      state.soundtrack = audio === -1 ? undefined : args[audio + 1];
      const candidate: string = args.at(-1)!;
      state.candidates.push(candidate);
      await fs.writeFile(candidate, state.encoded);
      return "";
    }
    if (args.includes("0:v:0")) return videoLog(state.includeAudio);
    // One 72,000-sample codec frame, of which the container presents 48,000:
    // a quarter second of sound, then silence.
    const pcm: Buffer = Buffer.alloc(72_000 * 4);
    for (let sample: number = 0; sample < 12_000; sample++) pcm.writeFloatLE(0.5, sample * 4);
    output?.stderr?.(
      "[Parsed_ashowinfo_1 @ abc] n:0 pts:0 pts_time:0 fmt:flt channels:1 chlayout:mono rate:48000 nb_samples:72000 checksum:00\n",
    );
    output?.stdout?.(pcm);
    return "";
  };
  return {
    state,
    input,
    run,
    video,
    report,
    reservation: path.join(root, "out", ".render-publish"),
    render: (): ReturnType<typeof renderVideoImplementation> => renderVideoImplementation(input, run),
    readReport: async (): Promise<any> => JSON.parse(await fs.readFile(report, "utf8")),
    /** Render once and return the refusal's message; publishing fails the caller. */
    rejected: async (): Promise<string> => {
      try {
        const result: Awaited<ReturnType<typeof renderVideoImplementation>> = await renderVideoImplementation(input, run);
        if (!result.success)
          return [...result.errors.map(({ reason }) => reason), result.value?.report].join("\n");
      } catch (error: unknown) {
        if (error instanceof Error) return error.message;
        throw error;
      }
      throw new Error("The fixture unexpectedly published a film");
    },
    silent,
    soundtrack,
    picture,
    sha256: (bytes: string | Buffer): string => createHash("sha256").update(bytes).digest("hex"),
  };
}

/* Four frames at 4 fps on one 4-tick clock, tagged as sRGB. */
function picture(fullRange: boolean = true, aspect?: readonly [number, number]) {
  return {
    timescale: 4,
    frames: 4,
    delta: 1,
    movieDuration: 4,
    width: 2,
    height: 2,
    colour: { primaries: 1, transfer: 13, matrix: 1, fullRange },
    ...(aspect === undefined ? {} : { aspect }),
  };
}

/* A video-only file of the picture track. */
function silent(fullRange: boolean = true, aspect?: readonly [number, number]): Buffer {
  return writeDeliveryMp4Header({
    movieTimescale: 4,
    video: picture(fullRange, aspect),
  });
}

/* A 48 kHz AAC track of half a second of priming and one second; the edit's milliseconds end it. */
function soundtrack(segment: number): Buffer {
  return writeDeliveryMp4Header({
    movieTimescale: 1000,
    timescale: 48_000,
    samples: [
      [1, 24_000],
      [1, 48_000],
    ],
    edit: { segment, mediaTime: 24_000 },
    aac: { objectType: 2, sampleRate: 48_000, channels: 2 },
    video: { ...picture(), movieDuration: 1000 },
  });
}

/* Scene diagnostics with findings on the second frame. */
function diagnostics(
  seconds: number,
  findings: readonly IAutoMovieInspectionDiagnostics.IFinding[] = [
    {
      check: "fixture",
      key: "collision",
      code: "SCENE_FIXTURE",
      paths: ["bed", "person"],
      category: "error",
      confidence: "confirmed",
      message: "Confirmed penetration",
      witness: {},
    },
  ],
): IAutoMovieInspectionDiagnostics {
  return {
    scope: "film/shot",
    time: { filmTime: seconds },
    findings: seconds === 0.25 ? findings : [],
    coverage: findings.map(({ check, key }) => ({
      check,
      key,
      required: true,
      success: true,
    })),
  };
}

/* The filter log of four quarter-second frames with black after the first. */
function videoLog(audio: boolean): string {
  return [
    "Input #0, mov, from 'fixture.mp4':",
    "  Stream #0:0[0x1](und): Video: h264 (High)",
    ...(audio ? ["  Stream #0:1[0x2](und): Audio: aac (LC)"] : []),
    "Stream mapping:",
    "[Parsed_showinfo_0 @ abc] config in time_base: 1/1000, frame_rate: 4/1",
    ...[0, 250, 500, 750].map(
      (pts: number, index: number): string =>
        `[Parsed_showinfo_0 @ abc] n: ${index} pts: ${pts} pts_time:${pts / 1000} duration: 250 duration_time:0.25 fmt:yuv420p`,
    ),
    "[Parsed_metadata_3 @ abc] frame:1 pts:250 pts_time:0.25",
    "[Parsed_metadata_3 @ abc] lavfi.black_start=0.25",
  ].join("\n");
}

/** The fields that steer the fixture host's next attempt. */
interface IRenderDeliveryHostState {
  /** The subject's declared delivery intent; absent, a generic render. */
  intent: IAutoMovieDeliveryContentAudit.IIntent | undefined;
  /** The subject's playback cut; absent, none. */
  cut: IAutoMoviePlaybackTimeline | undefined;
  /** Whether each frame carries a confirmed scene fault at 0.25 s. */
  sceneError: boolean;
  /** Explicit measured findings at 0.25 s for this attempt. */
  sceneFindings: readonly IAutoMovieInspectionDiagnostics.IFinding[] | undefined;
  /** Whether the decoder's video log lists an audio stream. */
  includeAudio: boolean;
  /** Whether the encoder refuses its input. */
  refuseEncode: boolean;
  /** The bytes the encoder writes as the candidate. */
  encoded: string | Buffer;
  /** The candidate paths the encoder wrote, in order. */
  candidates: string[];
  /** The soundtrack path the encoder was last handed, if any. */
  soundtrack: string | undefined;
  /** How many draw sessions have closed. */
  sessionsClosed: number;
}
