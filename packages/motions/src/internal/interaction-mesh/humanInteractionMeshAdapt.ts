import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanInteractionMesh,
  IAutoMovieResult,
  IAutoMovieTetrahedralizedMesh,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_BODY_FIT_TOLERANCE } from "../body-fit/HUMAN_BODY_FIT_TOLERANCE";
import type { HumanInteractionMeshLaplacianRow } from "./HumanInteractionMeshLaplacianRow";
import { HumanInteractionMeshStep } from "./HumanInteractionMeshStep";
import type { IHumanInteractionMeshSideSide } from "./IHumanInteractionMeshSideSide";
import type { IInteractionMeshAnchorAxis } from "./IInteractionMeshAnchorAxis";
import type { IInteractionMeshContactAxis } from "./IInteractionMeshContactAxis";
import type { IInteractionMeshEvaluation } from "./IInteractionMeshEvaluation";
import type { IInteractionMeshLaplace } from "./IInteractionMeshLaplace";
import type { IInteractionMeshModel } from "./IInteractionMeshModel";
import { INTERACTION_MESH_AXES } from "./INTERACTION_MESH_AXES";
import { INTERACTION_MESH_NEAR } from "./INTERACTION_MESH_NEAR";
import { INTERACTION_MESH_PENALTY_GROWTH } from "./INTERACTION_MESH_PENALTY_GROWTH";
import { INTERACTION_MESH_STIFFNESS_LIMIT } from "./INTERACTION_MESH_STIFFNESS_LIMIT";
import type { InteractionMeshEvaluate } from "./InteractionMeshEvaluate";
import { flatInteractionMeshPoints } from "./flatInteractionMeshPoints";
import { humanInteractionMeshLaplacianRows } from "./humanInteractionMeshLaplacianRows";
import { humanInteractionMeshShape } from "./humanInteractionMeshShape";
import { humanInteractionMeshSideRecord } from "./humanInteractionMeshSideRecord";
import { interactionMeshStiffnessFloor } from "./interactionMeshStiffnessFloor";
import { offsetInteractionMeshPoint } from "./offsetInteractionMeshPoint";
import { prepareBalanceHumanInteractionMeshStep } from "./prepareBalanceHumanInteractionMeshStep";
import { prepareHumanInteractionMeshSideLimit } from "./prepareHumanInteractionMeshSideLimit";
import { prepareInteractionMeshBone } from "./prepareInteractionMeshBone";
import { prepareInteractionMeshCoordinate } from "./prepareInteractionMeshCoordinate";
import { prepareInteractionMeshEvaluate } from "./prepareInteractionMeshEvaluate";
import { prepareInteractionMeshPoints } from "./prepareInteractionMeshPoints";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Adapt a key pose.
 *
 * @param props The key pose's points, the target bones and contacts, and the
 *   start.
 * @returns The adapted points and mesh, or a finding for too few points or
 *   constraints that cannot be met while preserving the recorded sides.
 * @throws When a prepared index is out of range or a bone length is nonpositive.
 */
