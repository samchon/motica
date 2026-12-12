import { AutoMovieEngineMotionRotorcraft, AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionEntityPlan } from "@automovie/interface";

import type { AutoMovieMotionRotorcraft } from "../../../entity/AutoMovieMotionRotorcraft";
import { bindEntityRootMotion } from "../bindEntityRootMotion";
import { holdEntityPlan } from "../holdEntityPlan";
import { bind } from "./bind";

/**
 * Stage a single-rotor helicopter's authored autorotation descent.
 *
 * @see {@link AutoMovieEngineMotionRotorcraft.autorotate} for trajectory and rotor admission.
 * @see {@link https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/helicopter_flying_handbook/hfh_ch11.pdf#page=4 | FAA Helicopter Flying Handbook, chapter 11}
 */
export function autorotate<Link extends string>(
  props: AutoMovieMotionRotorcraft.IAutorotation<Link>,
): AutoMovieMotionRotorcraft.IResult<Link> {
  const { entity, rotor, descent }: AutoMovieMotionRotorcraft.IAutorotation<Link> = props;
  const joint = entity.rig.bones.find(({ bone }) => bone === rotor)?.joint;
  const binding: AutoMovieMotionRotorcraft.IBindingError | undefined =
    joint?.type !== "continuous" ||
    joint.coupling !== undefined ||
    joint.interlock !== undefined
    ? {
      domain: "constraint", kind: "type", cause: "rotorBinding", severity: "error",
      axis: "rotor",
      path: "$input.rotor",
      value: rotor,
      expected: "An independent continuous joint along body +Y",
      reason: "The blade channel requires an independent continuous joint.",
      fix: "Name a free continuous rotor joint with its axis along body +Y.",
      location: { subject: entity.id, filmTime: descent.time, point: descent.position },
    } : undefined;
  const prepared = AutoMovieEngineMotionRotorcraft.autorotate(descent);
  const course = prepared.value;
  const value: IAutoMovieMotionEntityPlan<Link> = course !== null
    ? (binding === undefined ? bind(entity, 0, course, [rotor]) : bindEntityRootMotion(entity, course)).value
    : holdEntityPlan(entity, {
        position: descent.position,
        rotation: AutoMovieEngineQuaternion.prepareFromEuler()({
          order: "YXZ", x: descent.pitch, y: descent.heading % 360, z: 0,
        }),
      }, descent.time);
  if (prepared.success) {
    if (binding === undefined) return { ...prepared, value };
    return {
      success: false,
      value,
      errors: [binding],
      ...(prepared.warnings === undefined ? {} : { warnings: prepared.warnings }),
    };
  }
  const errors: AutoMovieMotionRotorcraft.IError[] = prepared.errors.map((error) => {
    const index: string | undefined = /^keys\[(\d+)\]/u.exec(error.axis)?.[1];
    const point = index === undefined ? descent : descent.keys[Number(index)] ?? descent;
    return { ...error, location: { subject: entity.id, filmTime: point.time, point: point.position, ...error.location } };
  });
  if (binding !== undefined) errors.push(binding);
  return { ...prepared, value, errors };
}
