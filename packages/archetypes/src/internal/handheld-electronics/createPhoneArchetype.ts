import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypePhone } from "../../props/AutoMovieArchetypePhone";
import type { HandheldDeviceDimension } from "./HandheldDeviceDimension";
import { caseBodyHandheldDevice } from "./caseBodyHandheldDevice";
import { drawHandheldDevice } from "./drawHandheldDevice";
import { frontHandheldDevice } from "./frontHandheldDevice";
import { smallGripsHandheldDevice } from "./smallGripsHandheldDevice";

/** Build the phone upright on its bottom edge, facing model `+Z`. */
export function createPhoneArchetype(
  params: AutoMovieArchetypePhone.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePhone.Affordance,
  AutoMovieArchetypePhone.Dimension
> {
  const admitted = drawHandheldDevice<AutoMovieArchetypePhone.Affordance>(
    "phone",
    "smartphone",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, size } = admitted.value;
  const {
    width,
    height,
    thickness: depth,
  }: Record<HandheldDeviceDimension, number> = size;
  caseBodyHandheldDevice(builder, width, height, depth);
  for (const affordance of smallGripsHandheldDevice(width, height, depth))
    builder.affordance(affordance);

  builder.affordance({
    id: "screen",
    kind: "surface",
    direction: "normal",
    frame: frontHandheldDevice(height / 2, depth),
    extent: null,
    width: width * 0.94,
    depth: height * 0.94,
  });
  builder.affordance({
    id: "lens",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, height * 0.9, -depth / 2),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(-1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(size.mass) };
}