export function humanInteractionMeshAdapt(
  props: IAutoMovieMotionHumanInteractionMesh.IProps,
): IAutoMovieResult<IAutoMovieMotionHumanInteractionMesh.IResult, IAutoMovieMotionError, null> {
  const n: number = props.reference.length;
  if (n < 4)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "pose",
      value: n,
      reason: "an interaction mesh needs at least four points",
      fix: "give the key poses at least four resolved joints in total",
    });
  function inside(index: number): boolean {
    return index >= 0 && index < n;
  }
  for (const bone of props.bones)
    if (bone.length <= 0 || !inside(bone.from) || !inside(bone.to))
      throw new Error(
        `A bone ${bone.from}-${bone.to} needs two points and a positive length`,
      );
  for (const contact of props.contacts)
    if (!inside(contact.a) || !inside(contact.b))
      throw new Error(`A contact ${contact.a}-${contact.b} needs two points`);
  for (const anchor of props.anchors ?? [])
    if (!inside(anchor.index))
      throw new Error(`An anchor ${anchor.index} needs a point in the mesh`);
  const mesh: IAutoMovieTetrahedralizedMesh =
    props.mesh ?? AutoMovieEngineMath.tetrahedralizeDelaunay(props.reference);
  const neighbours: number[][] = AutoMovieEngineMath.delaunayNeighbours(
    mesh,
    n,
  );
  const extent: number = Math.max(
    ...props.reference.map((p: IAutoMovieVector3): number =>
      Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)),
    ),
    Number.MIN_VALUE,
  );
  const accuracy: number = HUMAN_BODY_FIT_TOLERANCE;
  const contactOffsets: number[][] = props.contacts.map(
    offsetInteractionMeshPoint,
  );
  const anchors: IInteractionMeshAnchorAxis[] = [];
  // Drake InverseKinematics::AddPositionConstraint with equal world bounds.
  // https://github.com/RobotLocomotion/drake/blob/a09e1934c7efe9350ce61edb978375f6c9386862/multibody/inverse_kinematics/inverse_kinematics.cc#L75-L84
  for (const { index, point } of props.anchors ?? []) {
    anchors.push({ index: [3 * index], target: point.x });
    anchors.push({ index: [3 * index + 1], target: point.y });
    anchors.push({ index: [3 * index + 2], target: point.z });
  }

  const rows: HumanInteractionMeshLaplacianRow[] =
    humanInteractionMeshLaplacianRows(props.reference, neighbours, props.bones);
  const reference: Float64Array = flatInteractionMeshPoints(props.reference);
  const sides: IHumanInteractionMeshSideSide[] = humanInteractionMeshSideRecord(
    mesh,
    props.reference,
    extent,
    accuracy,
  );
  const sideLimit: ReturnType<typeof prepareHumanInteractionMeshSideLimit> =
    prepareHumanInteractionMeshSideLimit(sides);
  const baseStiffness: number = Math.max(
    Number.EPSILON,
    rows.reduce(
      (sum: number, row: HumanInteractionMeshLaplacianRow): number =>
        sum + row.reduce((s: number, entry): number => s + entry.value ** 2, 0),
      0,
    ) / n,
  );

  // Cartesian components share each immutable Laplacian row. Only their
  // residuals change while the deformation is solved.
  const laplace: IInteractionMeshLaplace[] = rows.flatMap(
    (row: HumanInteractionMeshLaplacianRow): IInteractionMeshLaplace[] =>
      INTERACTION_MESH_AXES.map((axis: number): IInteractionMeshLaplace => {
        const index: number[] = row.map(
          (entry): number => 3 * entry.point + axis,
        );
        const coef: number[] = row.map((entry): number => entry.value);
        const read: IInteractionMeshLaplace["read"] = prepareInteractionMeshCoordinate(
          index,
          coef,
        );
        return { index, coef, read, goal: read(reference) };
      }),
  );
  const evaluate: InteractionMeshEvaluate = prepareInteractionMeshEvaluate(
    laplace,
    props.bones.map(prepareInteractionMeshBone),
    props.contacts.flatMap(
      (
        contact: IAutoMovieMotionHumanInteractionMesh.IContact,
        i: number,
      ): IInteractionMeshContactAxis[] =>
        INTERACTION_MESH_AXES.map((axis: number): IInteractionMeshContactAxis => {
          const a: number = 3 * contact.a + axis;
          const b: number = 3 * contact.b + axis;
          return { a, b, offset: contactOffsets[i]![axis]!, index: [a, b] };
        }),
    ),
    anchors,
    sides,
    INTERACTION_MESH_NEAR * extent,
  );
  const points: ReturnType<typeof prepareInteractionMeshPoints> = prepareInteractionMeshPoints(
    n,
  );
  function feasible(at: IInteractionMeshEvaluation): boolean {
    return at.worst <= accuracy && at.flipped === 0;
  }
  const original: IInteractionMeshEvaluation = evaluate.energy(
    reference,
    baseStiffness,
    baseStiffness,
    [],
  );
  if (feasible(original))
    return { success: true, value: {
      points: props.reference.map(
        (point: IAutoMovieVector3): IAutoMovieVector3 => ({ ...point }),
      ),
      mesh,
    } };

  // Starting from the authored geometric guess where its sides allow,
  // tighten the equality penalty between converged sparse local solves.
  // The barrier coefficient stays fixed throughout each line search.
  let x: Float64Array = reference;
  let current: IInteractionMeshEvaluation = original;
  if (props.start !== undefined) {
    const guess: Float64Array = flatInteractionMeshPoints(props.start);
    const observed: IInteractionMeshEvaluation = evaluate.energy(
      guess,
      baseStiffness,
      baseStiffness,
      [],
    );
    if (observed.flipped === 0) {
      x = guess;
      current = observed;
    }
  }
  if (props.bones.length === 0 || props.start === undefined) {
    const direct: Float64Array | undefined = humanInteractionMeshShape(
      props.bones,
      props.contacts,
      reference,
    );
    if (direct !== undefined) {
      const displacement: Float64Array = direct.map(
        (coordinate: number, i: number): number => coordinate - x[i]!,
      );
      const safe: number = sideLimit(x, displacement);
      const candidate: Float64Array =
        safe === 1
          ? direct
          : x.map(
              (v: number, i: number): number => v + safe * displacement[i]!,
            );
      const observed: IInteractionMeshEvaluation = evaluate.energy(
        candidate,
        baseStiffness,
        baseStiffness,
        [],
      );
      if (feasible(observed)) return { success: true, value: { points: points(candidate), mesh } };
      if (
        props.start === undefined &&
        observed.flipped === 0 &&
        observed.worst < current.worst
      ) {
        x = candidate;
        current = observed;
      }
    }
  }
  const lowerBarrier: number = interactionMeshStiffnessFloor(
    baseStiffness,
    extent,
    accuracy,
  );
  const upperBarrier: number = INTERACTION_MESH_STIFFNESS_LIMIT * lowerBarrier;
  let stiffness: number = lowerBarrier;
  // Start halfway between the Laplacian scale and the penalty whose
  // quadratic energy gives the whole extent the target accuracy.
  let penalty: number = baseStiffness * (extent / accuracy);
  const largest: number = baseStiffness * (extent / accuracy) ** 2;
  const limit: number = Math.sqrt(Number.EPSILON) * extent;
  const balance: ReturnType<typeof prepareBalanceHumanInteractionMeshStep> =
    prepareBalanceHumanInteractionMeshStep(x.length);
  // The loop gate reads only feasibility, independent of either
  // stiffness. Its first model evaluates the energy with its own weights.
  for (let round: number = 0; round < x.length && !feasible(current); round++) {
    const { evaluation, terms, near }: IInteractionMeshModel = evaluate.model(
      x,
      penalty,
      round === 0 ? 1 : stiffness,
    );
    current = evaluation;
    if (round === 0) {
      const constraints: number =
        laplace.length +
        props.bones.length +
        3 * props.contacts.length +
        anchors.length;
      stiffness = Math.min(
        upperBarrier,
        Math.max(
          lowerBarrier,
          balance(terms, constraints),
        ),
      );
      for (let i: number = constraints; i < terms.length; i++) {
        terms[i]!.slope *= stiffness;
        terms[i]!.curvature *= stiffness;
      }
      current.energy += (stiffness - 1) * current.barrier;
    }
    const displacement: Float64Array = HumanInteractionMeshStep(
      x.length,
      terms,
      baseStiffness,
    );
    const magnitude: number = displacement.reduce(
      (maximum: number, value: number): number =>
        Math.max(maximum, Math.abs(value)),
      0,
    );
    let fraction: number = sideLimit(x, displacement);
    let moved: boolean = false;
    while (fraction * magnitude > limit) {
      const candidate: Float64Array = Float64Array.from(
        x,
        (value: number, i: number): number =>
          value + fraction * displacement[i]!,
      );
      const result: IInteractionMeshEvaluation = evaluate.energy(
        candidate,
        penalty,
        stiffness,
        near,
      );
      if (result.energy < current.energy || feasible(result)) {
        if (result.closing) stiffness = Math.min(upperBarrier, 2 * stiffness);
        const settled: boolean =
          Math.abs(result.worst - current.worst) <= limit;
        x = candidate;
        current = result;
        moved = true;
        if (settled && penalty < largest)
          penalty = Math.min(largest, penalty * INTERACTION_MESH_PENALTY_GROWTH);
        break;
      }
      // Li et al. §4.4's line search halves the fraction after each trial.
      fraction /= 2;
    }
    if (!moved) {
      if (penalty >= largest) break;
      penalty = Math.min(largest, penalty * INTERACTION_MESH_PENALTY_GROWTH);
    }
  }
  if (!feasible(current))
    return refuseHumanMotion({
      kind: "reach",
      axis: "pose",
      value: { residual: current.worst, inverted: current.flipped },
      reason: `the interaction mesh could not fit the contacts, anchors and bone lengths (${current.worst} m residual, ${current.flipped} inverted tetrahedra)`,
      fix: "bring the key pose closer to the requested contacts and anchors",
    });
  return { success: true, value: { points: points(x), mesh } };
}
