import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCaptureCell,
  IAutoMovieCaptureCompleteRecord,
  IAutoMovieCaptureDrawing,
  IAutoMovieCapturePlan,
  IAutoMovieConstraintError,
  IAutoMovieInspectionViewError,
  IAutoMovieProductionFrameRate,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
} from "@automovie/interface";
import type {
  AutoMovieRenderCaptureFolder,
  AutoMovieRenderDrawSession,
} from "@automovie/render";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import type { IAutoMovieCliCaptureHostInput } from "../../capture/IAutoMovieCliCaptureHostInput";
import { readProductionRevision } from "../production/readProductionRevision";
import type { IOpenedCaptureHost } from "./IOpenedCaptureHost";
import { beginCaptureStage } from "./beginCaptureStage";
import { resolveCaptureFolder } from "./resolveCaptureFolder";

/** Capture and publish one prepared subject, closing its session on completion or failure. */
export async function capturePreparedSession(
  host: Pick<IOpenedCaptureHost, "render" | "root" | "observe">,
  session: Pick<AutoMovieRenderDrawSession, "subject" | "speak" | "drawing" | "close">,
  props: IAutoMovieCliCaptureHostInput,
): Promise<IAutoMovieResult<
  IAutoMovieCaptureCompleteRecord,
  IAutoMovieVideoEncodingError | IAutoMovieCaptureAdmissionError | IAutoMovieConstraintError | IAutoMovieInspectionViewError,
  IAutoMovieCaptureCompleteRecord | null
>> {
  const { render }: Pick<IOpenedCaptureHost, "render"> = host;
  const warnings: (IAutoMovieVideoEncodingError | IAutoMovieCaptureAdmissionError | IAutoMovieConstraintError | IAutoMovieInspectionViewError)[] = [];
  try {
    const root: string = resolveCaptureFolder(
      host.root,
      props.out ?? null,
      session.subject.name,
    );
    props.admitFolder?.(root);

    // A film with a sound list speaks in its stills as in its delivered
    // frames: the same lines on the same clock give the same mouths.
    const {
      sound,
      fps,
      durationSeconds,
    }: AutoMovieRenderDrawSession["subject"] = session.subject;
    if (sound !== undefined) {
      const rate: IAutoMovieResult<IAutoMovieProductionFrameRate, IAutoMovieVideoEncodingError, null> =
        render.AutoMovieRenderVideo.frameRate(fps);
      if (!rate.success) return rate;
      warnings.push(...(rate.warnings ?? []));
      const frameRate: IAutoMovieProductionFrameRate = rate.value;
      const dialogue: Awaited<ReturnType<typeof render.AutoMovieRenderAudio.admitDialogue>> =
        await render.AutoMovieRenderAudio.admitDialogue({
          sound,
          frameRate,
          totalFrames: Math.round(durationSeconds * fps),
          read: (file: string): Promise<Uint8Array> => fs.readFile(path.resolve(host.root, file)),
        });
      warnings.push(...(dialogue.warnings ?? []));
      if (!dialogue.success)
        return { ...dialogue, value: null, ...(warnings.length === 0 ? {} : { warnings }) };
      await session.speak(
        render.AutoMovieRenderAudio.planDialogueMouths({
          lines: dialogue.value,
          speakers: sound.speakers,
          frameRate,
        }),
      );
    }
    const planned: ReturnType<typeof render.AutoMovieRenderCapture.plan> = render.AutoMovieRenderCapture.plan({
      request: props.request,
      subject: session.subject,
      cuts: [],
    });
    warnings.push(...(planned.warnings ?? []));
    if (!planned.success)
      return { ...planned, ...(warnings.length === 0 ? {} : { warnings }) };
    const plan: IAutoMovieCapturePlan = planned.value;
    const folder: AutoMovieRenderCaptureFolder =
      await render.AutoMovieRenderCaptureFolder.open({
        storage: props.storage ?? fs,
        root,
        round: props.request.round,
        compare: props.request.compare,
        ...(props.resume?.reuse === true ? { resume: true } : {}),
      });
    const completed: (() => void) | undefined = beginCaptureStage(
      host.observe,
      "capture-run",
    );
    const captured: Awaited<ReturnType<typeof render.AutoMovieRenderCapture.run>> =
      await render.AutoMovieRenderCapture.run({
        plan,
        draw: (
          cell: IAutoMovieCaptureCell,
        ): Promise<IAutoMovieCaptureDrawing> => session.drawing(cell, plan),
        folder,
        revision: readProductionRevision(host.root),
        match: "cell",
        ...(props.section === undefined ? {} : { section: props.section }),
        ...(props.resume === undefined ? {} : { resume: props.resume }),
      });
    completed?.();
    warnings.push(...(captured.warnings ?? []));
    return { ...captured, ...(warnings.length === 0 ? {} : { warnings }) };
  } finally {
    await session.close();
  }
}
