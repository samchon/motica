import type {
  AutoMovieInspectionDepthPreset,
  AutoMovieInspectionPosePreset,
  AutoMovieInspectionShade,
  IAutoMovieDrawCall,
  IAutoMovieDrawnPass,
  IAutoMovieInspectionRequest,
} from "@automovie/interface";

import { parseInspectionRequest } from "../inspection-identity/parseInspectionRequest";
import type { IDrawSession } from "./IDrawSession";
import { drawSessionCall } from "./drawSessionCall";

/**
 * Draw one delivered frame in every given pass through the subject's own
 * camera, at its raster, one draw call per pass in the order given, all sent
 * together: the page draws them in that order and reads each back while it
 * draws the next. With
 * `background` `transparent` the page draws over a transparent background and
 * returns straight alpha. When `diagnosticPass` is given, only that pass
 * collects diagnostics.
 */
export async function drawSessionFrame(
  session: IDrawSession,
  seconds: number,
  passes: readonly AutoMovieInspectionShade[],
  inspectionDiagnostics?: IAutoMovieDrawCall["inspectionDiagnostics"],
  background?: IAutoMovieDrawCall["background"],
  diagnosticPass?: AutoMovieInspectionShade,
  presets?: {
    depth?: AutoMovieInspectionDepthPreset;
    pose?: AutoMovieInspectionPosePreset;
  },
): Promise<IAutoMovieDrawnPass[]> {
  const plain: IAutoMovieInspectionRequest = parseInspectionRequest(
    (): undefined => undefined,
  );
  return Promise.all(
    passes.map(
      async (pass: AutoMovieInspectionShade): Promise<IAutoMovieDrawnPass> => {
        const { picture, result } = await drawSessionCall(
          session,
          {
            seconds,
            view: "film",
            request: {
              ...plain,
              shade: pass,
              ...(presets?.depth === undefined ? {} : { depth: presets.depth }),
              ...(presets?.pose === undefined ? {} : { pose: presets.pose }),
            },
            width: session.subject.width,
            height: session.subject.height,
            frame: [seconds],
            scale: 1,
            ...(inspectionDiagnostics === undefined
              ? {}
              : { inspectionDiagnostics }),
            ...(diagnosticPass !== undefined && diagnosticPass !== pass
              ? { omitInspectionDiagnostics: true as const }
              : {}),
            ...(background === undefined ? {} : { background }),
          },
          `Frame at ${seconds} s in pass ${pass}`,
        );
        return {
          pass,
          picture,
          ...(result.diagnostics === undefined
            ? {}
            : { diagnostics: result.diagnostics }),
          ...(result.semanticMask === undefined
            ? {}
            : { semanticMask: result.semanticMask }),
          ...(result.mouths === undefined ? {} : { mouths: result.mouths }),
        };
      },
    ),
  );
}
