import type {
  IAutoMoviePhysicalContactBinding,
  IAutoMoviePhysicalContactBindingRows,
  IAutoMoviePhysicalPointBound,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePoses,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { physicalContactBindingRows } from "../physical-contact-recording/physicalContactBindingRows";
import { prepareLinearizePhysicalInterval } from "../physical-joint-targets/prepareLinearizePhysicalInterval";
import { admitPhysicalPointBounds } from "../physical-point-bounds/admitPhysicalPointBounds";
import { preparePhysicalPointProjection } from "../physical-point-bounds/preparePhysicalPointProjection";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import { preparePhysicalContactSupportRows } from "../physical-support-planning/preparePhysicalContactSupportRows";
import type { IPhysicalContactPoseReference } from "./IPhysicalContactPoseReference";
import type { IPhysicalContactTargetRowsFixedSelf } from "./IPhysicalContactTargetRowsFixedSelf";
import type { IPhysicalContactTargetRowsPrepared } from "./IPhysicalContactTargetRowsPrepared";
import type { PhysicalContactTargetRowList } from "./PhysicalContactTargetRowList";
import type { PhysicalContactTargetRowsInput } from "./PhysicalContactTargetRowsInput";
import type { PhysicalContactTargetRowsPoseRead } from "./PhysicalContactTargetRowsPoseRead";
import type { PhysicalContactTargetRowsScope } from "./PhysicalContactTargetRowsScope";
import { deferPhysicalContactPreparation } from "./deferPhysicalContactPreparation";
import { preparePhysicalContactBindingRows } from "./preparePhysicalContactBindingRows";
import { preparePhysicalContactTargetRowsSelf } from "./preparePhysicalContactTargetRowsSelf";

/**
 * Prepare one body's geometry constraints against either its local pose map or
 * a common scene candidate.
 */
export function preparePhysicalContactTargetRows(
  fixed: Pick<PhysicalContactTargetRowsInput, "body" | "profiles" | "selfAvoidance" | "geometry" | "floor">,
): (
  moment: Omit<PhysicalContactTargetRowsInput, keyof typeof fixed>,
  readInitial: () => IAutoMovieResult<Record<string, IAutoMovieRigidTransform>, IAutoMoviePhysicalSimulationError, null>,
  scope?: PhysicalContactTargetRowsScope,
) => IAutoMovieResult<IPhysicalContactTargetRowsPrepared, IAutoMoviePhysicalSimulationError, null> {
  const profile: IAutoMoviePhysicalProfile = fixed.profiles[fixed.body]!;
  const supportOf = deferPhysicalContactPreparation(() =>
    preparePhysicalContactSupportRows({
      profile,
      body: fixed.body,
      geometry: fixed.geometry,
      floor: fixed.floor,
    }),
  );
  const selfOf = deferPhysicalContactPreparation(() =>
    preparePhysicalContactTargetRowsSelf(fixed, profile),
  );
  return (moment, readInitial, scope): IAutoMovieResult<IPhysicalContactTargetRowsPrepared, IAutoMoviePhysicalSimulationError, null> => {
    const input: PhysicalContactTargetRowsInput = { ...fixed, ...moment };
    const supportRows: PhysicalContactTargetRowList[] = supportOf()(
      input.supports ?? [],
    );
    const bounds: readonly IAutoMoviePhysicalPointBound[] =
    input.pointBounds ?? [];
    const admitted = admitPhysicalPointBounds(
      input.profiles,
      input.body,
      bounds,
      input.bindings.map(
        (binding: IAutoMoviePhysicalContactBinding): string => binding.id,
      ),
    );
    if (!admitted.success) return admitted;
    const initial = readInitial();
    if (!initial.success) return initial;
    const seed: Record<string, IAutoMovieRigidTransform> = initial.value;
    const key: (bone: string) => string =
      scope?.key ?? ((bone: string): string => bone);
    for (const [index, bound] of bounds.entries()) {
      const source = seed[key(bound.source.bone)];
      const receiver = bound.reference.body === input.body
        ? seed[key(bound.reference.bone)]
        : input.actual[bound.reference.body]?.[bound.reference.bone];
      if (source === undefined || receiver === undefined)
        return refusePhysicalSimulation({
          kind: "relationship", path: `$input.pointBounds[${index}]`, value: bound,
          expected: "world poses of both declared point relationship carriers",
          reason: `Point relationship ${bound.id} lacks a source or receiver pose.`,
          fix: "Provide the named bodies and segment poses in the current samples.",
          location: { subject: input.body },
        });
    }
    const bindings: IAutoMoviePhysicalContactBinding[] = input.bindings.filter(
    (binding: IAutoMoviePhysicalContactBinding): boolean => binding.weight > 0,
  );
    const prepared =
    scope === undefined
      ? physicalContactBindingRows({
          ...input,
          bindings,
          initial: seed,
        })
      : preparePhysicalContactBindingRows(
          { ...input, bindings, initial: seed },
          scope.resolve,
        );
    if (!prepared.success) return prepared;
    const relationships: IAutoMoviePhysicalContactBindingRows.IResult = prepared.value;
    const points: IPhysicalContactTargetRowsPrepared["points"] = bounds.map(
    (bound: IAutoMoviePhysicalPointBound): IPhysicalContactTargetRowsPrepared["points"][number] => {
      const sameBody: boolean = bound.reference.body === input.body;
      const peer: IPhysicalContactPoseReference | undefined = sameBody
        ? undefined
        : scope?.resolve(bound.reference.body, bound.reference.bone);
      const source: string = key(bound.source.bone);
      const other: string | undefined = sameBody
        ? key(bound.reference.bone)
        : peer?.key;
      const names: string[] =
        other === undefined || other === source ? [source] : [source, other];
      const projectPoint = preparePhysicalPointProjection(
        input.body, input.profiles, bound,
      );
      const linearizeInterval = prepareLinearizePhysicalInterval(
        bound.minimum, bound.maximum,
      );
      const project: PhysicalContactTargetRowsPoseRead<number> = (poses: IAutoMoviePoses): number =>
        projectPoint(
          peer?.key !== undefined
            ? {
                [bound.reference.body]: {
                  [bound.reference.bone]: peer.read(poses),
                },
              }
            : input.actual,
          scope?.local(poses) ?? poses,
        );
      const measure: PhysicalContactTargetRowsPoseRead<number[]> = (
        poses: IAutoMoviePoses,
      ): number[] => {
        const value: number = project(poses);
        return [
          ...(bound.minimum !== undefined
            ? [Math.min(0, value - bound.minimum)]
            : []),
          ...(bound.maximum !== undefined
            ? [Math.max(0, value - bound.maximum)]
            : []),
        ];
      };
      return {
        id: bound.id,
        rows: {
          bones: names,
          measure,
          linearize: (poses: IAutoMoviePoses): PhysicalContactTargetRowsPoseRead<number[]> => {
            const interval: (value: number) => number[] =
              linearizeInterval(project(poses));
            return (probe: IAutoMoviePoses): number[] =>
              interval(project(probe));
          },
        },
      };
    },
  );
    const fixedSelf: IPhysicalContactTargetRowsFixedSelf = selfOf();
    const self: PhysicalContactTargetRowList[] = fixedSelf.pairs.map((read) =>
      read(key),
    );
    const supports: PhysicalContactTargetRowList[] =
    scope === undefined ? supportRows : supportRows.map(scoped);
    const value: IPhysicalContactTargetRowsPrepared = {
    initial: seed,
    rows: [
      ...relationships.map(
        (relationship: (typeof relationships)[number]): PhysicalContactTargetRowList =>
          relationship.rows,
      ),
      ...points.map((point: (typeof points)[number]): PhysicalContactTargetRowList => point.rows),
      ...self,
      ...supports,
    ],
    bindings: relationships,
    points,
    iterations: Math.max(
      input.selfAvoidance?.iterations ?? 1,
      ...bindings.map(
        (binding: IAutoMoviePhysicalContactBinding): number =>
          binding.iterations,
      ),
      ...bounds.map(
        (bound: IAutoMoviePhysicalPointBound): number => bound.iterations,
      ),
    ),
    tolerance: Math.min(
      input.selfAvoidance?.tolerance ?? Infinity,
      ...bindings.map(
        (binding: IAutoMoviePhysicalContactBinding): number =>
          binding.tolerance,
      ),
      ...bounds.map(
        (bound: IAutoMoviePhysicalPointBound): number => bound.tolerance,
      ),
    ),
    coupledScalarRows:
      scope === undefined
        ? 0
        : fixedSelf.shapeCount +
          self.length +
          bindings.reduce(
            (sum: number, binding: IAutoMoviePhysicalContactBinding): number =>
              sum + (binding.kind === "contact" ? 3 : 1),
            0,
          ) +
          bounds.reduce(
            (sum: number, bound: IAutoMoviePhysicalPointBound): number =>
              sum +
              Number(bound.minimum !== undefined) +
              Number(bound.maximum !== undefined),
            0,
          ) +
          (input.supports ?? []).reduce(
            (
              sum: number,
              support: NonNullable<PhysicalContactTargetRowsInput["supports"]>[number],
            ): number =>
              sum +
              (support.patch
                ? 4 + (support.patch.floorPoints?.length ?? 0)
                : 3),
            0,
          ),
    };
    return { success: true, value };

    function scoped(row: PhysicalContactTargetRowList): PhysicalContactTargetRowList {
      return {
        bones: row.bones.map(key),
        rigidInvariant: row.rigidInvariant,
        measure: (poses: IAutoMoviePoses): number[] =>
          row.measure(scope!.local(poses)),
        linearize: (poses: IAutoMoviePoses): PhysicalContactTargetRowsPoseRead<number[]> => {
          const model: PhysicalContactTargetRowsPoseRead<number[]> = row.linearize(
            scope!.local(poses),
          );
          return (probe: IAutoMoviePoses): number[] =>
            model(scope!.local(probe));
        },
      };
    }
  };
}
