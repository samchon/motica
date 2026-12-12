import {
  type IAutoMovieConstraintError,
  IAutoMovieProductionAcousticResponse,
  IAutoMovieProductionDialogueLine,
  IAutoMovieProductionSoundCue,
  type IAutoMovieRenderProductionSound,
  type IAutoMovieRenderedProductionSound,
  type IAutoMovieResult,
} from "@automovie/interface";

import { applyInteriorAcousticResponse } from "../interior-acoustics/applyInteriorAcousticResponse";
import { mixProductionRoomTone } from "../room-tone/mixProductionRoomTone";
import { analyzeProductionSound } from "../sound-limiting/analyzeProductionSound";
import { resolveProductionLoudness } from "../sound-limiting/resolveProductionLoudness";
import { levelProductionDialogueLine } from "../sound-mixing/levelProductionDialogueLine";
import { productionScoreDuckingEnvelope } from "../sound-mixing/productionScoreDuckingEnvelope";
import type { IRenderProductionSoundCueSampleRanges } from "./IRenderProductionSoundCueSampleRanges";
import type { IRenderProductionSoundLevelled } from "./IRenderProductionSoundLevelled";
import { accumulateMixSample } from "./accumulateMixSample";
import { assertMixWithinFloat32 } from "./assertMixWithinFloat32";
import { assertProductionPcm } from "./assertProductionPcm";
import { cueSampleRanges } from "./cueSampleRanges";
import { edgeEnvelope } from "./edgeEnvelope";
import { mixCue } from "./mixCue";
import { mixEvent } from "./mixEvent";
import { prepareSoundSampleClock } from "./prepareSoundSampleClock";
import { productionSoundFinding } from "./productionSoundFinding";

