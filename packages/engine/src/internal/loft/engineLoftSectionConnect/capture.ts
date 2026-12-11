import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieFamily,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionBoundary,
  IAutoMovieLoftSectionSource,
  IAutoMovieLoftViewRead,
  IAutoMovieLoftViewSource,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { read } from "../engineLoftSectionBoundary/read";
import { endpoint as readEndpoint } from "../engineLoftSectionSource/endpoint";
import { validate } from "../engineLoftSectionSource/validate";
import { jets } from "../engineLoftViewRead/jets";
import { readLoftChainLayerBracket } from "../loftChainSampling";
import { admitLayerStation } from "../loftChainSampling/admitLayerStation";
import type { Layer } from "./Layer";
import { active } from "./active";
import { captureBasis } from "./captureBasis";
import { orientFamily } from "./orientFamily";

/** Capture the complete endpoint family of a chain at a layer station. */
export function capture(
  chain: IAutoMovieLoftChain,
  station: number,
  sign: 1 | -1 = 1,
): IAutoMovieResult<IAutoMovieFamily, IAutoMovieGeometryError, null> {
  const admitted: ReturnType<typeof admitLayerStation> = admitLayerStation(chain, station);
  if (!admitted.success)
    return {
      ...admitted,
      errors: admitted.errors.map((error: IAutoMovieGeometryError): IAutoMovieGeometryError => ({
        ...error,
        reason: `Boundary of ${chain.name} at ${station} mm: ${error.reason}`,
      })),
    };
  try {
    const [lo, hi]: [number, number] = readLoftChainLayerBracket(
      chain,
      station,
    );
    const source: ReturnType<typeof validate> = validate(chain, lo, hi);
    if (!source.success) return source;
    const layer: Layer | undefined = chain.layers.find(
      (value: IAutoMovieLoftChain.ILayer): boolean => value.y === station,
    );
    const endpoint: ReturnType<typeof readEndpoint> | null =
      layer === undefined ? null : readEndpoint(layer);
    if (endpoint !== null && !endpoint.success) return endpoint;
    let field: IAutoMovieFamily;
    let warnings: readonly IAutoMovieGeometryError[] | undefined;
    if (endpoint?.value) field = endpoint.value.field;
    else {
      const readSpan: ReturnType<typeof active> = active(chain, station);
      if (!readSpan.success) return readSpan;
      const span: typeof readSpan.value = readSpan.value;
      if (span?.kind === "native") {
        const inputs: IAutoMovieResult<IAutoMovieLoftViewRead.IJets, IAutoMovieGeometryError, null> = read(
          span.law,
          station,
        );
        if (!inputs.success) return inputs;
        warnings = inputs.warnings;
        field = { kind: "native", inputs: inputs.value };
      } else if (span?.kind === "mixed") {
        if (station !== span.from && station !== span.to)
          return refuseGeometry("surface", "A mixed generating-field interior cannot be captured as an eight-scalar native boundary.");
        // Inside, the opposite law owns both ends.
        const native: boolean =
          span.nativeEnd !== "inside" &&
          station === (span.nativeEnd === "bottom" ? span.from : span.to);
        const law:
          | IAutoMovieLoftSectionBoundary.IBridge
          | IAutoMovieLoftViewSource.ISource
          | IAutoMovieLoftSectionSource.IEndpoint = native
            ? span.native
            : span.basis;
        if (law.kind === "endpoint") field = law.field;
        else {
          const inputs: IAutoMovieResult<IAutoMovieLoftViewRead.IJets, IAutoMovieGeometryError, null> =
            law.kind === "view" ? jets(law, station) : read(law, station);
          if (!inputs.success) return inputs;
          warnings = inputs.warnings;
          field = { kind: "native", inputs: inputs.value };
        }
      } else if (span?.kind === "basis" || source.value === null)
        field = captureBasis(chain, station);
      else {
        const inputs: IAutoMovieResult<IAutoMovieLoftViewRead.IJets, IAutoMovieGeometryError, null> = jets(
          source.value.data,
          station,
        );
        if (!inputs.success) return inputs;
        warnings = inputs.warnings;
        field = { kind: "native", inputs: inputs.value };
      }
    }
    return {
      success: true,
      value: orientFamily(field, sign),
      ...(warnings === undefined ? {} : { warnings }),
    };
  } catch (error: unknown) {
    return refuseGeometry("surface", `Boundary of ${chain.name} at ${station} mm: ${error instanceof Error ? error.message : String(error)}`);
  }
}
