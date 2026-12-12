import type {
  IAutoMovieBodyMeasure,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { COSTUME_ARMOUR_PIECES } from "./COSTUME_ARMOUR_PIECES";
import type { IArmourProfileProfile } from "./IArmourProfileProfile";
import { armourMailWall } from "./armourMailWall";
import { refuseArmourProfile } from "./refuseArmourProfile";

/**
 * Resolve a whole record and admitted body's exact existing fitting
 * dimensions.
 */
export function createArmourProfile(
  kind: AutoMovieArchetypeArmour.Kind,
  model: AutoMovieArchetypeArmour.Model,
  dimensions: Readonly<
    Partial<Record<AutoMovieArchetypeArmour.Dimension, number>>
  >,
  measure?: Partial<IAutoMovieBodyMeasure>,
): AutoMovieArchetype.IAdmission<IArmourProfileProfile> {
  const record: IAutoMovieVector3 = {
    x: dimensions.width!,
    y: dimensions.height!,
    z: dimensions.depth!,
  };
  const plate: number = dimensions.thickness ?? 0;
  const pad: number = dimensions.pad ?? 0;
  const fitted: boolean = measure !== undefined;
  let outer: IAutoMovieVector3 = { ...record };
  if (measure !== undefined) {
    if (COSTUME_ARMOUR_PIECES.head.includes(kind)) {
      const radius: number = measure.headRadius! + pad + plate;
      outer = { x: 2 * radius, y: 2 * radius, z: 2 * radius };
    } else if (kind === "cuirass" || kind === "mail")
      outer = {
        x: measure.chestBreadth! + 2 * plate,
        y:
          kind === "mail"
            ? record.y
            : measure.shoulderHeight! - measure.waistHeight!,
        z: measure.chestDepth! + 2 * plate,
      };
    else {
      const radius: number =
        (kind === "greave" ? measure.shankRadius! : measure.forearmRadius!) +
        plate;
      outer = {
        x: 2 * radius,
        y:
          kind === "greave"
            ? measure.shank!
            : kind === "vambrace"
              ? measure.forearm!
              : measure.hand!,
        z: 2 * radius,
      };
    }
  }
  const measured: ReturnType<typeof armourMailWall> =
    kind === "mail"
      ? armourMailWall(outer, record, dimensions.mass!, fitted)
      : { success: true, value: plate };
  if (!measured.success) return measured;
  const wall: number = measured.value;
  if (kind === "mail" && fitted)
    outer = { ...outer, x: outer.x + 2 * wall, z: outer.z + 2 * wall };
  const inner: IAutoMovieVector3 = {
    x: outer.x - 2 * wall,
    y: outer.y,
    z: outer.z - 2 * wall,
  };
  if (wall <= 0 || inner.x <= 0 || inner.z <= 0 || outer.y <= 0)
    return refuseArmourProfile(
      kind,
      "the selected record or fitting boundary cannot contain a positive actual wall",
    );
  return { ...measured, value: { kind, model, fitted, record, outer, inner, plate, pad, wall } };
}
