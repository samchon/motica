import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type AutoMovieEnginePhysicsFaceContactTypes,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieGeometryError,
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { rotateBetweenUnitDirections } from "../articulated-placement/rotateBetweenUnitDirections";
import { equineBreathingDisplay } from "../quadruped-anatomy/equineBreathingDisplay";
import { UP } from "../world-axes/UP";
import type { IQuadrupedFootingGeometry } from "./IQuadrupedFootingGeometry";
import type { IQuadrupedFootingPatch } from "./IQuadrupedFootingPatch";
import type { IQuadrupedFootingPlaneFrame } from "./IQuadrupedFootingPlaneFrame";
import type { IQuadrupedFootingSource } from "./IQuadrupedFootingSource";
import type { IQuadrupedFootingSurface } from "./IQuadrupedFootingSurface";
import type { QuadrupedFootingPartCheck } from "./QuadrupedFootingPartCheck";
import type { QuadrupedFootingSolidCheck } from "./QuadrupedFootingSolidCheck";
import type { QuadrupedFootingVerify } from "./QuadrupedFootingVerify";
import { QuadrupedObstacleShape } from "./QuadrupedObstacleShape";
import { coversQuadrupedFootingPlane } from "./coversQuadrupedFootingPlane";
import { displayQuadrupedFootingPart } from "./displayQuadrupedFootingPart";
import { frameQuadrupedFootingPlane } from "./frameQuadrupedFootingPlane";
import { heightQuadrupedFootingPlane } from "./heightQuadrupedFootingPlane";
import { orderedQuadrupedFootingInterval } from "./orderedQuadrupedFootingInterval";
import { prepareQuadrupedFootingClip } from "./prepareQuadrupedFootingClip";
import { prepareQuadrupedFootingOverlap } from "./prepareQuadrupedFootingOverlap";
import { prepareQuadrupedRestFloor } from "./prepareQuadrupedRestFloor";
import { prepareQuadrupedFootingPartFrame } from "./prepareQuadrupedFootingPartFrame";
import { solidQuadrupedFootingClip } from "./solidQuadrupedFootingClip";