export function renderProductionSound(
  props: IAutoMovieRenderProductionSound.IProps,
): IAutoMovieResult<IAutoMovieRenderedProductionSound, IAutoMovieConstraintError> {
  const clock = prepareSoundSampleClock(props.plan);
  const sampleAtFrame: typeof clock.at = clock.at;
  // Every cue is placed on the sample clock before any sample is mixed, so a
  // cue that contradicts its own source is refused before the work it would
  // have wasted, and each placement is computed once for the mix that follows.
  const errors: IAutoMovieConstraintError[] = [];
  const warnings: IAutoMovieConstraintError[] = [];
  const cues: { cue: IAutoMovieProductionSoundCue; range: IRenderProductionSoundCueSampleRanges }[] = [];
  for (const [index, cue] of props.plan.cues.entries()) {
    const placed: ReturnType<typeof cueSampleRanges> = cueSampleRanges(props.plan, cue, index, sampleAtFrame);
    if (placed.success) cues.push({ cue, range: placed.value });
    else errors.push(...placed.errors);
    warnings.push(...(placed.warnings ?? []));
  }
  for (const asset of new Set(
    cues.map(({ cue }): string => cue.asset),
  )) {
    const source: Float32Array<ArrayBufferLike> | undefined =
      props.assets?.get(asset);
    if (source !== undefined)
      assertProductionPcm(source, `audio asset "${asset}"`);
  }
  for (const line of new Set(
    props.plan.dialogue.map(
      (line: IAutoMovieProductionDialogueLine): string => line.id,
    ),
  )) {
    const source: Float32Array<ArrayBufferLike> | undefined =
      props.dialogue?.get(line);
    if (source !== undefined)
      assertProductionPcm(source, `dialogue line "${line}"`);
  }
  const targets: Pick<
    IAutoMovieRenderedProductionSound.ILoudness,
    "intent" | "source" | "dialogueLufs" | "ceilingDbtp"
  > = resolveProductionLoudness(props.loudness);
  const sampleFrames: number = sampleAtFrame(props.plan.totalFrames);
  const dialogue: {
    line: IAutoMovieProductionDialogueLine;
    source: Float32Array<ArrayBufferLike>;
    start: number;
    end: number;
  }[] = [];
  for (const [index, line] of props.plan.dialogue.entries()) {
    const source: Float32Array<ArrayBufferLike> | undefined = props.dialogue?.get(line.id);
    if (source === undefined) continue;
    const validSpan: boolean =
      Number.isSafeInteger(line.startFrame) && Number.isSafeInteger(line.endFrame) &&
      line.startFrame >= 0 && line.endFrame <= props.plan.totalFrames &&
      line.startFrame < line.endFrame;
    const start: number = validSpan ? sampleAtFrame(line.startFrame) : 0;
    const end: number = validSpan ? sampleAtFrame(line.endFrame) : 0;
    if (!validSpan || source.length > end - start) {
      errors.push(productionSoundFinding(
        "temporal", `$input.plan.dialogue[${index}]`,
        { id: line.id, startFrame: line.startFrame, endFrame: line.endFrame, samples: source.length },
        "A speech span inside the film with room for the source at its native sample rate.",
        `Production sound dialogue line "${line.id}" has ${source.length} samples, but its speech span from frame ${line.startFrame} to ${line.endFrame} holds ${end - start} samples inside the ${sampleFrames}-sample film.`,
        "Move the line within the film or extend its span to include its unchanged samples.",
      ));
      continue;
    }
    dialogue.push({ line, source, start, end });
  }
  const scoreEnvelope: Float32Array | undefined =
    productionScoreDuckingEnvelope(
      props.plan.scoreDucking,
      cues.some(({ cue }) => cue.bus === "music" && cue.gain > 0),
      dialogue,
      sampleFrames,
      clock,
    );
  const pcm: Float32Array<ArrayBuffer> = new Float32Array(sampleFrames * 2);
  for (const event of props.plan.events) {
    const room: IAutoMovieProductionAcousticResponse | undefined =
      event.acousticResponse;
    if (room === undefined) mixEvent(pcm, props.plan.sampleRate, event, sampleAtFrame);
    else {
      const dry: Float32Array<ArrayBuffer> = new Float32Array(pcm.length);
      mixEvent(dry, props.plan.sampleRate, event, sampleAtFrame);
      const responded: ReturnType<typeof applyInteriorAcousticResponse> =
        applyInteriorAcousticResponse({
          samples: dry,
          channels: props.plan.channels,
          sampleRate: props.plan.sampleRate,
          response: room,
        });
      if (!responded.success || responded.warnings?.length) {
        const filmTime: number = sampleAtFrame(event.frame) / props.plan.sampleRate;
        const locate = (finding: IAutoMovieConstraintError): IAutoMovieConstraintError => ({
          ...finding,
          location: {
            ...finding.location,
            subject: finding.location?.subject ?? event.id,
            filmTime: finding.location?.filmTime ?? filmTime,
          },
        });
        if (!responded.success) errors.push(...responded.errors.map(locate));
        warnings.push(...(responded.warnings ?? []).map(locate));
      }
      for (let index: number = 0; index < pcm.length; ++index)
        pcm[index] += responded.value[index]!;
    }
  }
  for (const { cue, range } of cues)
    mixCue(
      pcm,
      props.plan.sampleRate,
      cue,
      range,
      props.assets?.get(cue.asset),
      cue.bus === "music" ? scoreEnvelope : undefined,
      sampleAtFrame,
    );
  mixProductionRoomTone(pcm, props.plan);
  const lines: IAutoMovieRenderedProductionSound.ILoudness["lines"] = [];
  for (const { line, source, start } of dialogue) {
    // Each line is levelled as it is placed, so a line's level follows its
    // measured loudness rather than whatever level its generator wrote.
    const length: number = source.length;
    function fade(index: number): number {
      return edgeEnvelope(index, length, 240);
    }
    const levelled: IRenderProductionSoundLevelled =
      levelProductionDialogueLine({
        id: line.id,
        samples: source,
        fade,
        targetLufs: targets.dialogueLufs,
      });
    lines.push({ id: line.id, ...levelled });
    const gain: number = 10 ** (levelled.gainDb / 20);
    for (let index: number = 0; index < source.length; ++index) {
      const value: number = source[index]! * fade(index) * gain;
      accumulateMixSample(pcm, (start + index) * 2, value);
      accumulateMixSample(pcm, (start + index) * 2 + 1, value);
    }
  }
  assertProductionPcm(pcm, "generated production mix");
  assertMixWithinFloat32(pcm);
  const value: IAutoMovieRenderedProductionSound = {
    pcm,
    analysis: analyzeProductionSound(props.plan, pcm, clock),
    loudness: { ...targets, lines },
  };
  const advice = warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value, ...advice }
    : { success: false, value, errors, ...advice };
}
