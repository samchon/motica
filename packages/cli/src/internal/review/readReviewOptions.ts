import type { AutoMovieCliReviewTypes } from "../../review/AutoMovieCliReviewTypes";
import { REVIEW_OPTIONS } from "./REVIEW_OPTIONS";

/** Admit a production review operation and its host options. */
export function readReviewOptions(
  values: ReadonlyMap<string, string>,
): AutoMovieCliReviewTypes.Options {
  for (const [key, value] of values) {
    if (!REVIEW_OPTIONS.includes(key))
      throw new Error(
        `Review takes no option --${key}; it takes ${REVIEW_OPTIONS.map((option: string): string => `--${option}`).join(", ")}`,
      );
    if (value.trim() === "")
      throw new Error(`Review option --${key} needs a value`);
  }
  return values.has("file") || values.has("mark")
    ? fileOptions(values)
    : inspectorOptions(values);
}

/**
 * The longest inspector recording in wall-clock seconds, one day.
 */
const LONGEST: number = 86_400;

/**
 * Record only a loopback HTTP inspector for a finite wall-clock duration.
 */
function inspectorOptions(
  values: ReadonlyMap<string, string>,
): AutoMovieCliReviewTypes.IInspectorOperation {
  const url: string | undefined = values.get("url");
  const text: string | undefined = values.get("seconds");
  if (url === undefined || text === undefined)
    throw new Error(
      "Review needs --url <inspector address> and --seconds <s>, or --file / --mark",
    );
  for (const key of values.keys())
    if (key !== "url" && key !== "seconds" && key !== "out")
      throw new Error(`Review option --${key} needs --file or --mark`);
  let address: URL;
  try {
    address = new URL(url);
  } catch (error) {
    throw new Error(`Review --url "${url}" is not an address`, {
      cause: error,
    });
  }
  if (
    address.protocol !== "http:" ||
    !["127.0.0.1", "localhost", "[::1]"].includes(address.hostname)
  )
    throw new Error(
      `Review --url "${url}" is not an HTTP page on this machine`,
    );
  const seconds: number | null = decimal(text);
  if (seconds === null || seconds <= 0 || seconds > LONGEST)
    throw new Error(
      `Review --seconds "${text}" is not a number of seconds above 0 and at most ${LONGEST}`,
    );
  return {
    type: "inspector",
    url: address.href,
    seconds,
    out: values.get("out") ?? null,
  };
}

/**
 * Admits a new mark, an explicit rebind, or replay of an existing mark.
 */
function fileOptions(
  values: ReadonlyMap<string, string>,
): AutoMovieCliReviewTypes.FileOperation {
  if (values.has("url") || values.has("seconds"))
    throw new Error(
      "Review --url and --seconds apply only to inspector recording",
    );
  const file: string | null = values.get("file") ?? null;
  const mark: string | null = values.get("mark") ?? null;
  const note: string | null = values.get("note") ?? null;
  const at: number | null = second(values, "at");
  const from: number | null = second(values, "from");
  const to: number | null = second(values, "to");
  if (at !== null && (from !== null || to !== null))
    throw new Error("Review --at excludes --from and --to");
  if ((from === null) !== (to === null) || (from !== null && to! <= from))
    throw new Error("Review needs both --from and --to with --from below --to");
  const requested: AutoMovieCliReviewTypes.FileOptions["requested"] =
    at !== null ? { from: at, to: null } : from !== null ? { from, to } : null;
  if (requested !== null && file === null)
    throw new Error("Review --at, --from and --to need --file");
  if (mark === null && (requested === null || note === null))
    throw new Error(
      "A new review mark needs --at or --from and --to, and --note",
    );

  const reviewer: string | null = values.get("reviewer") ?? null;
  const decision: string | null = values.get("decision") ?? null;
  const viewed: string | null = values.get("viewed") ?? null;
  if (
    decision !== null &&
    decision !== "accepted" &&
    decision !== "needs-repair"
  )
    throw new Error("Review --decision takes accepted or needs-repair");
  if (
    viewed !== null &&
    viewed !== "still" &&
    viewed !== "playback" &&
    viewed !== "listening"
  )
    throw new Error("Review --viewed takes still, playback or listening");
  if (
    (reviewer === null) !== (decision === null) ||
    (decision === null) !== (viewed === null)
  )
    throw new Error("Give --reviewer, --decision and --viewed together");
  if (requested === null && (note !== null || reviewer !== null))
    throw new Error(
      "Add a note or decision at an explicit position with --file",
    );
  if (viewed === "still" && at === null)
    throw new Error("Still review needs --at to select one frame");
  if (
    (requested === null || requested.to === null) &&
    (viewed === "playback" || viewed === "listening")
  )
    throw new Error("Playback and listening review need --from and --to");
  const out: string | null = values.get("out") ?? null;

  // A pick draws one instant of a subject module.
  const pick: string | undefined = values.get("pick");
  const module: string | undefined = values.get("module");
  const props: string | undefined = values.get("props");
  if (pick !== undefined && requested !== null && requested.to !== null)
    throw new Error(
      "Review --pick needs one instant; select it with --at instead of --from and --to",
    );
  if (pick !== undefined && requested === null)
    throw new Error("Review --pick needs --file and --at");
  if (props !== undefined && module === undefined)
    throw new Error("Review --props needs --module");
  if (pick !== undefined && mark === null && module === undefined)
    throw new Error(
      "Review --pick draws the subject; name its module with --module",
    );
  if (
    module !== undefined &&
    pick === undefined &&
    (mark === null || requested === null)
  )
    throw new Error(
      "Review --module draws a pick; add --pick, or rebind a picked mark",
    );
  const picked: Pick<
    AutoMovieCliReviewTypes.FileOptions,
    "pick" | "module" | "props"
  > = {
    ...(pick === undefined ? {} : { pick }),
    ...(module === undefined ? {} : { module }),
    ...(props === undefined ? {} : { props }),
  };
  if (requested === null && mark !== null)
    return {
      type: "replay",
      file,
      mark,
      requested,
      note: null,
      reviewer: null,
      decision: null,
      viewed: null,
      out,
    };
  if (requested !== null && file !== null) {
    if (mark !== null)
      return {
        type: "rebind",
        file,
        mark,
        requested,
        note,
        reviewer,
        decision,
        viewed,
        out,
        ...picked,
      };
    if (note !== null)
      return {
        type: "create",
        file,
        mark,
        requested,
        note,
        reviewer,
        decision,
        viewed,
        out,
        ...picked,
      };
  }
  throw new Error(
    "A new review mark needs --at or --from and --to, and --note",
  );
}

/**
 * Reads a nonnegative film second, or null when absent. Text that does not
 * spell an unsigned decimal is refused with the range.
 */
function second(
  values: ReadonlyMap<string, string>,
  key: string,
): number | null {
  const text: string | undefined = values.get(key);
  if (text === undefined) return null;
  const value: number | null = decimal(text);
  if (value === null)
    throw new Error(`Review --${key} needs a nonnegative second`);
  return value;
}

/**
 * The unsigned decimal number a text spells, or null when its grammar spells
 * none.
 */
function decimal(text: string): number | null {
  return /^\s*(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?\s*$/u.test(text)
    ? Number(text)
    : null;
}
