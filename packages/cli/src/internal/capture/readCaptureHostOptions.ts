import type { AutoMovieCliCaptureTypes } from "../../capture/AutoMovieCliCaptureTypes";
import { readPageBackend } from "../page/readPageBackend";
import { readPageTimeout } from "../page/readPageTimeout";
import { splitPageHostOptions } from "../page/splitPageHostOptions";
import { CAPTURE_OPTIONS } from "./CAPTURE_OPTIONS";

/**
 * Admit capture host options and retain the capture request.
 *
 * Each mode refuses every option it does not read, so no option is dropped
 * unread: `--retained` and `--review-rate` draw and write nothing and read only
 * their own options, the lookup also its `--subject`, and only a drawn
 * `--module` capture opens a page, seals a world root or resumes.
 *
 * @param values The command line, `--<name>` keys without their dashes.
 * @returns The host options and the capture request the page reads.
 * @throws For a missing or conflicting mode, an option the mode does not read
 *   or a malformed value.
 */
export function readCaptureHostOptions(
  values: ReadonlyMap<string, string>,
): AutoMovieCliCaptureTypes.HostOptions {
  // `--resume` is a switch, read as the empty string, which the shared host
  // split refuses as a missing value; so it is taken out first.
  const resumeText: string | undefined = values.get("resume");
  if (resumeText !== undefined && resumeText !== "")
    throw new Error("Capture --resume is a switch and takes no value");
  const rest: Map<string, string> = new Map(values);
  rest.delete("resume");
  const { taken, request }: ReturnType<typeof splitPageHostOptions> =
    splitPageHostOptions(rest, CAPTURE_OPTIONS, "Capture");
  const module: string | null = taken.get("module") ?? null;
  const file: string | null = taken.get("file") ?? null;
  const out: string | null = taken.get("out") ?? null;
  const retained: AutoMovieCliCaptureTypes.IRetainedQuery | null =
    readRetained(taken, request);
  const review: AutoMovieCliCaptureTypes.IReviewQuery | null =
    readReview(taken);
  if (retained !== null && review !== null)
    throw new Error("Capture takes --retained or --review-rate, not both");
  if (retained !== null || review !== null) {
    const unread: string | undefined =
      ["module", "file", "out"].find((key: string): boolean => taken.has(key)) ??
      [...request.keys()].find(
        (key: string): boolean => retained === null || key !== "subject",
      );
    if (unread !== undefined)
      throw new Error(
        `Capture ${retained !== null ? "--retained" : "--review-rate"} takes no --${unread}`,
      );
  } else if (module !== null && file !== null)
    throw new Error("Capture takes --module or --file, not both");
  else if (module === null && file === null)
    throw new Error(
      "Capture needs --module <subject module> to draw a subject, or --file <video> to capture a video file",
    );
  // Only a drawn capture opens a page, seals a world root or journals its
  // stills; a video file's are one FFmpeg extraction.
  const resume: boolean = resumeText !== undefined;
  if (module === null) {
    const drawn: string | undefined = resume
      ? "resume"
      : ["props", "backend", "timeout-ms", "world-root"].find(
          (key: string): boolean => taken.has(key),
        );
    if (drawn !== undefined)
      throw new Error(
        `Capture --${drawn} applies only to a drawn subject's --module`,
      );
  }
  const worldRoot: AutoMovieCliCaptureTypes.IWorldRootQuery | null =
    readWorldRoot(taken.get("world-root"));
  return {
    module,
    file,
    props: taken.get("props") ?? null,
    out,
    worldRoot,
    resume,
    backend: readPageBackend(taken.get("backend"), "Capture"),
    timeout: readPageTimeout(taken.get("timeout-ms"), "Capture"),
    retained,
    review,
    request,
  };
}

