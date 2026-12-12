import type {
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMoviePoses,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareLinearizePhysicalSeparation } from "../compliant-contact/prepareLinearizePhysicalSeparation";
import { preparePhysicalGeometryContact } from "../physical-geometry/preparePhysicalGeometryContact";
import { preparePhysicalGeometryShape } from "../physical-geometry/preparePhysicalGeometryShape";
import { isPhysicalProfilePairExcluded } from "../physical-profile/isPhysicalProfilePairExcluded";
import type { BindSelfRow } from "./BindSelfRow";
import type { IPhysicalContactTargetRowsFixedSelf } from "./IPhysicalContactTargetRowsFixedSelf";
import type { IPreparePhysicalContactTargetRowsShape } from "./IPreparePhysicalContactTargetRowsShape";
import type { PhysicalContactTargetRowList } from "./PhysicalContactTargetRowList";
import type { PhysicalContactTargetRowsInput } from "./PhysicalContactTargetRowsInput";
import type { PhysicalContactTargetRowsPoseRead } from "./PhysicalContactTargetRowsPoseRead";

export function preparePhysicalContactTargetRowsSelf(
  fixed: Pick<PhysicalContactTargetRowsInput, "body" | "selfAvoidance" | "geometry">,
  profile: IAutoMoviePhysicalProfile,
): IPhysicalContactTargetRowsFixedSelf {
  const shapes: IPreparePhysicalContactTargetRowsShape[] =
    profile.segments.flatMap((segment: IAutoMoviePhysicalSegment) =>
      segment.shapes.map((shape: IAutoMoviePhysicalShape) => ({
        bone: segment.bone,
        shape,
      })),
    );
  const pairs: BindSelfRow[] = [];
  if (!fixed.selfAvoidance) return { shapeCount: shapes.length, pairs };
  const prepared: (ReturnType<typeof preparePhysicalGeometryShape> | undefined)[] = [];
  function geometryAt(index: number): ReturnType<typeof preparePhysicalGeometryShape> {
    prepared[index] ??= preparePhysicalGeometryShape(fixed.geometry, {
      body: fixed.body,
      ...shapes[index]!,
    });
    return prepared[index]!;
  }
  for (const [first, a] of shapes.entries())
    for (let second = first + 1; second < shapes.length; ++second) {
      const b: IPreparePhysicalContactTargetRowsShape = shapes[second]!;
      if (isPhysicalProfilePairExcluded(profile, a.bone, b.bone)) continue;
      const geometryA = geometryAt(first);
      const geometryB = geometryAt(second);
      const contact = preparePhysicalGeometryContact(
        fixed.geometry,
        geometryA,
        geometryB,
      );
      const linearize = prepareLinearizePhysicalSeparation(
        fixed.geometry,
        geometryA.collider,
        geometryB.collider,
      );
      pairs.push((key): PhysicalContactTargetRowList => {
        const left: string = key(a.bone);
        const right: string = key(b.bone);
        return {
          bones: left === right ? [left] : [left, right],
          rigidInvariant: true,
          measure: (poses: IAutoMoviePoses): number[] => [
            Math.min(
              0,
              contact(poses[left]!, poses[right]!, 0)?.separation ?? 0,
            ),
          ],
          linearize: (poses: IAutoMoviePoses): PhysicalContactTargetRowsPoseRead<number[]> => {
            const firstPose: IAutoMovieRigidTransform = poses[left]!;
            const secondPose: IAutoMovieRigidTransform = poses[right]!;
            const model = linearize(
              firstPose,
              secondPose,
              contact(firstPose, secondPose, 0),
            );
            return (probe: IAutoMoviePoses): number[] => [
              model(probe[left]!, probe[right]!),
            ];
          },
        };
      });
    }
  return { shapeCount: shapes.length, pairs };
}
