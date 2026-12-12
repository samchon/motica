import type {
  IAutoMovieDrawResult,
  IAutoMovieInspectionLabel,
  IAutoMovieInspectionLabelPlacement,
  IAutoMovieInspectionLegendEntry,
} from "@automovie/interface";

import type { IAutoMovieRenderInspectionPath } from "../../scene/IAutoMovieRenderInspectionPath";
import { resolveCapturePatterns } from "../capture-layout/resolveCapturePatterns";
import { viewFocusPatterns } from "../capture-layout/viewFocusPatterns";
import { listRenderInspectionPaths } from "../inspection-identity/listRenderInspectionPaths";
import { parseInspectionView } from "../inspection-identity/parseInspectionView";
import { readInspectionIdentities } from "../inspection-identity/readInspectionIdentities";
import { packDrawPixels } from "../raster-processing/packDrawPixels";
import { readSceneSemanticMask } from "../semantic-mask/readSceneSemanticMask";
import type { IReadDrawResultParts } from "./IReadDrawResultParts";
import type { IReadDrawResultProps } from "./IReadDrawResultProps";
import { downsampleDrawCanvas } from "./downsampleDrawCanvas";

/**
 * Read the drawn canvas back into top-down output RGBA bytes and assemble all
 * result metadata without Base64 encoding, reusing supplied scratch buffers.
 *
 * A GPU readback is queued first and awaited last, so the metadata is
 * assembled on the CPU while the GPU finishes the transfer.
 */
export async function readDrawResultParts(
  props: IReadDrawResultProps,
): Promise<IReadDrawResultParts> {
  const { call, width, height, handle }: typeof props = props;
  const reading: Promise<Uint8Array> | undefined =
    props.downsampler !== undefined
      ? downsampleDrawCanvas(
          props.downsampler,
          props.renderer,
          width,
          height,
          props.factor,
          props.packedBuffer,
        )
      : undefined;
  let rawPixels: Uint8Array | undefined;
  let bytes: Uint8Array | undefined = props.readBuffer;
  if (reading === undefined) {
    const context: WebGLRenderingContext | WebGL2RenderingContext =
      props.renderer.getContext();
    const readLength: number = width * height * 4;
    bytes =
      props.readBuffer !== undefined && props.readBuffer.length === readLength
        ? props.readBuffer
        : new Uint8Array(readLength);
    context.readPixels(
      0,
      0,
      width,
      height,
      context.RGBA,
      context.UNSIGNED_BYTE,
      bytes,
    );
    rawPixels = packDrawPixels(
      bytes,
      width,
      height,
      props.factor,
      props.packedBuffer,
    );
  }
  try {
    const placement: IAutoMovieInspectionLabelPlacement = handle.labels(
      props.resolved.camera,
      call.width,
      call.height,
      call.scale,
    );
    const labels: IAutoMovieInspectionLabel[] = placement.labels;
    const metadata: IAutoMovieDrawResult = {
      pixels: "",
      width: call.width,
      height: call.height,
      labels: labels.map(
        (
          label: IAutoMovieInspectionLabel,
        ): IAutoMovieDrawResult["labels"][number] => ({
          text: label.text,
          x: label.x,
          y: label.y,
        }),
      ),
      ...(placement.dropped.length === 0
        ? {}
        : { droppedLabels: placement.dropped }),
      legend: [
        ...handle.legend.map(
          (
            entry: IAutoMovieInspectionLegendEntry,
          ): IAutoMovieInspectionLegendEntry => ({ ...entry }),
        ),
        ...props.diagnosticLegend,
      ],
      ...(props.diagnostics === undefined
        ? {}
        : { diagnostics: props.diagnostics }),
      ...(props.picks === undefined ? {} : { picks: props.picks }),
      ...(props.motionTrails === undefined
        ? {}
        : { motionTrails: props.motionTrails }),

      // The mask pass chose its palette from the scene's attachment, which the
      // host cannot see, so the page reports what it painted with.
      ...(props.shade === "mask"
        ? {
            semanticMask:
              readSceneSemanticMask(props.scene)?.mask ?? null,
          }
        : {}),
      ...(props.mouths === undefined ? {} : { mouths: props.mouths }),
      camera: props.resolved.record,
      resolved:
        call.request.parts.length === 0 &&
        call.request.hide.length === 0 &&
        call.request.label.length === 0 &&
        call.request.color.length === 0 &&
        viewFocusPatterns(parseInspectionView(call.view)).length === 0
          ? []
          : resolveCapturePatterns({
              paths: [
                ...listRenderInspectionPaths(props.scene).map(
                  (entry: IAutoMovieRenderInspectionPath): string => entry.path,
                ),
                ...handle.selected,
              ],
              aliases: readInspectionIdentities(props.scene).aliases,
              request: call.request,
              view: call.view,
            }),
    };
    return {
      metadata,
      rawPixels: rawPixels ?? (await reading!),
      ...(bytes === undefined ? {} : { readBuffer: bytes }),
    };
  } catch (error) {
    // The queued transfer still settles; nothing awaits it once assembly fails.
    void reading?.catch((): undefined => undefined);
    throw error;
  }
}
