import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDevice } from "../../props/AutoMovieArchetypeDevice";
import { createPhoneArchetype } from "../handheld-electronics/createPhoneArchetype";
import { createCameraArchetype } from "../handheld-electronics/createCameraArchetype";
import { createRemoteArchetype } from "../handheld-electronics/createRemoteArchetype";
import { createTabletArchetype } from "../handheld-electronics/createTabletArchetype";
import { createRadioArchetype } from "../handheld-electronics/createRadioArchetype";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** Build the saved phone, camera, remote, tablet or two-way radio. */
export function createDeviceArchetype(
  params: AutoMovieArchetypeDevice.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeDevice.Affordance,
  AutoMovieArchetypeDevice.Dimension
> {
  const kind: AutoMovieArchetypeDevice.Kind = params.kind;
  if (!Object.hasOwn(PRODUCERS, kind))
    return refuseArchetypeVariant("device", "kind", kind, PRODUCERS);
  return PRODUCERS[kind](params, seed);
}

const PRODUCERS: Readonly<Record<
  AutoMovieArchetypeDevice.Kind,
  (
    params: AutoMovieArchetypeDevice.IParams,
    seed?: number,
  ) => AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeDevice.Affordance,
    AutoMovieArchetypeDevice.Dimension
  >
>> = {
  phone: ({ model: _model, ...params }, seed) =>
    createPhoneArchetype(params, seed),
  camera: createCameraArchetype,
  remote: ({ model: _model, ...params }, seed) =>
    createRemoteArchetype(params, seed),
  tablet: createTabletArchetype,
  walkieTalkie: createRadioArchetype,
};
