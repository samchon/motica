import type { IAutoMoviePhysicalSimulationError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieEngineXpbdArticulation } from "../../physics/AutoMovieEngineXpbdArticulation";
import type { AutoMovieEngineXpbdBody } from "../../physics/AutoMovieEngineXpbdBody";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import { subtract as subtractVector3 } from "../vectors/vector3/subtract";
import { applyXpbdArticulationVelocityChange } from "./applyXpbdArticulationVelocityChange";
import { prepareXpbdArticulationFactor } from "./prepareXpbdArticulationFactor";
import { prepareXpbdArticulationPropagation } from "./prepareXpbdArticulationPropagation";
import { readXpbdSpatialImpulse } from "./readXpbdSpatialImpulse";
import { singletonXpbdArticulationImpulse } from "./singletonXpbdArticulationImpulse";

/**
 * Apply a linear impulse at a point of a body through its whole articulation:
 * the impulse form of the articulated-body algorithm (Featherstone 2008,
 * section 7.5; Mirtich 1996, "Impulse-based dynamic simulation of rigid body
 * systems", chapter 4) gives every body of the body's tree the velocity
 * change that keeps each attachment's anchors together and moves each joint
 * only along its free axes, so a blow on the chest moves the body it is
 * attached to at once, as the joints' impulses carry it, where an impulse on
 * the chest alone sets it moving away from its limbs and leaves the joints'
 * position pass to drag them after it. A body no joint attaches is its own
 * tree, and the change is the rigid body's own.
 * @param forestAt The world's current forest.
 * @returns The blow of a struck body, the world point it acts at, metres, and
 * its world linear impulse, newton seconds.
 */
export function prepareXpbdArticulationImpulse(
  forestAt: () => AutoMovieEngineXpbdArticulation.IForest,
): (
  body: AutoMovieEngineXpbdBody,
  point: IAutoMovieVector3,
  impulse: IAutoMovieVector3,
) => IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
  // An instant's impulse: no motor's damping acts over it.
  const factor: ReturnType<
    typeof prepareXpbdArticulationFactor
  > = prepareXpbdArticulationFactor(0);
  const applied: IAutoMovieResult.ISuccess<null, IAutoMoviePhysicalSimulationError> = { success: true, value: null };
  return (body, point, impulse) => {
    if (!body.dynamic) return applied;
    const kept: AutoMovieEngineXpbdArticulation.IForest = forestAt();
    const top: AutoMovieEngineXpbdArticulation.INode | undefined = kept.rootsByHandle[body.handle];
    const tree: AutoMovieEngineXpbdArticulation.ITree =
      top === undefined
        ? singletonXpbdArticulationImpulse(body)
        : top.readTree!();
    const factored: AutoMovieEngineXpbdArticulation.IFactor | null =
      factor(tree);
    if (factored === null)
      return refusePhysicalSimulation({
        kind: "body",
        path: "$input.impulse.body",
        value: body.handle,
        expected: "An articulated body with a solvable inertia.",
        reason: "A struck articulation has a singular inertia",
        fix: "Supply positive masses and nondegenerate inertia for the struck body and its articulated links.",
        location: { point },
      });
    applyXpbdArticulationVelocityChange(
      tree,
      prepareXpbdArticulationPropagation(tree, factored, false)({
        state: tree.places[body.handle]!,
        impulse: readXpbdSpatialImpulse(
          subtractVector3(point, tree.origin),
          impulse,
        ),
      }),
    );
    return applied;
  };
}
