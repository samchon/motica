import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { HANDHELD_DEVICE_BANDS } from "./HANDHELD_DEVICE_BANDS";
import { HANDHELD_DEVICE_MODELS } from "./HANDHELD_DEVICE_MODELS";
import { HANDHELD_DEVICE_UNITS } from "./HANDHELD_DEVICE_UNITS";
import type { HandheldDeviceDimension } from "./HandheldDeviceDimension";
import type { HandheldDeviceFigures } from "./HandheldDeviceFigures";
import type { HandheldDeviceKind } from "./HandheldDeviceKind";
import type { HandheldDeviceModel } from "./HandheldDeviceModel";
import type { IHandheldDeviceDrawResult } from "./IHandheldDeviceDrawResult";
import type { IHandheldDeviceParams } from "./IHandheldDeviceParams";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Admit the selected device's settings and prepare a geometry builder.
 *
 * @param kind Saved device kind whose bands and catalogue apply.
 * @param name Displayed name for the model.
 * @param params Optional scene ID and the selected kind's applicable
 *   settings.
 * @param seed Numeric seed or undefined for band midpoints and first model.
 * @returns Complete size and the builder carrying dimension provenance.
 * @throws {IAutoMovieArchetypeError} If a dimension or model is
 *   inadmissible.
 */
export function drawHandheldDevice<Id extends string>(
  kind: HandheldDeviceKind,
  name: string,
  params: Omit<IHandheldDeviceParams, "kind">,
  seed: number | undefined,
): AutoMovieArchetype.IAdmission<IHandheldDeviceDrawResult<Id>> {
  if (!Object.hasOwn(HANDHELD_DEVICE_BANDS, kind))
    return refuseArchetypeVariant("device", "kind", kind, HANDHELD_DEVICE_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const drawHandheldDevice: AutoMovieArchetypeDrawSession<HandheldDeviceDimension> =
    new AutoMovieArchetypeDrawSession<HandheldDeviceDimension>(
      "device",
      HANDHELD_DEVICE_UNITS,
      seed,
      params,
      errors,
    );
  const drawn: Partial<Record<HandheldDeviceDimension, number>> = drawHandheldDevice.dimensions(
    HANDHELD_DEVICE_BANDS[kind],
    HANDHELD_DEVICE_BANDS,
  );
  const figures: HandheldDeviceFigures = drawHandheldDevice.model<HandheldDeviceModel>(
    "model",
    params.model,
    HANDHELD_DEVICE_MODELS[kind],
  ).figures;
  const size: Partial<Record<HandheldDeviceDimension, number>> = {
    ...drawn,
    ...figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  return {
    success: true,
    value: {
      builder: new AutoMovieArchetypeBuilder<Id, HandheldDeviceDimension>({
        material: "composite",
        acoustic: "plastic",
        id: params.id,
        name,
        draw: drawHandheldDevice,
      }),
      size: {
        width: size.width!,
        height: size.height!,
        thickness: size.thickness!,
        mass: size.mass!,
      },
    },
  };
}
