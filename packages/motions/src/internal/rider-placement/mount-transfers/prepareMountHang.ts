import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { SIDES } from "../../reference-frames/SIDES";
import type { IPrepareCoupledMountResult } from "./IPrepareCoupledMountResult";
import type { IPrepareMountHangResult } from "./IPrepareMountHangResult";
import type { IPrepareMountMaterialSeatContext } from "./IPrepareMountMaterialSeatContext";
import { mountFootrestError } from "./mountFootrestError";
import { prepareCoupledMount } from "./prepareCoupledMount";
import { prepareMountHangLeather } from "./prepareMountHangLeather";
import { prepareMountHangSwing } from "./prepareMountHangSwing";
import { prepareMountLeatherTravel } from "./prepareMountLeatherTravel";
import { preparePrepareCoupledMountFoothold } from "./preparePrepareCoupledMountFoothold";
import { readMountHangingAnkle } from "./readMountHangingAnkle";

/**
 * Set each leather, hang each iron where its rider's leg puts it, then fit the
 * seated key in the irons as hung.
 *
 * An iron hangs on its leather (`EquineStirrup`): its tread rides, through the
 * iron's level, a leather slider and a swing hinge where the leather leaves
 * the barrel. First each leather takes the length riders set before mounting,
 * once and in closed form: the tread at the ankle bone of the leg hanging out
 * of the iron (`prepareMountLeatherTravel`), within the leather's range. A
 * rider's foot then rests in its iron against the horse's side, so the leg
 * carries the iron out from the barrel exactly as far as the level foot needs
 * to bear on its tread clear of the barrel and the tack: each side's swing is
 * the least within its hinge's travel at which the tread admits that foot
 * (`preparePrepareCoupledMountFoothold`), found by bisection on the material
 * re-read at each swing, to the film's angle resolution. The coupled fit then
 * seats the rider in the irons as hung. A seat whose irons do not hang is fitted as it stands.
 * Parameter body: The rider.
 * Parameter support: The mount's material at its present travels.
 * Parameter preferred: The settled posture, with the admitted seat root.
 * Parameter rebind: The mount's material re-read with stated travels set.
 * Returns: The seated key and the travels it sets the leathers and hangs the
 * irons at, or why the irons cannot be hung for this rider.
 */
