import type { IAutoMovieDeliveryContentAudit } from "@automovie/interface";

/**
 * Reads native video timing and detector markers from a successful FFmpeg
 * delivery decode. It also identifies the input's first audio stream when one
 * is listed, allowing the host to decide whether the audio pass is required.
 *
 * @param log Complete stderr from a successful video decode.
 * @param expected Commissioned rational frame rate and frame count.
 * @returns Decoded video evidence and the independently observed audio stream
 *   status.
 */
export async function readDeliveryDecode(
  log: string,
  expected: Pick<IAutoMovieDeliveryContentAudit.IProps["expected"], "frameRate" | "frameCount">,
): Promise<IDeliveryDecode> {
  let videoIndex: number | undefined;
  let audioIndex: number | undefined;
  let listingInput: boolean = false;
  let inputListed: boolean = false;
  let timeBase: IAutoMovieDeliveryContentAudit.Ratio | undefined;
  let carrier: number | undefined;
  let malformed: boolean = false;
  const frames: IFrame[] = [];
  const markers: IMarker[] = [];

  for (const line of log.split(/\r?\n/u)) {
    if (/^Input #0,/u.test(line)) listingInput = true;
    if (listingInput) {
      if (line === "Stream mapping:") {
        listingInput = false;
        inputListed = true;
      }
      const match: RegExpExecArray | null =
        /^\s+Stream #0:(\d+)(?:\[[^\]]*\])?(?:\([^)]*\))?: (Video|Audio):/u.exec(
          line,
        );
      if (match !== null) {
        const index: number = Number(match[1]);
        if (match[2] === "Video") videoIndex ??= index;
        if (match[2] === "Audio") audioIndex ??= index;
      }
    }

    const video: string | undefined =
      /^\[Parsed_showinfo_\d+ @ [^\]]+\]\s+(.*)$/u.exec(line)?.[1];
    if (video !== undefined) {
      const clock: RegExpExecArray | null =
        /^config in time_base:\s*(\d+)\/(\d+),/u.exec(video);
      if (clock !== null) {
        if (timeBase !== undefined) malformed = true;
        timeBase = [Number(clock[1]), Number(clock[2])];
      }
      if (video.startsWith("n:")) {
        const row: RegExpExecArray | null =
          /^n:\s*(\d+)\s+pts:\s*(-?\d+)\s+pts_time:(\S+)\s+duration:\s*(\d+)\s/u.exec(
            video,
          );
        const index: number = Number(row?.[1]);
        const pts: number = Number(row?.[2]);
        const ptsTime: string | undefined = row?.[3];
        const duration: number = Number(row?.[4]);
        if (
          ptsTime === undefined ||
          ![index, pts, duration, pts + duration].every(Number.isSafeInteger) ||
          duration < 1
        )
          malformed = true;
        else frames.push({ index, pts, ptsTime, duration });
      }
    }

    const metadata: string | undefined =
      /^\[Parsed_metadata_\d+ @ [^\]]+\]\s+(.*)$/u.exec(line)?.[1];
    if (metadata === undefined) continue;
    if (metadata.startsWith("frame:")) {
      const row: RegExpExecArray | null =
        /^frame:\s*\d+\s+pts:\s*(-?\d+)\s+pts_time:/u.exec(metadata);
      carrier = row === null ? undefined : Number(row[1]);
      if (carrier === undefined || !Number.isSafeInteger(carrier))
        malformed = true;
      continue;
    }
    const marker: RegExpExecArray | null =
      /^lavfi\.(black_|freezedetect\.freeze_)(start|end)=(\S+)$/u.exec(
        metadata,
      );
    if (marker === null) continue;
    if (carrier === undefined || marker[3] === undefined) malformed = true;
    else
      markers.push({
        detector: marker[1] === "black_" ? "black" : "frozen",
        edge: marker[2] === "start" ? "start" : "end",
        carrier,
        ptsTime: marker[3],
      });
  }

  const audio: IAutoMovieDeliveryContentAudit.IStream =
    !inputListed || audioIndex !== undefined
      ? {
          success: false,
          type: "uncovered",
          reason: inputListed
            ? "The listed audio stream has not been decoded"
            : "The delivery input stream listing was incomplete",
        }
      : { success: false, type: "missing" };
  const inventory: Pick<IDeliveryDecode, "audio" | "audioIndex"> = {
    audio,
    ...(audioIndex === undefined ? {} : { audioIndex }),
  };
  if (inputListed && videoIndex === undefined)
    return { video: { success: false, type: "missing" }, ...inventory };

  const {
    AutoMovieEngineFrameClock,
  }: typeof import("@automovie/engine") = await import("@automovie/engine");
  const first: IFrame | undefined = frames[0];
  const last: IFrame | undefined = frames.at(-1);
  if (
    malformed ||
    videoIndex === undefined ||
    !Number.isSafeInteger(videoIndex) ||
    !AutoMovieEngineFrameClock.isRatio(timeBase) ||
    first === undefined ||
    last === undefined
  )
    return {
      video: {
        success: false,
        type: "uncovered",
        reason: "Incomplete or invalid decoder frame evidence",
      },
      ...inventory,
    };

  const step: number | null = AutoMovieEngineFrameClock.ticksPerFrame(
    timeBase,
    expected.frameRate,
  );
  const continuous: boolean =
    frames.length === expected.frameCount &&
    step !== null &&
    frames.every(
      (frame: IFrame, index: number): boolean =>
        frame.index === index &&
        frame.pts === AutoMovieEngineFrameClock.boundary(index, step) &&
        frame.duration === step,
    );
  const observations: IAutoMovieDeliveryContentAudit.IObservation[] | undefined =
    continuous ? readMarkers(markers, frames, timeBase) : [];
  if (observations === undefined)
    return {
      video: {
        success: false,
        type: "uncovered",
        reason: "Ambiguous or incomplete video detector markers",
      },
      ...inventory,
    };

  return {
    video: {
      success: true,
      index: videoIndex,
      start: { ticks: first.pts, timeBase },
      end: { ticks: last.pts + last.duration, timeBase },
      continuous,
      observations,
    },
    ...inventory,
  };
}
type Detector = Extract<
  IAutoMovieDeliveryContentAudit.Detector,
  "black" | "frozen"
