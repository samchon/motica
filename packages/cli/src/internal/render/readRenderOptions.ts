import type { AutoMovieCliRenderTypes } from "../../render/AutoMovieCliRenderTypes";
import { readPageBackend } from "../page/readPageBackend";
import { readPageTimeout } from "../page/readPageTimeout";
import { splitPageHostOptions } from "../page/splitPageHostOptions";
import { RENDER_DRAFT_OPTIONS } from "./RENDER_DRAFT_OPTIONS";
import { RENDER_DRAFT_SWITCHES } from "./RENDER_DRAFT_SWITCHES";
import { RENDER_OPTIONS } from "./RENDER_OPTIONS";
import { readRenderDraftOptions } from "./readRenderDraftOptions";

/** Separate render host options from the production render request. */
export function readRenderOptions(
  values: ReadonlyMap<string, string>,
): AutoMovieCliRenderTypes.Options {
  const draft: boolean = values.has("draft");
  const rest: Map<string, string> = new Map(values);
  for (const key of RENDER_DRAFT_SWITCHES) {
    const value: string | undefined = rest.get(key);
    if (value !== undefined && value !== "")
      throw new Error(`Render --${key} is a switch and takes no value`);
    rest.delete(key);
  }
  const draftOnly: string | undefined = ["overlay", ...RENDER_DRAFT_OPTIONS].find(
    (key: string): boolean => values.has(key),
  );
  if (!draft && draftOnly !== undefined)
    throw new Error(`Render --${draftOnly} needs --draft`);
  if (draft) {
    const unsupported: string | undefined = [
      "background",
      "checkpoint-dir",
      "checkpoint-identity",
      "passes",
      "pick",
      "rate",
    ].find((key: string): boolean => values.has(key));
    if (unsupported !== undefined)
      throw new Error(`Render --draft does not take --${unsupported}`);
  }
  const { taken, request }: ReturnType<typeof splitPageHostOptions> =
    splitPageHostOptions(rest, [...RENDER_OPTIONS, ...RENDER_DRAFT_OPTIONS], "Render");
  const module: string | undefined = taken.get("module");
  if (module === undefined)
    throw new Error(
      "Render needs --module <subject module>, the module whose subjects the draw page offers",
    );
  const backend: ReturnType<typeof readPageBackend> = readPageBackend(
    taken.get("backend"),
    "Render",
  );
  const background: string = taken.get("background") ?? "scene";
  if (background !== "scene" && background !== "transparent")
    throw new Error(
      `Render --background "${background}" is not scene or transparent`,
    );
  const checkpointDir: string | undefined = taken.get("checkpoint-dir");
  const checkpointIdentity: string | undefined = taken.get(
    "checkpoint-identity",
  );
  let checkpoint: AutoMovieCliRenderTypes.ICheckpointRequest | null = null;
  if (checkpointDir !== undefined && checkpointIdentity !== undefined) {
    if (!/^[a-f0-9]{64}$/u.test(checkpointIdentity))
      throw new Error(
        "Render --checkpoint-identity needs 64 lowercase SHA-256 digits",
      );
    checkpoint = { directory: checkpointDir, identity: checkpointIdentity };
  } else if (checkpointDir !== undefined || checkpointIdentity !== undefined)
    throw new Error(
      "Render needs --checkpoint-dir and --checkpoint-identity together",
    );
  if (draft) {
    request.set("rate", taken.get("fps") ?? "15");
    if (!request.has("shade")) request.set("shade", "clay");
  }
  return {
    module,
    props: taken.get("props") ?? null,
    out: taken.get("out") ?? null,
    backend,
    timeout: readPageTimeout(taken.get("timeout-ms"), "Render"),
    request,
    background,
    checkpoint,
    ...(draft
      ? {
          draft: readRenderDraftOptions(
            taken.get("size"),
            taken.get("slow-motion"),
            values.has("overlay"),
          ),
        }
      : {}),
  };
}
