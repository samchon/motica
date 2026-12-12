import type { CollisionHitResolution } from "./CollisionHitResolution";
import type { IFindCollisionWitnessProps } from "./IFindCollisionWitnessProps";
import type { IResolveCollisionHitProps } from "./IResolveCollisionHitProps";
import type { IPermittedCollisionHit } from "./IPermittedCollisionHit";
import { allowanceLaw } from "./allowanceLaw";
import { findCollisionWitness } from "./findCollisionWitness";

/**
 * Resolve one candidate pair of the Engine layer search into evidence.
 *
 * A permitted pair stays permitted. Exact shapes touching within the native
 * query's precision are clear. Two parts of one jointed body that meet within
 * its give rest in contact: an exact pair no deeper than the give is clear, and
 * a drawn-surface search finds a witness only beyond it. A confirmed exact pair
 * otherwise keeps its measured witness. Any other pair is decided by a
 * drawn-surface witness, a complete search proving clearance, an exhausted
 * budget or an incomplete search.
 *
 * @param props The hit, the frame's parts and surfaces, the solid memo, the
 *   named windows, the pair's give and the shared budget.
 * @returns The resolution of the pair.
 */
export function resolveCollisionHit(
  props: IResolveCollisionHitProps,
): CollisionHitResolution {
  const { hit } = props;
  if (hit.status === "permitted") return {
    success: true, type: "permitted", point: hit.point,
    separation: hit.separation!, allowance: hit.allowance!,
  };
  if (hit.status === "candidate" && hit.basis === "displayed")
    return { success: true, type: "clear" };
  if (hit.status === "confirmed")
    return hit.separation !== null && -hit.separation <= props.give
      ? { success: true, type: "clear" }
      : {
          success: true,
          type: "witness",
          point: hit.point!,
          separation: hit.separation!,
        };
  const named: IFindCollisionWitnessProps["allowance"] = allowanceLaw(
    props.allowances,
    props.seconds,
    hit,
  );
  let permitted: IPermittedCollisionHit | undefined;
  const observeAllowed: IFindCollisionWitnessProps["observeAllowed"] = props.allowances.length === 0
    ? undefined
    : (point, separation, mover, moverJoint, holderJoint): void => {
        if (permitted !== undefined && separation >= permitted.separation) return;
        const allowance: number = named(mover, moverJoint, holderJoint);
        if (allowance > 0 && -separation <= allowance)
          permitted = {
            success: true, type: "permitted", point: { x: point.x, y: point.y, z: point.z },
            separation, allowance,
          };
      };
  const result: CollisionHitResolution = findCollisionWitness({
    pair: hit,
    surfaces: props.surfaces,
    solidOf: props.solidOf,
    allowance:
      props.give > 0
        ? (
            mover: string,
            moverJoint: string | undefined,
            holderJoint: string | undefined,
          ): number =>
            Math.max(named(mover, moverJoint, holderJoint), props.give)
        : named,
    budget: props.budget,
    ...(observeAllowed === undefined ? {} : { observeAllowed }),
    ...(props.rejected === undefined ? {} : { rejected: props.rejected }),
  });
  return result.success && result.type === "clear" && permitted !== undefined ? permitted : result;
}
