import {
  AutoMovieEnginePhysics,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanColliders,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { HumanFitExteriorReader } from "./HumanFitExteriorReader";
import type { IHumanFitExteriorClearance } from "./IHumanFitExteriorClearance";
import type { IHumanFitExteriorPair } from "./IHumanFitExteriorPair";
import type { IHeld } from "./human-fit-exterior-prepare/IHeld";
import type { IHeldMember } from "./human-fit-exterior-prepare/IHeldMember";
import type { IMovingPair } from "./human-fit-exterior-prepare/IMovingPair";
import type { IMovingShape } from "./human-fit-exterior-prepare/IMovingShape";
import type { IObstacle } from "./human-fit-exterior-prepare/IObstacle";
import { bindContacts } from "./human-fit-exterior-prepare/bindContacts";
import {
  prepareMeasurePair,
} from "./human-fit-exterior-prepare/prepareMeasurePair";

/**
 * Bind the scene geometry once and query candidate pairs at each pose.
 * Parameter obstacles: The fixed world scene shapes, unchanged during the fit.
 * Parameter influence: Positive distance above which a pair has no row, metres.
 * Parameter contacts: Named groups whose closest pair must remain at contact.
 * Parameter clearance: An interior search target for selected ordinary pairs.
 * Returns: The preparation of the moving segments, in the order each placement
 * of them has, to a reader of current influencing pairs from the placement.
 */
export function humanFitExteriorPrepare(
  obstacles: readonly IAutoMovieMotionHumanColliders.IExternal[],
  influence: number,
  contacts?: readonly IAutoMovieMotionHumanBodyFitTypes.IExteriorContact[],
  clearance?: IHumanFitExteriorClearance,
): (
  segments: readonly Pick<
    IAutoMovieMotionHumanColliders.IPlaced,
    "bone" | "shapes"
  >[],
) => IAutoMovieResult<HumanFitExteriorReader, IAutoMovieMotionError> {
  const scene: IObstacle[] = [];
  for (const segment of obstacles) {
    const pose: IAutoMovieRigidTransform = {
      position: { ...segment.pose.position },
      rotation: { ...segment.pose.rotation },
    };
    for (const shape of segment.shapes)
      scene.push({
        index: scene.length,
        subject: segment.subject,
        part: segment.part,
        pose,
        shape,
        bounds: AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(pose),
        solid: AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid(shape)(pose),
      });
  }
  // The cold query admits both cores at every call. A fixed obstacle's core is
  // admitted on its first close pair and a moving core once for its pose; the
  // query itself keeps the cold simplex (Jolt 7f019b7 `GJKClosestPoint.h`
  // separates fixed support data from the threshold query the same way).
  const gjk: AutoMovieEnginePhysicsGjkTypes.IAdmittedQueries =
    AutoMovieEnginePhysics.preparePhysicalShapeGjkAdmitted(influence);
  const admitted: Map<
    number,
    AutoMovieEnginePhysicsGjkTypes.IAdmittedSolid | undefined
  > = new Map();
  const admitObstacle = (
    obstacle: IObstacle,
  ): AutoMovieEnginePhysicsGjkTypes.IAdmittedSolid | undefined => {
    if (!admitted.has(obstacle.index))
      admitted.set(obstacle.index, gjk.admit(obstacle.solid));
    return admitted.get(obstacle.index);
  };
  scene.sort(
    (a: IObstacle, b: IObstacle): number => a.bounds.min.x - b.bounds.min.x,
  );
  return (
    segments: readonly Pick<
      IAutoMovieMotionHumanColliders.IPlaced,
      "bone" | "shapes"
    >[],
  ): IAutoMovieResult<HumanFitExteriorReader, IAutoMovieMotionError> => {
    const posed: Set<AutoMovieHumanoidBone> = new Set();
    if (contacts !== undefined)
      for (const segment of segments)
        if (segment.shapes.length !== 0) posed.add(segment.bone);
    const binding: ReturnType<typeof bindContacts> | undefined =
      contacts === undefined || contacts.length === 0 ? undefined : bindContacts(scene, contacts, posed);
    const held: IHeld | undefined = binding?.value;
    const moving: IMovingShape[][] = segments.map((segment: (typeof segments)[number], s: number): IMovingShape[] => {
      const selected: readonly IHeldMember[] =
        held?.members.filter(
          (member: IHeldMember): boolean => member.bone === segment.bone,
        ) ?? [];
      const ordinary: IObstacle[] = scene.filter(
        (obstacle: IObstacle): boolean =>
          selected.every(
            (member: IHeldMember): boolean => member.obstacle !== obstacle,
          ),
      );
      const margin: number | undefined =
        clearance?.bones.includes(segment.bone) === true
          ? clearance.distance
          : undefined;
      return segment.shapes.map(
        (shape: IAutoMoviePhysicalShape, i: number): IMovingShape => ({
          bounds: AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape),
          solid: AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid(shape),
          held: selected.map(({ groups, obstacle }: IHeldMember): IMovingShape["held"][number] => ({
            groups,
            measure: prepareMeasurePair(segment.bone, shape, s, i, obstacle),
          })),
          ordinary: ordinary.map((obstacle: IObstacle): IMovingShape["ordinary"][number] => ({
            obstacle,
            measure: prepareMeasurePair(
              segment.bone,
              shape,
              s,
              i,
              obstacle,
              margin,
            ),
          })),
        }),
      );
    });
    function read(
      placed: readonly IAutoMovieMotionHumanColliders.IPlaced[],
    ): IHumanFitExteriorPair[] {
      const result: IHumanFitExteriorPair[] = [];
      const nearest: (IHumanFitExteriorPair | undefined)[] =
        held === undefined ? [] : new Array(held.groups.length);
      for (const [s, { pose }] of placed.entries())
        for (const {
          bounds: boundsOf,
          solid: solidOf,
          held: selected,
          ordinary,
        } of moving[s]!) {
          for (const { groups, measure } of selected) {
            const pair: IHumanFitExteriorPair = measure(pose);
            for (const group of groups) {
              const previous: IHumanFitExteriorPair | undefined =
                nearest[group];
              if (
                previous === undefined ||
                pair.contact.distance < previous.contact.distance
              )
                nearest[group] = pair;
            }
            if (pair.contact.distance < influence) result.push(pair);
          }
          const bounds: IAutoMoviePhysicalShapeBounds.IResult = boundsOf(pose);
          const close: IMovingPair[] = [];
          for (const other of ordinary) {
            const { min, max }: IObstacle["bounds"] = other.obstacle.bounds;
            if (min.x - bounds.max.x >= influence) break;
            if (
              bounds.min.x - max.x >= influence ||
              min.y - bounds.max.y >= influence ||
              bounds.min.y - max.y >= influence ||
              min.z - bounds.max.z >= influence ||
              bounds.min.z - max.z >= influence
            )
              continue;
            close.push(other);
          }
          if (close.length === 0) continue;

          // A positive GJK query target lets zero-radius cores find a
          // separator. An uncertified bound reaches the signed query.
          const solid: AutoMovieEnginePhysicsGjkTypes.IAdmittedSolid | undefined =
            gjk.admit(solidOf(pose));
          for (const { obstacle, measure } of close) {
            if (gjk.query(solid, admitObstacle(obstacle)).lower >= influence)
              continue;
            const pair: IHumanFitExteriorPair = measure(pose);
            if (pair.contact.distance >= influence) continue;
            result.push(pair);
          }
        }
      if (held !== undefined)
        for (const pair of nearest) {
          if (pair === undefined)
            throw new Error("The admitted contact lost a shape in its fixed collider layout");
          if (pair.held === true) continue;
          pair.held = true;
          if (pair.contact.distance >= influence) result.push(pair);
        }
      return result;
    }
    return binding === undefined ? { success: true, value: read } : { ...binding, value: read };
  };
}
