import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { HandheldDeviceDimension } from "./HandheldDeviceDimension";
import type { HandheldDeviceFaceAndGrip } from "./HandheldDeviceFaceAndGrip";
import type { HandheldDeviceFaceContact } from "./HandheldDeviceFaceContact";
import type { HandheldDeviceFullFaceKind } from "./HandheldDeviceFullFaceKind";
import type { IHandheldDeviceParams } from "./IHandheldDeviceParams";
import { caseBodyHandheldDevice } from "./caseBodyHandheldDevice";
import { drawHandheldDevice } from "./drawHandheldDevice";
import { frontHandheldDevice } from "./frontHandheldDevice";

/**
 * Build a rectangular tablet or radio with a rear grip and front face.
 *
 * @param kind Catalogue kind, `tablet` or `walkieTalkie`.
 * @param name Displayed name of the device.
 * @param params Optional scene ID and the selected catalogue model.
 * @param seed Numeric seed for an omitted model.
 * @param face Use `screen` for tablets and `speaker` for radios.
 * @returns The slab and both named contact frames.
 */
export function fullFaceHandheldDevice<Face extends HandheldDeviceFaceContact>(
  kind: HandheldDeviceFullFaceKind,
  name: string,
  params: Omit<IHandheldDeviceParams, "kind">,
  seed: number | undefined,
  face: Face,
): AutoMovieArchetype.IConstruction<HandheldDeviceFaceAndGrip<Face>, HandheldDeviceDimension> {
  const admitted = drawHandheldDevice<
    HandheldDeviceFaceAndGrip<Face>
  >(kind, name, params, seed);
  if (!admitted.success) return admitted;
  const { builder, size } = admitted.value;
  const { width, height, thickness: depth }: Record<HandheldDeviceDimension, number> = size;
  caseBodyHandheldDevice(builder, width, height, depth);
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, height / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: depth,
    length: height,
  });
  builder.affordance({
    id: face,
    kind: "surface",
    direction: "normal",
    frame: frontHandheldDevice(height / 2, depth),
    extent: null,
    width,
    depth: height,
  });
  return { success: true, value: builder.build(size.mass) };
}
