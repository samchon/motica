import type {
  AutoMovieGuidePass,
  IAutoMovieDeliveredCutEntry,
  IAutoMovieConstraintError,
  IAutoMovieDialogueMouthTrack,
  IAutoMovieDrawnMouth,
  IAutoMovieDrawnPass,
  IAutoMovieDrawnVideoResult,
  IAutoMovieFilmSound,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieMixFilmSound,
  IAutoMovieRenderSpec,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
  IAutoMovieVideoEncodingPlan,
} from "@automovie/interface";

import type { IAutoMovieRenderDrawnVideoProps } from "../../draw/IAutoMovieRenderDrawnVideoProps";
import { frameName } from "../capture-guides/frameName";
import type { IControlChannelWriter } from "../delivery-verification/IControlChannelWriter";
import { createControlChannelWriter } from "../delivery-verification/createControlChannelWriter";
import { finishControlChannels } from "../delivery-verification/finishControlChannels";
import { planDeliveredCut } from "../delivery-verification/planDeliveredCut";
import { writeControlChannelFrame } from "../delivery-verification/writeControlChannelFrame";
import { reduceInspectionEpisodes } from "../diagnostic-overlays/reduceInspectionEpisodes";
import { admitFilmDialogue } from "../dialogue-audio/admitFilmDialogue";
import { measureDialogueLipSync } from "../dialogue-audio/measureDialogueLipSync";
import { mixFilmSound } from "../dialogue-audio/mixFilmSound";
import { planDialogueMouths } from "../dialogue-audio/planDialogueMouths";
import { DRAWN_AHEAD } from "../draw-session/DRAWN_AHEAD";
import { admitDrawControlPasses } from "../draw-session/admitDrawControlPasses";
import { observeDrawActivity } from "../draw-session/observeDrawActivity";
import { encodeRasterPng } from "../raster-processing/encodeRasterPng";
import { hashRasterImage } from "../raster-processing/hashRasterImage";
import type { IRenderDrawnVideoFrame } from "./IRenderDrawnVideoFrame";
import type { ISpeech } from "./ISpeech";
import { planVideoAlphaPipeWrap } from "./planVideoAlphaPipeWrap";
import { planVideoAlphaWrap } from "./planVideoAlphaWrap";
import { planVideoEncoding } from "./planVideoEncoding";
import { planVideoRawPipeEncoding } from "./planVideoRawPipeEncoding";
import { refuseVideoEncoding } from "./refuseVideoEncoding";
import { videoBackendFailure } from "./videoBackendFailure";

/**
 * Draw and encode every native frame on the subject's clock.
 *
 * When `streamEncode` is provided, opens the streaming FFmpeg encoder before
 * frame zero and pipes each drawn frame directly (raw RGBA for opaque films,
 * straight-alpha PNG over `image2pipe` for transparent layers) without writing
 * scratch frame files to disk. Otherwise writes each frame PNG through `write`
 * before calling `encode`. Frames are asked for up to `DRAWN_AHEAD` ahead of
 * the one written, so drawing, readback and encoding overlap; writes, receipts
 * and diagnostics still follow the clock. The host can observe completed
 * writes and a partial scene audit after interrupted drawing. A partial audit
 * counts only observations on the output grid it actually visited. File
 * retention belongs to the host.
 */