>;

interface IFrame {
  index: number;
  pts: number;
  ptsTime: string;
  duration: number;
}

interface IMarker {
  detector: Detector;
  edge: "start" | "end";
  carrier: number;
  ptsTime: string;
}

/**
 * Decoded streams and the listed primary audio stream when present.
 */
interface IDeliveryDecode {
  /**
   * Native video presentation and observations.
   */
  video: IAutoMovieDeliveryContentAudit.IStream;
  /**
   * Audio availability before the host's separate decode.
   */
  audio: IAutoMovieDeliveryContentAudit.IStream;
  /**
   * The listed primary audio stream for the second decoder pass.
   */
  audioIndex?: number;
}

/**
 * Resolves paired transitions to exact decoded frame starts, allowing an open
 * range at verified EOF.
 */
function readMarkers(
  markers: IMarker[],
  frames: IFrame[],
  timeBase: IAutoMovieDeliveryContentAudit.Ratio,
): IAutoMovieDeliveryContentAudit.IObservation[] | undefined {
  if (markers.length === 0) return [];
  const byTick: Map<number, IFrame> = new Map();
  const byPrintedTime: Map<string, IFrame | null> = new Map();
  for (const frame of frames) {
    byTick.set(frame.pts, frame);
    byPrintedTime.set(
      frame.ptsTime,
      byPrintedTime.has(frame.ptsTime) ? null : frame,
    );
  }
  const open: Partial<Record<Detector, IFrame>> = {};
  const observations: IAutoMovieDeliveryContentAudit.IObservation[] = [];
  for (const marker of markers) {
    const carrier: IFrame | undefined = byTick.get(marker.carrier);
    const start: IFrame | undefined = open[marker.detector];
    if (carrier === undefined) return undefined;
    if (marker.edge === "start") {
      const origin: IFrame | null | undefined =
        marker.detector === "frozen"
          ? byPrintedTime.get(marker.ptsTime)
          : carrier;
      if (
        start !== undefined ||
        origin === undefined ||
        origin === null ||
        origin.index > carrier.index ||
        origin.ptsTime !== marker.ptsTime
      )
        return undefined;
      open[marker.detector] = origin;
      continue;
    }
    if (
      start === undefined ||
      carrier.ptsTime !== marker.ptsTime ||
      start.index >= carrier.index
    )
      return undefined;
    delete open[marker.detector];
    if (marker.detector === "frozen" && carrier.index - start.index < 2)
      continue;
    observations.push({
      detector: marker.detector,
      start: { ticks: start.pts, timeBase },
      end: { ticks: carrier.pts, timeBase },
    });
  }

  for (const detector of ["black", "frozen"] as const) {
    const start: IFrame | undefined = open[detector];
    if (start !== undefined)
      observations.push({
        detector,
        start: { ticks: start.pts, timeBase },
        end: null,
      });
  }
  return observations;
}