/** Snapshot the route's requested terrain and make its two independent queries. */
export function prepareQuadrupedFootingArchetype(
  archetype: string,
  scene: AutoMovieArchetypeQuadrupedFooting.IScene | undefined,
  sliding: boolean,
  source?: IQuadrupedFootingSource,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedFooting.IPlan | undefined> {
  if (scene === undefined) return { success: true, value: undefined };
  const errors: IAutoMovieArchetypeError[] = [];
  const warnings: IAutoMovieArchetypeError[] = [];
  if (sliding)
    errors.push(refusal(
      "Authored terrain cannot be combined with a level slide stop.",
      scene,
    ));
  const { planes, poles = [], swingLift = 0 } = structuredClone(scene);
  if (planes.length === 0 || swingLift < 0)
    errors.push(refusal(
      "The scene needs named support planes and a nonnegative swing lift.",
      scene,
    ));
  const names: string[] = [];
  const surfaces: IQuadrupedFootingSurface[] = [];
  for (const [index, plane] of planes.entries()) {
    name(plane.id);
    const ordered: boolean = orderedQuadrupedFootingInterval(plane.x) && orderedQuadrupedFootingInterval(plane.z);
    if (!ordered) errors.push(refusal("A support plane needs ordered bounds.", plane.id));
    const invalidYield: boolean =
      plane.yield !== undefined &&
      (plane.yield.depth < 0 || plane.yield.source.length === 0);
    if (invalidYield)
      errors.push(refusal(
        "A yielding plane needs a nonnegative depth and its source.",
        plane.id,
      ));
    if (!ordered || invalidYield) continue;
    const { normal, frame }: IQuadrupedFootingPlaneFrame = frameQuadrupedFootingPlane(plane);
    const clearance = prepareQuadrupedFootingClip(plane, frame);
    const axis: string = `footing.planes[${index}]`;
    function describe(source: IAutoMovieGeometryError): IAutoMovieArchetypeError {
      return { ...source, domain: "archetype", kind: "site", archetype, axis, path: axis, feasible: null, source };
    }
    for (const warning of clearance.warnings ?? []) warnings.push(describe(warning));
    if (!clearance.success) {
      for (const error of clearance.errors) errors.push(describe(error));
      continue;
    }
    surfaces.push({
      plane,
      normal,
      frame,
      clearance: clearance.value,
    });
  }
  for (const pole of poles) {
    name(pole.id);
    if (
      AutoMovieEngineVector3.distance(pole.from, pole.to) <= 0 ||
      pole.radius <= 0
    )
      errors.push(refusal(
        "A pole needs two distinct world points and a positive radius.",
        pole.id,
      ));
  }
  if (errors.length !== 0) return { ...refusedArchetypeConstruction(errors), warnings };
  const deepest: number = Math.max(
    0,
    ...surfaces.map(({ plane }): number => plane.yield?.depth ?? 0),
  );
  const prepared: AutoMovieArchetype.IAdmission<QuadrupedFootingVerify> =
    source === undefined ? { success: true, value: verify } : prepareVerify(source);
  warnings.push(...(prepared.warnings ?? []));
  if (!prepared.success) return { ...prepared, warnings };
  const verifyModel: QuadrupedFootingVerify = prepared.value;
  const value: AutoMovieArchetypeQuadrupedFooting.IPlan = {
    swingLift: swingLift + deepest,
    poles,
    surfaceAt,
    landing,
    verify: (animal, placement) => {
      if (placement.scale.x !== 1 || placement.scale.y !== 1 || placement.scale.z !== 1)
        return refusedArchetypeConstruction([refusal("Footing needs a rigid world placement.", placement.scale)]);
      return verifyModel(animal, placement);
    },
  };
  return { success: true, value, warnings };

  function verify(animal: IQuadrupedFootingGeometry, placement: IAutoMovieTransform): AutoMovieArchetype.IAdmission<null> {
    const display: AutoMovieArchetypeQuadruped.IBreathingDisplay | undefined =
      equineBreathingDisplay(animal);
    let findings: IAutoMovieArchetypeError[] | undefined;
    for (const part of animal.parts) {
      const error: IAutoMovieArchetypeError | undefined = verifyPart(part, animal.convexCells, placement, display);
      if (error !== undefined) (findings ??= []).push(error);
    }
    return findings === undefined
      ? { success: true, value: null }
      : refusedArchetypeConstruction(findings);
  }

  /**
   * Rig poses preserve part order and geometry. A declared flexible span
   * alone supplies a live cylinder, whose length follows its two anchors.
   */
  function prepareVerify(source: IQuadrupedFootingSource): AutoMovieArchetype.IAdmission<QuadrupedFootingVerify> {
    const display: AutoMovieArchetypeQuadruped.IBreathingDisplay | undefined =
      equineBreathingDisplay(source);
    const flexible: ReadonlySet<string> = new Set(
      source.spans.map(
        (span: IQuadrupedFootingSource["spans"][number]): string => span.id,
      ),
    );
    const checks: QuadrupedFootingPartCheck[] = [];
    for (const [index, part] of source.parts.entries()) {
        if (flexible.has(part.id)) {
          checks.push((animal, placement) =>
            verifyPart(animal.parts[index]!, animal.convexCells, placement, display));
          continue;
        }
        // A part skin's joint parts are its solids.
        const cells: AutoMovieArchetypeConvexCell.Table = source.convexCells;
        if (displayQuadrupedFootingPart(part, cells, display?.ribcage)) continue;
        if (
          part.geometry.type !== "primitive" &&
          cells.get(part.id)?.geometry !== part.geometry
        ) {
          errors.push(missingSolid(part.id));
          continue;
        }
        if (part.geometry.type === "primitive" && part.geometry.shape.type === "plane") {
          checks.push((animal) => animal.parts[index]!.transform === null ? missingSolid(part.id) : undefined);
          continue;
        }
        const check: QuadrupedFootingSolidCheck = prepareSolid(part, cells);
        const rigid: ReturnType<typeof prepareQuadrupedFootingPartFrame> =
          prepareQuadrupedFootingPartFrame(part, display);
        checks.push((animal, placement) => {
          const transform: IAutoMovieTransform | null = animal.parts[index]!.transform;
          return transform === null
            ? missingSolid(part.id)
            : check(AutoMovieArchetypeFrame.compose(placement, rigid(transform)));
        });
    }
    if (errors.length !== 0) return refusedArchetypeConstruction(errors);
    const read: QuadrupedFootingVerify = (animal, placement) => {
      let findings: IAutoMovieArchetypeError[] | undefined;
      for (const check of checks) {
        const error: IAutoMovieArchetypeError | undefined = check(animal, placement);
        if (error !== undefined) (findings ??= []).push(error);
      }
      return findings === undefined
        ? { success: true, value: null }
        : refusedArchetypeConstruction(findings);
    };
    return { success: true, value: read };
  }

  function verifyPart(
    part: IAutoMovieModelPart,
    cells: AutoMovieArchetypeConvexCell.Table | undefined,
    placement: IAutoMovieTransform,
    display: AutoMovieArchetypeQuadruped.IBreathingDisplay | undefined,
  ): IAutoMovieArchetypeError | undefined {
    // A part skin's joint parts are its solids.
    if (displayQuadrupedFootingPart(part, cells, display?.ribcage)) return;
    if (
      part.transform === null ||
      (part.geometry.type !== "primitive" && cells?.get(part.id)?.geometry !== part.geometry)
    )
      return missingSolid(part.id);
    if (part.geometry.type === "primitive" && part.geometry.shape.type === "plane") return;
    const rigid: ReturnType<typeof prepareQuadrupedFootingPartFrame> =
      prepareQuadrupedFootingPartFrame(part, display);
    return prepareSolid(part, cells)(
      AutoMovieArchetypeFrame.compose(placement, rigid(part.transform)),
    );
  }

  function missingSolid(id: string): IAutoMovieArchetypeError {
    return refusal(
      "Footing needs transformed rigid parts with matching solids.",
      id,
    );
  }

  function prepareSolid(
    part: IAutoMovieModelPart,
    cells: AutoMovieArchetypeConvexCell.Table | undefined,
  ): QuadrupedFootingSolidCheck {
    const lowest: ReturnType<typeof prepareQuadrupedRestFloor> =
      prepareQuadrupedRestFloor(part, cells);
    const solid: AutoMovieEnginePhysicsFaceContactTypes.Shape | undefined =
      solidQuadrupedFootingClip(part, cells);
    const patches: readonly IQuadrupedFootingPatch[] = surfaces.map(
      ({ plane, frame, clearance }: IQuadrupedFootingSurface): IQuadrupedFootingPatch => ({
        plane,
        frame,
        clearance: clearance(solid),
        depth: plane.yield?.depth ?? 0,
      }),
    );
    const distanceAt: ((pose: IAutoMovieRigidTransform) => AutoMovieEnginePhysics.SegmentDistance) | undefined =
      poles.length === 0
        ? undefined
        : AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(
            QuadrupedObstacleShape(part, cells),
          );
    return (world: IAutoMovieTransform): IAutoMovieArchetypeError | undefined => {
      const overlaps = prepareQuadrupedFootingOverlap(lowest, world);
      const pose: IAutoMovieRigidTransform = {
        position: world.translation,
        rotation: world.rotation,
      };
      const roundoff: number =
          256 * Number.EPSILON *
          Math.max(1, AutoMovieEngineVector3.length(world.translation));
      for (const { plane, frame, clearance, depth } of patches)
          if (
            overlaps(plane) &&
            lowest(AutoMovieArchetypeFrame.compose(frame, world)) < -depth - roundoff &&
            clearance(pose) < -depth - roundoff
          )
            return refusal(
              `Actual ${part.id} enters named surface ${plane.id}.`,
              plane.id,
            );
      const distance: AutoMovieEnginePhysics.SegmentDistance | undefined =
          distanceAt?.(pose);
      if (distance !== undefined)
          for (const pole of poles)
            if (distance(pole.from, pole.to) < pole.radius - roundoff)
              return refusal(
                `Actual ${part.id} intersects the clearance of ${pole.id}.`,
                pole.id,
              );
      return undefined;
    };
  }
  /**
   * Give each terrain component one stable public diagnostic identity.
   */
  function name(id: string): void {
    if (id.length === 0 || names.includes(id))
      errors.push(refusal("Terrain names must be nonempty and unique.", id));
    else names.push(id);
  }

  /**
   * Choose the topmost real patch below the footprint and orient the carried
   * axes.
   */
  function landing(
    point: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedFooting.ILanding> {
    const result: ReturnType<typeof surfaceAt> = surfaceAt(point);
    return result === undefined
      ? refusedArchetypeConstruction([{
          ...refusal("No authored surface covers this hoof landing.", point),
          location: { point },
        }])
      : {
          success: true,
          value: {
            ...result,
            rotation: AutoMovieEngineQuaternion.multiply(
              rotateBetweenUnitDirections(AutoMovieEngineQuaternion.rotateVector(rotation, UP), result.normal),
              rotation,
            ),
          },
        };
  }

  function surfaceAt(
    point: IAutoMovieVector3,
  ): Omit<AutoMovieArchetypeQuadrupedFooting.ILanding, "rotation"> | undefined {
    let result: ReturnType<typeof surfaceAt>;
    for (const { plane, normal } of surfaces) {
      if (!coversQuadrupedFootingPlane(plane, point)) continue;
      const y: number = heightQuadrupedFootingPlane(plane, point.x, point.z);
      if (result !== undefined && y <= result.point.y + result.depth) continue;
      const depth: number = plane.yield?.depth ?? 0;
      result = {
        surface: plane.id,
        depth,
        point: { ...point, y: y - depth },
        normal: { ...normal },
      };
    }
    return result;
  }

  /**
   * Carry the route's author-facing typed refusal contract.
   */
  function refusal(
    reason: string,
    value: unknown,
  ): IAutoMovieArchetypeError {
    return createArchetypeError({
      kind: "parameter",
      archetype,
      axis: "footing",
      value,
      feasible: null,
      reason,
      fix: "Supply reachable named surfaces and clear the authored obstacles.",
    });
  }
}
