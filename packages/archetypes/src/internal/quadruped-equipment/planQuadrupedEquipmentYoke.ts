import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import type { IQuadrupedEquipmentPlan } from "./IQuadrupedEquipmentPlan";
import { QUADRUPED_EQUIPMENT_METAL } from "./QUADRUPED_EQUIPMENT_METAL";
import { QUADRUPED_EQUIPMENT_WOOD } from "./QUADRUPED_EQUIPMENT_WOOD";
import { yokeQuadrupedEquipmentBearing } from "./yokeQuadrupedEquipmentBearing";

/**
 * Plan the beam above the neck/trunk envelope and connect its forward U
 * hitch.
 * @param plan The equipment preflight.
 * @param rig The rest rig's neck, poll, neck radius and back height.
 * @param yoke The authored yoke.
 */
export function planQuadrupedEquipmentYoke(
  plan: IQuadrupedEquipmentPlan,
  rig: Pick<AutoMovieArchetypeQuadrupedBody.IRig, "neck" | "poll" | "neckRadius" | "back">,
  yoke: AutoMovieArchetypeQuadrupedEquipment.IYoke,
): void {
  const fields: boolean = plan.admitFields(() => {
    for (const key of ["width", "radius", "neckAt"] as const)
      plan.positive(`yoke.${key}`, yoke[key]);
    plan.nonnegative("yoke.clearance", yoke.clearance);
    plan.admitHook("yoke.hook", yoke.hook);
  });
  if (!plan.positive("rig.neckRadius", rig.neckRadius) ||
      !plan.positive("rig.back", rig.back)) return;
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    rig.poll,
    rig.neck,
  );
  const length: number = AutoMovieEngineVector3.length(axis);
  if (!plan.positive("rig.neck.length", length)) return;
  if (axis.x !== 0 || axis.z <= 0) {
    plan.parameter(
      "rig.neckAxis",
      axis,
      "a rest neck must lie in its +Z-forward sagittal plane",
      "use the actual canonical rest rig",
    );
    return;
  }
  const minimum: number = 2 * (rig.neckRadius + yoke.radius + yoke.clearance);
  const az: number = axis.z / length;
  const ay: number = axis.y / length;
  const fits: boolean = plan.admitFields(() => {
    if (yoke.neckAt > 0) plan.atMost("yoke.neckAt", yoke.neckAt, length);
    if (yoke.hook.radius > 0 && yoke.radius > 0)
      plan.atMost("yoke.hook.radius", yoke.hook.radius, yoke.radius);
    if (yoke.radius <= 0 || yoke.clearance < 0) return;
    if (yoke.width > 0 && yoke.width < minimum)
      plan.parameter(
        "yoke.width",
        yoke.width,
        `beam width must span at least ${minimum} m of neck and clearance`,
        "increase width or reduce the authored beam radius/clearance",
      );
    if (yoke.neckAt > 0 && yoke.neckAt <= length &&
        yoke.neckAt * az < yoke.radius + yoke.clearance)
      plan.parameter(
        "yoke.neckAt",
        yoke.neckAt,
        "the beam's rear edge would pass behind the neck root",
        "move the beam farther along the actual neck or reduce its radius/clearance",
      );
  });
  if (!fields || !fits) return;
  const anchor: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    rig.neck,
    AutoMovieEngineVector3.scale(axis, yoke.neckAt / length),
  );
  const front: number =
    yoke.radius + yoke.hook.opening + 4 * yoke.hook.radius;
  const lift: number =
    (rig.neckRadius + yoke.clearance + Math.abs(ay) * front) / az +
    yoke.radius;
  const centre: IAutoMovieVector3 = {
    ...anchor,
    y: Math.max(anchor.y + lift, rig.back + yoke.radius + yoke.clearance),
  };
  if (!plan.rod(
    "yoke-beam",
    yoke.radius,
    { ...centre, x: centre.x - yoke.width / 2 },
    { ...centre, x: centre.x + yoke.width / 2 },
    QUADRUPED_EQUIPMENT_WOOD,
    yoke.clearance,
  )) return;
  const hook: IAutoMovieVector3 = {
    ...centre,
    z: centre.z + yoke.radius + yoke.hook.opening / 2 + 2 * yoke.hook.radius,
  };
  if (!plan.rod(
    "yoke-hitch-link",
    yoke.hook.radius,
    centre,
    hook,
    QUADRUPED_EQUIPMENT_METAL,
    yoke.clearance,
  )) return;
  if (!plan.hook(
    "yoke-hitch",
    "hitch",
    hook,
    yoke.hook,
    QUADRUPED_EQUIPMENT_METAL,
    yoke.clearance,
  )) return;
  yokeQuadrupedEquipmentBearing(
    plan,
    rig,
    yoke,
    centre,
    QUADRUPED_EQUIPMENT_WOOD,
  );
}
