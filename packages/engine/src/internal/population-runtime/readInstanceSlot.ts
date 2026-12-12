import type {
  IAutoMovieCompiledInstancePrototype,
  IAutoMovieExplicitInstanceTransform,
  IAutoMovieInstanceSetPlacement,
  IAutoMovieInstanceSlot,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { seededValue } from "../numeric-seeds/seedMixing/seededValue";
import { multiply } from "../rotation/quaternion/multiply";
import { normalize } from "../rotation/quaternion/normalize";
import { stableInterpolate } from "./stableInterpolate";

/** One member of the set, its seeded rotation read through the set's prepared reader. */
export function readInstanceSlot(
  instanceSet: IAutoMovieInstanceSetPlacement,
  seeded: (slot: number) => IAutoMovieQuaternion,
  cosine: number,
  sine: number,
  facing: IAutoMovieQuaternion,
  ground: ((x: number, z: number) => number) | undefined,
  prototype: (
    slot: number,
    explicit: string | undefined,
  ) => Pick<IAutoMovieCompiledInstancePrototype, "id" | "model" | "weight">,
  pointAt: (slot: number) => IAutoMovieVector3,
  slot: number,
): IAutoMovieInstanceSlot {
  if (slot < 0 || slot >= instanceSet.count)
    throw new RangeError(
      `Instance set "${instanceSet.id}" slot ${slot} is outside 0..${instanceSet.count - 1}.`,
    );
  const point: IAutoMovieVector3 = pointAt(slot);
  const scaleSample: number = seededValue(instanceSet.seed, slot, 0x7363616c);
  const scale: number = stableInterpolate(
    instanceSet.variation.scale.min,
    instanceSet.variation.scale.max,
    scaleSample,
  );
  const paletteIndex: number = Math.min(
    instanceSet.variation.palette.length - 1,
    Math.floor(
      seededValue(instanceSet.seed, slot, 0x70616c65) *
        instanceSet.variation.palette.length,
    ),
  );
  const position: IAutoMovieVector3 =
    instanceSet.layout.kind === "along-route"
      ? {
          x: point.x,
          y: instanceSet.anchor.y,
          z: point.z,
        }
      : {
          x: instanceSet.anchor.x + point.x * cosine + point.z * sine,
          y: instanceSet.anchor.y + point.y,
          z: instanceSet.anchor.z - point.x * sine + point.z * cosine,
        };
  if (ground !== undefined) position.y += ground(position.x, position.z);
  const traits: Record<string, number> = Object.fromEntries(
    instanceSet.variation.traits.map(
      (
        trait: { name: string; min: number; max: number },
        index: number,
      ): [string, number] => [
        trait.name,
        stableInterpolate(
          trait.min,
          trait.max,
          seededValue(instanceSet.seed, slot, index, 0x74726169),
        ),
      ],
    ),
  );
  const explicit: IAutoMovieExplicitInstanceTransform | undefined =
    instanceSet.layout.kind === "explicit"
      ? instanceSet.layout.transforms[slot]
      : undefined;
  const palette: string | undefined =
    explicit?.palette ?? instanceSet.variation.palette[paletteIndex];
  if (palette === undefined)
    throw new RangeError(
      `Instance set "${instanceSet.id}" slot ${slot} has an empty palette.`,
    );
  const selected: Pick<
    IAutoMovieCompiledInstancePrototype,
    "id" | "model" | "weight"
  > = prototype(slot, explicit?.prototype);
  const scale3: IAutoMovieVector3 =
    explicit?.scale ??
    (instanceSet.variation.scale3 === undefined
      ? { x: scale, y: scale, z: scale }
      : {
          x: stableInterpolate(
            instanceSet.variation.scale3.min.x,
            instanceSet.variation.scale3.max.x,
            seededValue(instanceSet.seed, slot, 0x73637878),
          ),
          y: stableInterpolate(
            instanceSet.variation.scale3.min.y,
            instanceSet.variation.scale3.max.y,
            seededValue(instanceSet.seed, slot, 0x73637979),
          ),
          z: stableInterpolate(
            instanceSet.variation.scale3.min.z,
            instanceSet.variation.scale3.max.z,
            seededValue(instanceSet.seed, slot, 0x73637a7a),
          ),
        });
  const rotation: IAutoMovieQuaternion = normalize(
    multiply(facing, explicit?.rotation ?? seeded(slot)),
  );
  return {
    slot,
    node:
      explicit === undefined
        ? `instance:${instanceSet.id}:slot:${String(slot).padStart(6, "0")}`
        : `instance:${instanceSet.id}:${explicit.id}`,
    model: selected.model,
    position,
    facingDeg: instanceSet.facingDeg,
    scale,
    palette,
    traits: { ...traits, ...explicit?.traits },
    prototype: selected.id,
    rotation,
    scale3,
    visible:
      explicit?.visible ??
      (instanceSet.variation.visibleProbability === undefined ||
        seededValue(instanceSet.seed, slot, 0x76697369) <
          instanceSet.variation.visibleProbability),
  };
}
