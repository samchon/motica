import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalJointAxis,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSolvePhysicalTargetStep,
} from "@automovie/interface";

import { solvePhysicalTargetStep } from "../physical-joint-targets/solvePhysicalTargetStep";
import { PHYSICAL_TARGET_LIMITS } from "../physical-simulation/PHYSICAL_TARGET_LIMITS";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import { inverse, multiply } from "../rotation/quaternion";
import type { IPhysicalTargetForestInput } from "./IPhysicalTargetForestInput";
import type { IPhysicalTargetForestResult } from "./IPhysicalTargetForestResult";
import type { ISolvePhysicalTargetForestCoordinate } from "./ISolvePhysicalTargetForestCoordinate";
import { prepareSolvePhysicalTargetForestBuild } from "./prepareSolvePhysicalTargetForestBuild";
import { subtreeSolvePhysicalTargetForest } from "./subtreeSolvePhysicalTargetForest";

/**
 * Prepare the fit of metre residuals across one or more fixed-root articulation
 * trees. The caller supplies admitted topology and globally unique joint and
 * bone names. Coordinates are bounded joint radians. The projected poses keep
 * each pivot.
 * @returns The fit of one moment's targets, given its residual and
 * linearization.
 */
export function prepareSolvePhysicalTargetForest(
  fixed: Pick<IPhysicalTargetForestInput, "segments" | "joints" | "bones">,
): (
  moment: Omit<IPhysicalTargetForestInput, "segments" | "joints" | "bones">,
) => IAutoMovieResult<IPhysicalTargetForestResult, IAutoMoviePhysicalSimulationError, IPhysicalTargetForestResult | null> {
  // Whether every fitted bone is a declared segment.
  const declared: boolean =
    fixed.bones.length !== 0 &&
    fixed.bones.every((bone: string): boolean =>
      fixed.segments.some(
        (segment: Pick<IAutoMoviePhysicalSegment, "bone">): boolean =>
          segment.bone === bone,
      ),
    );
  const joints: IAutoMoviePhysicalJoint[] = fixed.joints.filter(
    (joint: IAutoMoviePhysicalJoint): boolean =>
      fixed.bones.includes(joint.child),
  );
  const coordinates: ISolvePhysicalTargetForestCoordinate[] = joints.flatMap(
    (
      joint: IAutoMoviePhysicalJoint,
      at: number,
    ): ISolvePhysicalTargetForestCoordinate[] =>
      joint.axes
        .filter(
          (axis: IAutoMoviePhysicalJointAxis): boolean =>
            axis.maximum > axis.minimum,
        )
        .map(
          (
            axis: IAutoMoviePhysicalJointAxis,
          ): ISolvePhysicalTargetForestCoordinate => ({ at, joint, axis }),
        ),
  );
  if (!declared)
    return () => refusePhysicalSimulation({
      kind: "target", path: "$input.bones", value: fixed.bones,
      expected: "one or more declared segments",
      reason: "The articulation solve cannot address the requested segments.",
      fix: "Select only declared segments with physical targets.",
    });
  if (coordinates.length > PHYSICAL_TARGET_LIMITS.coordinates)
    return () => refusePhysicalSimulation({
      kind: "budget", path: "$input.bones", value: coordinates.length,
      expected: `at most ${PHYSICAL_TARGET_LIMITS.coordinates} free coordinates`,
      reason: "The selected articulation exceeds the coordinate budget.",
      fix: "Reduce the number of adjustable segments or lock more joint coordinates.",
    });
  // The bones each joint carries and its coordinates' places, in the joints'
  // order.
  const descendants: string[][] = [];
  for (const joint of joints) {
    const subtree = subtreeSolvePhysicalTargetForest(fixed.joints, joint.child);
    if (subtree === null)
      return () => refusePhysicalSimulation({
        kind: "body", path: "$input.profile.joints", value: joint.id,
        expected: "one acyclic articulation tree below each selected joint",
        reason: "The articulated target solve found a repeated segment in its descendant tree.",
        fix: "Give every segment a single parent and remove cycles.",
      });
    descendants.push(subtree);
  }
  const places: number[][] = joints.map((): number[] => []);
  for (const [index, { at }] of coordinates.entries()) places[at]!.push(index);
  const required = new Set(joints.flatMap((joint, index) => [joint.parent, ...descendants[index]!]));
  const build: (
    input: Omit<IPhysicalTargetForestInput, "segments" | "joints" | "bones">,
    parameters: readonly number[],
    base?: Readonly<Record<string, IAutoMovieRigidTransform>>,
    previous?: readonly number[],
  ) => Record<string, IAutoMovieRigidTransform> = prepareSolvePhysicalTargetForestBuild(
    joints,
    coordinates,
    places,
    descendants,
  );
  return (
    input: Omit<IPhysicalTargetForestInput, "segments" | "joints" | "bones">,
  ): IAutoMovieResult<IPhysicalTargetForestResult, IAutoMoviePhysicalSimulationError, IPhysicalTargetForestResult | null> => {
    if (input.iterations < 1 || input.iterations > 64)
      return invalid("settings", "iterations", input.iterations, "1–64 bounded updates");
    if (input.tolerance <= 0)
      return invalid("settings", "tolerance", input.tolerance, "a positive residual tolerance");
    const absent = [...required].find((bone) => !Object.hasOwn(input.targets, bone));
    if (absent !== undefined)
      return invalid("target", "targets", absent, "authored poses for the moving articulation and its parents");
    let values: number[] = coordinates.map(
    ({
      joint,
      axis,
    }: ISolvePhysicalTargetForestCoordinate): number => {
      const relative: IAutoMovieRigidTransform["rotation"] =
        multiply(
          inverse(
            multiply(
              input.targets[joint.parent]!.rotation,
              joint.parentFrame.rotation,
            ),
          ),
          multiply(
            input.targets[joint.child]!.rotation,
            joint.childFrame.rotation,
          ),
        );
      const angle: number =
        2 *
        Math.atan2(
          relative[axis.axis] * (relative.w < 0 ? -1 : 1),
          Math.abs(relative.w),
        );
      return Math.max(axis.minimum, Math.min(axis.maximum, angle));
    },
  );
    let targets: Record<string, IAutoMovieRigidTransform> = build(
      input,
      values,
    );
    let errors: number[] = input.measure(targets);
    if (errors.length === 0 || errors.length > PHYSICAL_TARGET_LIMITS.rows)
      return invalid("budget", "measure", errors.length,
        `1–${PHYSICAL_TARGET_LIMITS.rows} residual rows`);
    let iterations: number = 0;
    while (
    iterations < input.iterations &&
    Math.hypot(...errors) > input.tolerance &&
    coordinates.length
  ) {
      iterations++;
      const model: (
      poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
      moved?: readonly string[],
    ) => number[] = input.linearize?.(targets) ?? input.measure;
      const baseline: number[] = model(targets);
      if (baseline.length !== errors.length)
        return invalid("target", "linearize", baseline.length,
          `exactly ${errors.length} linearized rows`, acceptedState(iterations - 1));
    // One-sided columns: a row that is the least of several linear pieces
    // (a contact patch) has a different slope each way. The one-sided step
    // solves with each coordinate's slope on the side it moves to, re-solving
    // while a coordinate changes side, so its model is exact to first order
    // in the orthant the step lands in (the orthant-wise linearization of
    // Andrew and Gao 2007).
      function probe(index: number, direction: number): IAutoMovieResult<number[], IAutoMoviePhysicalSimulationError, null> {
        const { at, axis }: (typeof coordinates)[number] = coordinates[index]!;
        const room: number =
        direction > 0
          ? axis.maximum - values[index]!
          : values[index]! - axis.minimum;
        const step: number =
        room >= 1e-4
          ? direction * Math.min(1e-4, room)
          : -direction *
            Math.min(
              1e-4,
              direction > 0
                ? values[index]! - axis.minimum
                : axis.maximum - values[index]!,
            );
        if (step === 0) return { success: true, value: errors.map((): number => 0) };
        const shifted: number[] = [...values];
        shifted[index] = shifted[index]! + step;
        const residual: number[] = model(
          build(input, shifted, targets, values),
          descendants[at]!,
        );
        if (residual.length !== errors.length)
          return { ...invalid("target", "linearize", residual.length,
            `exactly ${errors.length} linearized rows`), value: null };
        return {
          success: true,
          value: residual.map(
            (value: number, row: number): number => (value - baseline[row]!) / step,
          ),
        };
      }
      const forward: number[][] = [];
      for (const index of coordinates.keys()) {
        const sampled = probe(index, 1);
        if (!sampled.success) return { ...sampled, value: acceptedState(iterations - 1) };
        forward.push(sampled.value);
      }
      const bounds: IAutoMovieSolvePhysicalTargetStep.IInput["coordinates"] =
      coordinates.map(
        (
          { axis }: (typeof coordinates)[number],
          index: number,
        ): IAutoMovieSolvePhysicalTargetStep.IInput["coordinates"][number] => ({
          value: values[index]!,
          minimum: axis.minimum,
          maximum: axis.maximum,
        }),
      );
      function solve(columns: number[][]): ReturnType<typeof solvePhysicalTargetStep> {
        return solvePhysicalTargetStep({
          columns,
          errors,
          coordinates: bounds,
          damping: 0.001,
        });
      }
    // The ordinary step reads every slope forward; when no backtrack of it
    // lowers the measured residual, the one-sided step is tried.
      const plain = solve(forward);
      if (!plain.success) return { ...plain, value: acceptedState(iterations - 1) };
      const ordinary: number[] = plain.value;
      function oneSided(): ReturnType<typeof solvePhysicalTargetStep> {
        const sides: number[] = coordinates.map((): number => 1);
        const backward: (number[] | undefined)[] = coordinates.map(
          (): undefined => undefined,
        );
        let delta: number[] = ordinary;
        for (let round: number = 0; round < coordinates.length; round++) {
          let changed: boolean = false;
          for (let index: number = 0; index < coordinates.length; index++) {
            const side: number = delta[index]! < 0 ? -1 : 1;
            if (side === sides[index]) continue;
            sides[index] = side;
            if (side < 0 && backward[index] === undefined) {
              const sampled = probe(index, -1);
              if (!sampled.success) return sampled;
              backward[index] = sampled.value;
            }
            changed = true;
          }
          if (!changed) break;
          const update = solve(
          coordinates.map(
            (_: (typeof coordinates)[number], index: number): number[] =>
              sides[index]! < 0 ? backward[index]! : forward[index]!,
          ),
        );
          if (!update.success) return update;
          delta = update.value;
        }
      // A coordinate still on the other side than its slope is held, so the
      // step stays inside the orthant its model describes.
        return {
          success: true,
          value: delta.map((value: number, index: number): number =>
            (value < 0 ? -1 : 1) === sides[index] ? value : 0,
          ),
        };
      }
      let accepted: boolean = false;
      const before: number = Math.hypot(...errors);
      for (const direction of [() => plain, oneSided]) {
        const update = direction();
        if (!update.success) return { ...update, value: acceptedState(iterations - 1) };
        const delta: number[] = update.value;
        const scale: number = Math.min(
          1,
          0.25 / Math.max(1e-30, Math.hypot(...delta)),
        );
        for (let backtrack: number = 0; backtrack < 8; backtrack++) {
          const candidate: number[] = values.map(
            (value: number, index: number): number =>
              Math.max(
                coordinates[index]!.axis.minimum,
                Math.min(
                  coordinates[index]!.axis.maximum,
                  value + delta[index]! * scale * 2 ** -backtrack,
                ),
              ),
          );
          const poses: Record<string, IAutoMovieRigidTransform> = build(
            input,
            candidate,
            targets,
            values,
          );
          const residual: number[] = input.measure(poses);
          if (residual.length !== errors.length)
            return invalid("target", "measure", residual.length,
              `exactly ${errors.length} residual rows`, acceptedState(iterations - 1));
          if (Math.hypot(...residual) >= before) continue;
          values = candidate;
          targets = poses;
          errors = residual;
          accepted = true;
          break;
        }
        if (accepted) break;
      }
      if (
      !accepted ||
      before - Math.hypot(...errors) <=
        64 * Number.EPSILON * Math.max(1, before)
    )
      break;
    }
    return { success: true, value: acceptedState(iterations) };

    function acceptedState(completed: number): IPhysicalTargetForestResult {
      return { targets, residual: Math.hypot(...errors), iterations: completed };
    }

    function invalid(
      kind: IAutoMoviePhysicalSimulationError["kind"],
      field: string,
      value: unknown,
      expected: string,
      accepted: IPhysicalTargetForestResult | null = null,
    ): IAutoMovieResult.IFailure<IPhysicalTargetForestResult | null, IAutoMoviePhysicalSimulationError> {
      return {
        ...refusePhysicalSimulation({
          kind, path: `$input.${field}`, value, expected,
          reason: `The articulated target solver cannot apply its ${field} input.`,
          fix: `Supply ${expected} consistently throughout the fitting step.`,
        }),
        value: accepted,
      };
    }
  };
}