export function prepareMountHang(
  body: IAutoMovieMotionHumanBody,
  support: IPrepareMountMaterialSeatContext,
  preferred: IAutoMovieMotionHumanPosture,
  rebind: (
    state: Readonly<Record<string, number>>,
  ) => IAutoMovieResult<IPrepareMountMaterialSeatContext | undefined, IAutoMovieMotionError, null>,
): IPrepareMountHangResult {
  const swings: Record<AutoMovieHumanSide, IAutoMovieAffordance | undefined> = {
    left: prepareMountHangSwing(
      support.affordances,
      support.treads.left.affordance.id,
    ),
    right: prepareMountHangSwing(
      support.affordances,
      support.treads.right.affordance.id,
    ),
  };
  if (swings.left === undefined || swings.right === undefined) {
    const seated: IPrepareCoupledMountResult = prepareCoupledMount(
      body,
      support,
      preferred,
    );
    return seated.success
      ? {
          ...seated,
          value: {
            key: seated.value,
            state: {},
            irons: { left: [], right: [] },
            leathers: { left: [], right: [] },
          },
        }
      : seated;
  }
  const leathers: Record<AutoMovieHumanSide, IAutoMovieAffordance | undefined> = {
    left: prepareMountHangLeather(
      support.affordances,
      support.treads.left.affordance.id,
    ),
    right: prepareMountHangLeather(
      support.affordances,
      support.treads.right.affordance.id,
    ),
  };

  // The leathers first, on the irons hanging plumb at rest.
  const state: Record<string, number> = {};
  const warnings: IAutoMovieMotionError[] = [];
  if (leathers.left !== undefined || leathers.right !== undefined) {
    const plumb: Record<string, number> = {
      [swings.left.id]: 0,
      [swings.right.id]: 0,
    };
    for (const side of SIDES) {
      const leather: IAutoMovieAffordance | undefined = leathers[side];
      if (leather !== undefined) plumb[leather.id] = 0;
    }
    const observed: ReturnType<typeof rebind> = rebind(plumb);
    if (!observed.success) return observed;
    warnings.push(...(observed.warnings ?? []));
    const rest: IPrepareMountMaterialSeatContext | undefined = observed.value;
    if (rest === undefined)
      return {
        success: false,
        value: null,
        errors: [mountFootrestError(support, "the hung irons have no material seat")], warnings,
      };
    const bones: IAutoMovieResolvedBones = preparePoseBones(body, [
      "leftUpperLeg",
      "leftLowerLeg",
      "leftFoot",
      "rightUpperLeg",
      "rightLowerLeg",
      "rightFoot",
    ])(prepareResolveHumanPosture(body)({ ...preferred, limbs: {} }).pose);
    for (const side of SIDES) {
      if (leathers[side] === undefined) continue;
      // The leather as observed with its iron hanging at rest.
      const leather: IAutoMovieAffordance = prepareMountHangLeather(
        rest.affordances,
        rest.treads[side].affordance.id,
      )!;
      state[leather.id] = prepareMountLeatherTravel(
        leather,
        rest.frame,
        rest.treads[side].frame.position.y,
        readMountHangingAnkle(bones, side, rest.treads[side].frame.position),
      );
    }
  }

  const errors: IAutoMovieMotionError[] = [];
  for (const side of SIDES) {
    const swing: IAutoMovieAffordance = swings[side]!;
    function material(travel: number): ReturnType<typeof rebind> {
      return rebind({ ...state, [swing.id]: travel });
    }
    const most: number = swing.travel ?? 0;
    const parked: ReturnType<typeof material> = material(0);
    warnings.push(...(parked.warnings ?? []));
    if (!parked.success) {
      errors.push(...parked.errors);
      continue;
    }
    const rest: IPrepareMountMaterialSeatContext | undefined = parked.value;
    if (rest === undefined) {
      errors.push(mountFootrestError(support, `the hung ${side} iron has no material seat`, side));
      continue;
    }
    const foothold: ReturnType<typeof preparePrepareCoupledMountFoothold> = preparePrepareCoupledMountFoothold(body, preferred, side);
    if (foothold(rest)) {
      state[swing.id] = 0;
      continue;
    }
    // A failed material query has no sign for the bracket. As in SciPy's
    // zeros.c callback (e29dcb65), stop querying this side on that failure.
    const before: number = errors.length;
    function bears(travel: number): boolean {
      if (errors.length !== before) return false;
      const observed: ReturnType<typeof material> = material(travel);
      warnings.push(...(observed.warnings ?? []));
      if (!observed.success) {
        errors.push(...observed.errors);
        return false;
      }
      if (observed.value === undefined) {
        errors.push(mountFootrestError(support, `the hung ${side} iron has no material seat`, side));
        return false;
      }
      return foothold(observed.value);
    }
    const extended: ReturnType<typeof material> = material(most);
    warnings.push(...(extended.warnings ?? []));
    if (!extended.success) {
      errors.push(...extended.errors);
      continue;
    }
    if (extended.value === undefined || !foothold(extended.value)) {
      errors.push(mountFootrestError(
        rest,
        `the ${side} iron gives its foot no bearing foothold within its ${most} degree swing from the barrel`,
        side,
      ));
      continue;
    }
    const travel: number = AutoMovieEngineMath.bracketedBisection(
      (travel: number): boolean => !bears(travel),
      0,
      most,
      AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE,
    );
    if (errors.length === before) state[swing.id] = travel;
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  const observed: ReturnType<typeof rebind> = rebind(state);
  warnings.push(...(observed.warnings ?? []));
  if (!observed.success) return { ...observed, warnings };
  const hung: IPrepareMountMaterialSeatContext | undefined = observed.value;
  if (hung === undefined)
    return {
      success: false,
      value: null,
      errors: [mountFootrestError(support, "the hung irons have no material seat")], warnings,
    };
  const seated: IPrepareCoupledMountResult = prepareCoupledMount(
    body,
    hung,
    preferred,
  );
  warnings.push(...(seated.warnings ?? []));
  return seated.success
    ? {
        ...seated, warnings,
        value: {
          key: seated.value,
          state,
          irons: { left: [swings.left.id], right: [swings.right.id] },
          leathers: {
            left: leathers.left === undefined ? [] : [leathers.left.id],
            right: leathers.right === undefined ? [] : [leathers.right.id],
          },
        },
      }
    : { ...seated, warnings };
}
