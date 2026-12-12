import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import type { IQuadrupedEquipmentPlan } from "./IQuadrupedEquipmentPlan";
import { QUADRUPED_EQUIPMENT_METAL } from "./QUADRUPED_EQUIPMENT_METAL";
import { QUADRUPED_EQUIPMENT_WOOD } from "./QUADRUPED_EQUIPMENT_WOOD";
import { packQuadrupedEquipmentBearing } from "./packQuadrupedEquipmentBearing";

/**
 * Fit pads to the side planes; their rails and over-back bridges share those
 * endpoints.
 * @param plan The equipment preflight.
 * @param rig The rest rig's neck, neck radius, back, trunk and barrel.
 * @param pack The authored pack.
 */
export function planQuadrupedEquipmentPack(
  plan: IQuadrupedEquipmentPlan,
  rig: Pick<AutoMovieArchetypeQuadrupedBody.IRig, "neck" | "neckRadius" | "back" | "trunk" | "barrel">,
  pack: AutoMovieArchetypeQuadrupedEquipment.IPack,
): void {
  const fields: boolean = plan.admitFields(() => {
    for (const key of ["length", "width", "thickness", "railRadius"] as const)
      plan.positive(`pack.${key}`, pack[key]);
    plan.nonnegative("pack.clearance", pack.clearance);
    plan.admitHook("pack.hook", pack.hook);
  });
  if (!plan.positive("rig.barrel.halfWidth", rig.barrel.halfWidth) ||
      !plan.positive("rig.barrel.halfDepth", rig.barrel.halfDepth) ||
      !plan.positive("rig.trunk", rig.trunk) ||
      !plan.positive("rig.back", rig.back) ||
      !plan.positive("rig.neckRadius", rig.neckRadius)) return;
  const middle: number = rig.back - rig.barrel.halfDepth;
  const span: number = Math.min(rig.trunk, 2 * (rig.neck.z - rig.neckRadius));
  const fits: boolean = plan.admitFields(() => {
    if (pack.width > 0)
      plan.atMost(
        "pack.width",
        pack.width,
        Math.min(2 * rig.barrel.halfDepth, 2 * middle),
      );
    if (pack.railRadius > 0 && pack.length > 0)
      plan.atMost("pack.length", pack.length, span - 2 * pack.railRadius);
    if (pack.railRadius > 0 && pack.thickness > 0)
      plan.atMost("pack.railRadius", pack.railRadius, pack.thickness / 2);
    if (pack.hook.radius > 0 && pack.railRadius > 0)
      plan.atMost("pack.hook.radius", pack.hook.radius, pack.railRadius);
    if (pack.hook.opening > 0 && pack.length > 0 && pack.hook.radius > 0)
      plan.atMost(
        "pack.hook.opening",
        pack.hook.opening,
        pack.length - 4 * pack.hook.radius,
      );
  });
  if (!fields || !fits) return;
  // The upright pads centred on the axis pass the oval's widest point, its half-width.
  const x: number =
    rig.barrel.halfWidth + pack.clearance + pack.thickness / 2;
  const rail: number = middle + pack.width / 2 + pack.railRadius;
  const minimum: number = rig.back + pack.railRadius + pack.clearance;
  const rear: number | null = plan.bridgeHeight(minimum, x, -pack.length / 2, pack.railRadius, pack.clearance);
  if (rear === null) return;
  const front: number | null = plan.bridgeHeight(minimum, x, pack.length / 2, pack.railRadius, pack.clearance);
  if (front === null) return;
  const bridge: number = Math.max(rear, front);
  for (const [side, sign, id] of [
    ["left", 1, "leftLoad"],
    ["right", -1, "rightLoad"],
  ] as const) {
    const at: IAutoMovieVector3 = { x: sign * x, y: middle, z: 0 };
    const size: IAutoMovieVector3 = {
      x: pack.thickness,
      y: pack.width,
      z: pack.length,
    };
    if (!plan.box(
      `pack-${side}-pad`,
      size,
      at,
      QUADRUPED_EQUIPMENT_WOOD,
      pack.clearance,
    )) return;
    if (!plan.rod(
      `pack-${side}-rail`,
      pack.railRadius,
      { x: at.x, y: rail, z: -pack.length / 2 },
      { x: at.x, y: rail, z: pack.length / 2 },
      QUADRUPED_EQUIPMENT_WOOD,
      pack.clearance,
    )) return;
    if (!packQuadrupedEquipmentBearing(
      plan,
      rig,
      pack,
      side,
      { x: at.x, y: rail, z: 0 },
      QUADRUPED_EQUIPMENT_WOOD,
    )) return;
    for (const end of [-1, 1] as const)
      if (bridge > rail && !plan.rod(
          `pack-${side}-post-${end}`,
          pack.railRadius,
          { x: at.x, y: rail, z: (end * pack.length) / 2 },
          { x: at.x, y: bridge, z: (end * pack.length) / 2 },
          QUADRUPED_EQUIPMENT_WOOD,
          pack.clearance,
        )) return;
    const hook: IAutoMovieVector3 = {
      x: sign * (x + pack.thickness / 2 + pack.hook.radius),
      y: rail,
      z: 0,
    };
    if (!plan.rod(
      `pack-${side}-hook-link`,
      pack.hook.radius,
      { x: at.x, y: rail, z: 0 },
      hook,
      QUADRUPED_EQUIPMENT_METAL,
      pack.clearance,
    )) return;
    if (!plan.hook(
      `pack-${side}-hook`,
      id,
      hook,
      pack.hook,
      QUADRUPED_EQUIPMENT_METAL,
      pack.clearance,
    )) return;
  }
  for (const end of [-1, 1] as const)
    if (!plan.rod(
      `pack-bridge-${end}`,
      pack.railRadius,
      { x: -x, y: bridge, z: (end * pack.length) / 2 },
      { x, y: bridge, z: (end * pack.length) / 2 },
      QUADRUPED_EQUIPMENT_WOOD,
      pack.clearance,
    )) return;
}
