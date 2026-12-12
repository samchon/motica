import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeLight } from "../../props/AutoMovieArchetypeLight";
import { createCandleArchetype } from "../practical-lighting/createCandleArchetype";
import { createFireTorchArchetype } from "../practical-lighting/createFireTorchArchetype";
import { createLanternArchetype } from "../practical-lighting/createLanternArchetype";
import { createPendantLampArchetype } from "../practical-lighting/createPendantLampArchetype";
import { createStandingLampArchetype } from "../practical-lighting/createStandingLampArchetype";
import type { IArchetypeDispatch } from "./IArchetypeDispatch";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** Build the selected practical-light prop from a saved recipe. */
export function createLightArchetype(
  params: AutoMovieArchetypeLight.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLight.Affordance,
  AutoMovieArchetypeLight.Dimension
> {
  const kind: AutoMovieArchetypeLight.Kind = params.kind;

  // Saved inputs are a wider record. The selected producer checks them with its own draw.
  // Each variant admits the saved parameters with its own draw, so the table
  // holds its producers as dispatch methods.
  const variants: Readonly<
    Record<
      AutoMovieArchetypeLight.Kind,
      IArchetypeDispatch<
        Omit<AutoMovieArchetypeLight.IParams, "kind">,
        AutoMovieArchetype.IConstruction<
          AutoMovieArchetypeLight.Affordance,
          AutoMovieArchetypeLight.Dimension
        >
      >
    >
  > = {
    candle: { build: createCandleArchetype },
    fireTorch: { build: createFireTorchArchetype },
    pendant: { build: createPendantLampArchetype },
    tableLamp: { build: createStandingLampArchetype },
    floorLamp: { build: createStandingLampArchetype },
    lantern: { build: createLanternArchetype },
  };
  if (!Object.hasOwn(variants, kind))
    return refuseArchetypeVariant("light", "kind", kind, variants);
  return variants[kind].build(params, seed);
}
