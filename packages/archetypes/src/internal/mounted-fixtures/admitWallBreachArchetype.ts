import type { AutoMovieArchetypeWall } from "../../architecture/AutoMovieArchetypeWall";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { IWallBreaking } from "./IWallBreaking";

/**
 * Admit a wall's breach with its fracture calibration: both or neither, the
 * calibration finite and positive, the breach a finite rectangle of positive
 * size on the wall's face.
 *
 * @param params The wall's parameters.
 * @param length The wall's drawn length along `X`, metres.
 * @param height The wall's drawn height, metres.
 * @param errors The surrounding wall construction's findings.
 * @returns The breach and its calibration when both are admitted.
 */
export function admitWallBreachArchetype(
  params: Readonly<AutoMovieArchetypeWall.IParams>,
  length: number | undefined,
  height: number | undefined,
  errors: IAutoMovieArchetypeError[],
): IWallBreaking | null {
  const { breach, fractureEnergy: fracture } = params;
  if (breach === undefined && fracture === undefined) return null;
  const prior: number = errors.length;
  if (fracture !== undefined && !(Number.isFinite(fracture) && fracture > 0))
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "wall",
      axis: "fractureEnergy",
      value: fracture,
      feasible: { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "J" },
      reason: "a breaking wall's authored fracture calibration must be finite and positive",
      fix: "supply a measured or explicitly authored positive energy in joules, or leave the wall whole",
    }));
  if (fracture === undefined)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "wall",
      axis: "fractureEnergy",
      value: null,
      feasible: null,
      reason: "a breach breaks only at a calibrated energy, and no source fixes one for a wall",
      fix: "author the scene's fracture calibration as fractureEnergy, or leave the breach out",
    }));
  if (breach === undefined) {
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "wall",
      axis: "breach",
      value: null,
      feasible: null,
      reason: "a fracture calibration names no place for the wall to break",
      fix: "name the breach on the wall's face, or leave the calibration out",
    }));
    return null;
  }
  const { centre, bottom, width, height: rise } = breach;
  const finite: boolean = [centre, bottom, width, rise].every(Number.isFinite);
  if (
    !finite ||
    width <= 0 ||
    rise <= 0 ||
    bottom < 0 ||
    (height !== undefined && bottom + rise > height) ||
    (length !== undefined && Math.abs(centre) + width / 2 > length / 2)
  )
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "wall",
      axis: "breach",
      value: breach,
      feasible: null,
      reason: "the breach must be a finite rectangle of positive size within the wall's face",
      fix: "keep its bottom at or above the floor, its top at or below the wall's top and its sides within the wall's ends",
    }));
  return fracture === undefined || errors.length > prior ? null : { breach, fracture };
}
