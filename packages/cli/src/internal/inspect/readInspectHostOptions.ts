import type { AutoMovieCliInspectTypes } from "../../inspect/AutoMovieCliInspectTypes";
import { splitPageHostOptions } from "../page/splitPageHostOptions";
import { INSPECT_HOST_OPTIONS } from "./INSPECT_HOST_OPTIONS";

/** Admit inspector host options and retain the request arguments. */
export function readInspectHostOptions(
  values: ReadonlyMap<string, string>,
): AutoMovieCliInspectTypes.HostOptions {
  const { taken, request }: ReturnType<typeof splitPageHostOptions> =
    splitPageHostOptions(values, INSPECT_HOST_OPTIONS, "Inspect");

  const module: string | undefined = taken.get("module");
  if (module === undefined)
    throw new Error(
      "Inspect needs --module <subject module>, the module whose subjects the page offers",
    );
  // Argv carries the port as decimal digits only.
  const text: string | undefined = taken.get("port");
  if (
    text !== undefined &&
    (!/^[1-9]\d*$/u.test(text) || Number(text) > PORTS)
  )
    throw new Error(
      `Inspect --port "${text}" is not a whole number from 1 to ${PORTS}`,
    );
  return {
    module,
    port: text === undefined ? null : Number(text),
    props: taken.get("props") ?? null,
    request,
  };
}

/**
 * Highest TCP port.
 */
const PORTS: number = 65_535;