export async function renderDrawnVideo(
  props: IAutoMovieRenderDrawnVideoProps,
): Promise<IAutoMovieResult<IAutoMovieDrawnVideoResult, IAutoMovieVideoEncodingError, IAutoMovieDrawnVideoResult | null>> {
  const { subject } = props.session;
  const spec: IAutoMovieRenderSpec = {
    ...props.spec,
    frameFormat: {
      width: subject.width,
      height: subject.height,
      fps: subject.fps,
    },
  };
  // A film with sound events and no sound list mixes its events over an empty
  // list.
  const filmSound: IAutoMovieFilmSound | undefined =
    subject.sound ??
    (subject.soundEvents === undefined && subject.soundEventPreparation === undefined
      ? undefined
      : { lines: [], cues: [], speakers: [] });
  if (filmSound !== undefined && props.audio !== null)
    return refuseVideoEncoding(
      "audio", "$input.audio", props.audio,
      "One soundtrack owner per film.",
      `Subject "${subject.name}" declares both ${subject.sound === undefined ? "sound events" : "a sound list"} and the soundtrack "${props.audio}"; a film's sound comes from one of them.`,
      "Choose either the subject's sound list or a supplied soundtrack.",
    );
  // A transparent layer carries no sound; the film it is composited into does.
  const transparent: boolean = props.background === "transparent";
  if (transparent && (props.controls?.passes.length ?? 0) !== 0)
    return refuseVideoEncoding(
      "controls", "$input.controls.passes", props.controls?.passes,
      "Control passes drawn over their own black background.",
      `Subject "${subject.name}" cannot draw control passes over a transparent background; guide passes keep their own black background`,
      "Render the transparent layer without control passes.",
    );
  const soundtrack: string | null = transparent
    ? null
    : filmSound === undefined
      ? props.audio
      : `${props.frameDir}/soundtrack.wav`;
  const streaming: boolean = props.streamEncode !== undefined;
  const planned: ReturnType<typeof planVideoEncoding> = streaming
    ? planVideoRawPipeEncoding({
        spec,
        durationSeconds: subject.durationSeconds,
        frameDir: props.frameDir,
        outputPath: props.outputPath,
        audio: soundtrack,
      })
    : planVideoEncoding({
        spec,
        durationSeconds: subject.durationSeconds,
        frameDir: props.frameDir,
        outputPath: props.outputPath,
        audio: soundtrack,
      });

  if (!planned.success) return planned;
  const plan: IAutoMovieVideoEncodingPlan = planned.value;
  const admittedPasses: ReturnType<typeof admitDrawControlPasses> =
    admitDrawControlPasses(props.controls?.passes ?? []);
  if (!admittedPasses.success) return admittedPasses;
  const passes: Exclude<AutoMovieGuidePass, "beauty">[] = admittedPasses.value;

  // The sound list is mixed before any frame is drawn, so a refused receipt
  // or a missing file costs no drawing. A transparent layer writes no
  // soundtrack, but its figures still speak, so its lines are admitted alone.
  const frameRate: IAutoMovieMixFilmSound.IProps["frameRate"] = plan.frameRate;
  const warnings: IAutoMovieVideoEncodingError[] = [
    ...(planned.warnings ?? []), ...(admittedPasses.warnings ?? []),
  ];
  function audioFinding(finding: IAutoMovieVideoEncodingError | IAutoMovieConstraintError): IAutoMovieVideoEncodingError {
    return finding.domain === "video-encoding"
      ? finding
      : { ...finding, domain: "video-encoding", kind: "audio", source: finding };
  }
  let mixed: IAutoMovieMixFilmSound.IResult | undefined;
  let speech: ISpeech | undefined;
  if (filmSound !== undefined) {
    let soundPath: string = "$input.session.subject.sound";
    try {
      let lines: IAutoMovieMixFilmSound.ILine[];
      if (soundtrack !== null) {
        const mixing: Awaited<ReturnType<typeof mixFilmSound>> = await mixFilmSound({
          sound: filmSound,
          frameRate,
          totalFrames: plan.frameCount,
          read: props.read,
          ...(subject.delivery?.loudness === undefined
            ? {}
            : { loudness: subject.delivery.loudness }),
          ...(subject.soundEvents === undefined
            ? {}
            : { events: subject.soundEvents }),
          ...(subject.soundEventPreparation === undefined
            ? {}
            : { eventPreparation: subject.soundEventPreparation }),
        });
        warnings.push(...(mixing.warnings ?? []).map(audioFinding));
        if (!mixing.success)
          return {
            success: false,
            value: null,
            errors: mixing.errors.map(audioFinding),
            ...(warnings.length === 0 ? {} : { warnings }),
          };
        mixed = mixing.value;
        lines = mixed.lines;
        soundPath = "$input.write";
        await props.write(soundtrack, mixed.wav);
        soundPath = "$input.session.subject.sound";
      } else {
        const dialogue: Awaited<ReturnType<typeof admitFilmDialogue>> = await admitFilmDialogue({
          sound: filmSound,
          frameRate,
          totalFrames: plan.frameCount,
          read: props.read,
        });
        warnings.push(...(dialogue.warnings ?? []));
        if (!dialogue.success)
          return { ...dialogue, value: null, ...(warnings.length === 0 ? {} : { warnings }) };
        lines = dialogue.value;
      }
      const track: IAutoMovieDialogueMouthTrack = planDialogueMouths({
        lines,
        speakers: filmSound.speakers,
        frameRate,
      });
      soundPath = "$input.session.speak";
      await props.session.speak(track);
      speech = { lines, track };
    } catch (cause: unknown) {
      return {
        success: false,
        value: null,
        errors: [videoBackendFailure("audio", soundPath, cause)],
      };
    }
  }

  // The cut is mapped onto the very instants the frames are drawn at, before
  // any is drawn, so a malformed cut costs no drawing.
  const times: number[] = Array.from(
    { length: plan.frameCount },
    (_: unknown, index: number): number => index / subject.fps,
  );
  const cut: IAutoMovieDeliveredCutEntry[] | undefined =
    subject.cut === undefined
      ? undefined
      : planDeliveredCut({ timeline: subject.cut, times });

  // Control channels are admitted before any frame is drawn.
  const channels: IControlChannelWriter | undefined =
    props.controls === undefined || passes.length === 0
      ? undefined
      : createControlChannelWriter({
          passes,
          frameDir: props.controls.frameDir,
          write: props.write,
          ...(props.controls.depth === undefined
            ? {}
            : { depth: props.controls.depth }),
          ...(props.controls.pose === undefined
            ? {}
            : { pose: props.controls.pose }),
        });

  let args: string[] = plan.args;
  if (transparent) {
    if (streaming)
      args = planVideoAlphaPipeWrap({
          outputPath: props.outputPath,
          frameRate,
          frameCount: plan.frameCount,
        });
    else {
      const alpha: ReturnType<typeof planVideoAlphaWrap> = planVideoAlphaWrap({
          frameDir: props.frameDir,
          outputPath: props.outputPath,
          frameRate,
          frameCount: plan.frameCount,
        });
      if (!alpha.success) return alpha;
      args = alpha.value;
    }
  }

  let stream: IAutoMovieRenderDrawnVideoProps.IStreamEncoderSession | undefined;
  try {
    if (props.streamEncode !== undefined)
      stream = await props.streamEncode.begin(args, {
        width: subject.width,
        height: subject.height,
        frameCount: plan.frameCount,
        frameRate: plan.frameRate,
        transparent,
      });
  } catch (cause: unknown) {
    return {
      success: false,
      value: null,
      errors: [videoBackendFailure("encode", "$input.streamEncode.begin", cause)],
    };
  }

  // Every frame of the clock, drawn and streamed (or written) in order.
  const frames: IRenderDrawnVideoFrame[] = [];
  const packets: IAutoMovieInspectionDiagnostics[] = [];
  const mouths: (IAutoMovieDrawnMouth[] | undefined)[] = [];
  // Set once a requested frame is refused: the run fails when the loop reaches
  // that frame, so no later frame is asked for.
  let refused: boolean = false;
  /**
   * Ask the session for one frame. One frame request ties every pass to the
   * same seek and camera. A refusal is held until the loop reaches the frame.
   */
  function draw(index: number): Promise<IAutoMovieDrawnPass[]> {
    const seconds: number = times[index]!;
    const drawing: Promise<IAutoMovieDrawnPass[]> = observeDrawActivity(
      props.observe,
      { frame: index, seconds, frameCount: times.length, stage: "draw-frame" },
      (): Promise<IAutoMovieDrawnPass[]> =>
        props.session.frame(
          seconds,
          ["beauty", ...passes],
          "delivery",
          transparent ? "transparent" : undefined,
          "beauty",
          props.controls === undefined
            ? undefined
            : {
                ...(props.controls.depth === undefined
                  ? {}
                  : { depth: props.controls.depth }),
                ...(props.controls.pose === undefined
                  ? {}
                  : { pose: props.controls.pose }),
              },
        ),
    );
    void drawing.catch((): undefined => {
      refused = true;
      return undefined;
    });
    return drawing;
  }
  // The frames after the one being written are already asked for: the page
  // places the next while it reads this one back, and the host writes a frame
  // while the page draws the next two.
  const drawing: Promise<IAutoMovieDrawnPass[]>[] = times
    .slice(0, DRAWN_AHEAD)
    .map((_: number, index: number): Promise<IAutoMovieDrawnPass[]> =>
      draw(index),
    );
  let filmTime: number | undefined;
  let path: string = "$input.session.frame";
  try {
    for (const [index, seconds] of times.entries()) {
      filmTime = seconds;
      path = "$input.session.frame";
      const clock: IFrameClock = {
        frame: index,
        seconds,
        frameCount: times.length,
      };
      const pictures: IAutoMovieDrawnPass[] = await drawing.shift()!;
      // The refused frame is already queued, so the loop reaches it first.
      if (!refused && index + DRAWN_AHEAD < times.length)
        drawing.push(draw(index + DRAWN_AHEAD));
      const { picture, diagnostics }: IAutoMovieDrawnPass = pictures[0]!;
      mouths.push(pictures[0]!.mouths);
      if (diagnostics !== undefined) {
        const { time } = diagnostics;
        if (
          time.filmTime !== seconds ||
          (time.outputFrame !== undefined && time.outputFrame !== index)
        )
          throw new Error(
            `Inspection diagnostics do not match output frame ${index} at ${seconds} s.`,
          );
        packets.push({
          ...diagnostics,
          time: { ...time, outputFrame: index },
        });
      }
      const file: string = `${props.frameDir}/${frameName(index)}`;
      path = stream === undefined ? "$input.write" : "$input.streamEncode.writeFrame";
      await observeDrawActivity(
        props.observe,
        { ...clock, stage: "write-frame" },
        async (): Promise<void> => {
          if (channels !== undefined)
            await writeControlChannelFrame(
              channels,
              index,
              seconds,
              pictures.slice(1),
            );
          if (stream !== undefined) {
            const rgba: Uint8Array = new Uint8Array(
              picture.pixels.buffer,
              picture.pixels.byteOffset,
              picture.pixels.byteLength,
            );
            const png: Uint8Array | undefined = transparent
              ? await encodeRasterPng(picture, { alpha: true })
              : undefined;
            await stream.writeFrame(
              png === undefined ? { rgba } : { rgba, png },
            );
          } else {
            await props.write(
              file,
              await encodeRasterPng(picture, { alpha: transparent }),
            );
          }
        },
      );
      const receipt: IAutoMovieDrawnVideoResult["frames"][number] = {
        index,
        seconds,
        file,
        hash: hashRasterImage(picture),
      };
      frames.push(receipt);
      path = "$input.frameWritten";
      props.frameWritten?.(receipt);
    }
  } catch (cause: unknown) {
    // The frames still in flight settle first, so nothing draws after the
    // failure is reported; their own refusals are not the cause.
    await Promise.allSettled(drawing);
    const errors: IAutoMovieVideoEncodingError[] = [
      videoBackendFailure(path === "$input.streamEncode.writeFrame" ? "encode" : "draw", path, cause, filmTime),
    ];
    if (stream !== undefined) {
      try {
        await stream.abort();
      } catch (abortFailure: unknown) {
        errors.push(videoBackendFailure("cleanup", "$input.streamEncode.abort", abortFailure));
      }
    }
    const diagnostics: IAutoMovieInspectionDiagnostics.IAudit | undefined =
      packets.length === 0 ? undefined : reduceInspectionEpisodes(packets, times.length);
    if (diagnostics !== undefined) {
      try {
        props.incompleteAudit?.(diagnostics);
      } catch (auditFailure: unknown) {
        errors.push(videoBackendFailure("cleanup", "$input.incompleteAudit", auditFailure));
      }
    }
    return {
      success: false,
      value: stream !== undefined || frames.length === 0
        ? null
        : {
            frames,
            args,
            frameRate,
            ...(diagnostics === undefined ? {} : { diagnostics }),
          },
      errors,
    };
  }

  const diagnostics: IAutoMovieInspectionDiagnostics.IAudit | undefined =
    packets.length === 0
      ? undefined
      : reduceInspectionEpisodes(packets, times.length);

  // The soundtrack's record, with each line's lip sync measured against the
  // mouths the subject read on the drawn frames.
  const sound: IAutoMovieDrawnVideoResult["sound"] =
    mixed === undefined || speech === undefined || soundtrack === null
      ? undefined
      : {
          file: soundtrack,
          sha256: mixed.sha256,
          receipts: mixed.lines.map(
            (
              line: IAutoMovieMixFilmSound.ILine,
            ): IAutoMovieDrawnVideoResult.IAudioReceipt => ({
              line: line.line.id,
              pcmDigest: line.receipt.pcmDigest,
            }),
          ),
          analysis: mixed.analysis,
          loudness: mixed.loudness,
          lipSync: measureDialogueLipSync({
            lines: speech.lines,
            track: speech.track,
            plan: mixed.plan,
            drawn: mouths,
          }),
        };
  const drawn: Pick<
    IAutoMovieDrawnVideoResult,
    "frames" | "diagnostics" | "sound" | "cut" | "controls"
  > = {
    frames,
    ...(diagnostics === undefined ? {} : { diagnostics }),
    ...(sound === undefined ? {} : { sound }),
    ...(cut === undefined ? {} : { cut }),
    ...(channels === undefined
      ? {}
      : { controls: finishControlChannels(channels) }),
  };
  const value: IAutoMovieDrawnVideoResult = { ...drawn, args, frameRate };
  try {
    if (stream !== undefined) await stream.end(drawn);
    else await props.encode(args, drawn);
  } catch (cause: unknown) {
    const errors: IAutoMovieVideoEncodingError[] = [
      videoBackendFailure("encode", stream === undefined ? "$input.encode" : "$input.streamEncode.end", cause),
    ];
    try {
      await stream?.abort();
    } catch (abortFailure: unknown) {
      errors.push(videoBackendFailure("cleanup", "$input.streamEncode.abort", abortFailure));
    }
    return { success: false, value: stream === undefined ? value : null, errors };
  }
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}

interface IFrameClock {
  readonly frame: number;
  readonly seconds: number;
  readonly frameCount: number;
}