/** The lookup options, decoded from argv text. */
function readRetained(
  taken: ReadonlyMap<string, string>,
  request: ReadonlyMap<string, string>,
): AutoMovieCliCaptureTypes.IRetainedQuery | null {
  const record: string | undefined = taken.get("retained");
  const dependent: readonly string[] = [
    "record-sha256",
    "frames",
    "limit",
    "view",
    "pass",
    "projection-key",
    "video-sha256",
    "stream",
  ];
  if (record === undefined) {
    const stray: string | undefined = dependent.find((key: string): boolean =>
      taken.has(key),
    );
    if (stray !== undefined)
      throw new Error(`Capture option --${stray} needs --retained <record>`);
    return null;
  }
  const recordSha256: string = required(taken, "record-sha256", "--retained");
  const [fromFrame, endFrame]: [number, number] = wholePair(
    required(taken, "frames", "--retained"),
    "frames",
  );
  const subject: string | undefined = request.get("subject");
  if (subject === undefined)
    throw new Error(
      "Capture --retained needs --subject <name>, the record's subject",
    );
  const projectionKey: string | undefined = taken.get("projection-key");
  const videoSha256: string | undefined = taken.get("video-sha256");
  const stream: string | undefined = taken.get("stream");
  if ((projectionKey === undefined) === (videoSha256 === undefined))
    throw new Error(
      "Capture --retained needs --projection-key for a drawn record or --video-sha256 for a decoded one",
    );
  if ((videoSha256 === undefined) !== (stream === undefined))
    throw new Error("Capture --video-sha256 and --stream go together");
  const limit: string | undefined = taken.get("limit");
  return {
    record,
    recordSha256,
    subject,
    view: taken.get("view") ?? (projectionKey === undefined ? "file" : "film"),
    pass: taken.get("pass") ?? "beauty",
    fromFrame,
    endFrame,
    ...(limit === undefined ? {} : { limit: whole(limit, "limit") }),
    source:
      projectionKey !== undefined
        ? { type: "drawn", projectionKey }
        : {
            type: "video",
            fileSha256: videoSha256!,
            streamIndex: whole(stream!, "stream"),
          },
  };
}

/** The review planning options, decoded from argv text. */
function readReview(
  taken: ReadonlyMap<string, string>,
): AutoMovieCliCaptureTypes.IReviewQuery | null {
  const rate: string | undefined = taken.get("review-rate");
  if (rate === undefined) {
    for (const key of ["review-frames", "decisive"])
      if (taken.has(key))
        throw new Error(`Capture option --${key} needs --review-rate <rate>`);
    return null;
  }
  const parts: string[] = rate.split("/");
  if (parts.length > 2)
    throw new Error(`Capture --review-rate "${rate}" is not <n> or <n>/<d>`);
  const [numerator, denominator = "1"]: string[] = parts;
  const decisive: string | undefined = taken.get("decisive");
  return {
    frameRate: [
      whole(numerator!, "review-rate"),
      whole(denominator, "review-rate"),
    ],
    frames: wholePair(
      required(taken, "review-frames", "--review-rate"),
      "review-frames",
    ),
    ...(decisive === undefined
      ? {}
      : {
          decisive: decisive
            .split(",")
            .map((pair: string): [number, number] =>
              wholePair(pair, "decisive"),
            ),
        }),
  };
}

/** The sealed root as `<role>=<path>`; the path's first name is its entity. */
function readWorldRoot(
  text: string | undefined,
): AutoMovieCliCaptureTypes.IWorldRootQuery | null {
  if (text === undefined) return null;
  const split: number = text.indexOf("=");
  if (split <= 0 || split === text.length - 1)
    throw new Error(`Capture --world-root "${text}" is not <role>=<path>`);
  return { role: text.slice(0, split), path: text.slice(split + 1) };
}

function required(
  taken: ReadonlyMap<string, string>,
  key: string,
  mode: string,
): string {
  const value: string | undefined = taken.get(key);
  if (value === undefined) throw new Error(`Capture ${mode} needs --${key}`);
  return value;
}

/** Argv carries digits only; anything else is not a frame address or count. */
function whole(text: string, key: string): number {
  if (!/^\d+$/u.test(text))
    throw new Error(`Capture --${key} "${text}" is not a whole number`);
  return Number(text);
}

function wholePair(text: string, key: string): [number, number] {
  const parts: string[] = text.split(":");
  if (parts.length !== 2)
    throw new Error(`Capture --${key} "${text}" is not <first>:<second>`);
  return [whole(parts[0]!, key), whole(parts[1]!, key)];
}
