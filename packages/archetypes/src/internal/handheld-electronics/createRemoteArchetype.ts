import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeRemote } from "../../props/AutoMovieArchetypeRemote";
import type { HandheldDeviceDimension } from "./HandheldDeviceDimension";
import { caseBodyHandheldDevice } from "./caseBodyHandheldDevice";
import { drawHandheldDevice } from "./drawHandheldDevice";
import { frontHandheldDevice } from "./frontHandheldDevice";
import { smallGripsHandheldDevice } from "./smallGripsHandheldDevice";

/** Build the remote upright on its bottom edge, facing model `+Z`. */
export function createRemoteArchetype(
  params: AutoMovieArchetypeRemote.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRemote.Affordance,
  AutoMovieArchetypeRemote.Dimension
> {
  const admitted = drawHandheldDevice<AutoMovieArchetypeRemote.Affordance>(
    "remote",
    "remote control",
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
    id: "button",
    kind: "button",
    frame: frontHandheldDevice(height * 0.75, depth),
    extent: null,
  });
  return { success: true, value: builder.build(size.mass) };
}
