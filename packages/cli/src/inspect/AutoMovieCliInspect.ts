import { INSPECT_HOST_OPTIONS } from "../internal/inspect/INSPECT_HOST_OPTIONS";
import { formatInspectorUrl } from "../internal/inspect/formatInspectorUrl";
import { readInspectHostOptions } from "../internal/inspect/readInspectHostOptions";
import { runInspectCommand } from "../internal/inspect/runInspectCommand";
import { serveInspectorPage } from "../internal/inspect/serveInspectorPage";
import type { AutoMovieCliInspectTypes } from "./AutoMovieCliInspectTypes";

/** Public operations for the `automovie inspect` command and inspector page. */
export namespace AutoMovieCliInspect {
  /**
   * Command options admitted by `readHostOptions`, written `--<name>`; every
   * other option is a key of the capture request grammar and becomes the
   * page's address.
   */
  export const OPTIONS: readonly string[] = INSPECT_HOST_OPTIONS;

  /** Separate inspector host options from the page's request options. */
  export function readHostOptions(
    values: ReadonlyMap<string, string>,
  ): AutoMovieCliInspectTypes.HostOptions {
    return readInspectHostOptions(values);
  }

  /** Format request values as the inspector URL's query in their given order. */
  export function formatUrl(
    base: string,
    values: readonly AutoMovieCliInspectTypes.QueryPair[],
  ): string {
    return formatInspectorUrl(base, values);
  }

  /** Run `automovie inspect`, printing its URL and serving until interrupted. */
  export async function inspect(
    props: AutoMovieCliInspectTypes.InspectProps,
  ): Promise<number> {
    return runInspectCommand(props, __dirname);
  }

  /** Start the inspector page and return its address and cleanup operation. */
  export async function servePage(
    props: AutoMovieCliInspectTypes.ServePageProps,
  ): Promise<AutoMovieCliInspectTypes.ServedPage> {
    return serveInspectorPage(props);
  }
}
