import {
  AutoMovieEngineEntity,
  AutoMovieEngineFilmTolerance,
  type AutoMovieEngineGroundImprint,
  AutoMovieEnginePlanarGeometry,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieConstraintError,
  IAutoMovieMotionCycle,
  IAutoMovieMotionPose,
  IAutoMoviePlanarPoint,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
  IAutoMovieVehicle,
} from "@automovie/interface";

import type { AutoMovieMotionVehicle } from "../../entity/AutoMovieMotionVehicle";
import { UP } from "../reference-frames/UP";
import { finishImprintPreparation } from "./imprint-refusal/finishImprintPreparation";
import { refuseImprintContact } from "./imprint-refusal/refuseImprintContact";

/** Bind each authored section to the placed tyre at its pressing instant. */
export function prepareVehicleImprint<Link extends string>(
  props: AutoMovieMotionVehicle.IImprint<Link>,
): ReturnType<typeof AutoMovieEngineGroundImprint.prepare> {
  const { plan, vehicle, ground, material } = props;
  const wheels: Map<Link, number> = new Map(
    vehicle.wheels.map(
      ({ spin, radius }: IAutoMovieVehicle.IWheel<Link>): [Link, number] => [
        spin,
        radius,
      ],
    ),
  );
  const bones: Map<Link, IAutoMovieArticulatedRig.IBone<Link>> = new Map(
    plan.entity.rig.bones.map(
      (bone: IAutoMovieArticulatedRig.IBone<Link>): [
        Link,
        IAutoMovieArticulatedRig.IBone<Link>,
      ] => [bone.bone, bone],
    ),
  );
  const cycles: Set<string> = new Set(
    plan.cycles.map(({ name }: IAutoMovieMotionCycle): string => name),
  );
  const loaded: Map<Link, IAutoMovieVector3> = new Map();
  const contacts: (AutoMovieEngineGroundImprint.IContact & { index: number })[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  const rejected: Set<number> = new Set();
  const yielding: boolean = material.compliance > 0 && material.depth > 0;
  let previous: number = plan.start;
  for (const [index, { start, end, wheel, load, outline }] of props.contacts.entries()) {
    const prefix: string = `contacts[${index}]`;
    const before: number = errors.length;
    if (!Number.isFinite(start) || start < previous || start < 0 || start >= plan.end)
      errors.push(refuseImprintContact(
        `${prefix}.start`,
        start,
        "Begin each ordered section inside the drive.",
      ));
    if (!Number.isFinite(end) || end <= start || end > plan.end)
      errors.push(refuseImprintContact(
        `${prefix}.end`,
        end,
        "End each section after its start and within the drive.",
      ));
    if (!(load >= 0 && Number.isFinite(load)))
      errors.push(refuseImprintContact(`${prefix}.load`, load, "Use a finite nonnegative normal load."));
    const joint: IAutoMovieArticulatedRig.IBone<Link>["joint"] | undefined =
      bones.get(wheel)?.joint;
    const radius: number | undefined = wheels.get(wheel);
    if (
      radius === undefined ||
      radius <= 0 ||
      (joint?.type !== "continuous" && joint?.type !== "revolute") ||
      !cycles.has(`spin:${wheel}`)
    ) {
      errors.push(refuseImprintContact(`${prefix}.wheel`, index, "Name one of this drive's road wheels."));
      continue;
    }
    if (errors.length !== before) continue;
    if (yielding && load > 0 && !loaded.has(wheel))
      loaded.set(wheel, AutoMovieEngineVector3.normalize(joint.axis));
    previous = start;
    contacts.push({ index, start, end, load, outline: () => outline });
  }

  if (loaded.size > 0) {
    const placed: (
      pose: IAutoMovieMotionPose<Link>,
    ) => Readonly<Partial<Record<Link, IAutoMovieRigidTransform>>> =
      AutoMovieEngineEntity.prepare(plan.entity).links!([...loaded.keys()]);
    let time: number | undefined;
    let frames: ReturnType<typeof placed> | undefined;
    for (const { index, start, load } of contacts) {
      if (load === 0) continue;
      const { wheel, outline } = props.contacts[index]!;
      if (frames === undefined || start !== time) {
        time = start;
        frames = placed(plan.pose(start));
      }
      const frame: IAutoMovieRigidTransform = frames[wheel]!;
      const axle: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        frame.rotation,
        loaded.get(wheel)!,
      );
      // The vertical's projection into the wheel plane points up from its lowest tread.
      const up: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
        UP,
        axle,
        -axle.y,
      );
      const length: number = AutoMovieEngineVector3.length(up);
      const prefix: string = `contacts[${index}]`;
      if (length === 0) {
        errors.push(refuseImprintContact(
          `${prefix}.wheel`,
          length,
          "Place the wheel on its tread, with its axle off vertical.",
        ));
        rejected.add(index);
        continue;
      }
      const tread: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
        frame.position,
        up,
        -wheels.get(wheel)! / length,
      );
      const height: number =
        ground.sample?.(tread.x, tread.z).height ?? ground.height(tread.x, tread.z);
      const gap: number = tread.y - height;
      if (Math.abs(gap) > AutoMovieEngineFilmTolerance.RIGID) {
        errors.push(refuseImprintContact(
          `${prefix}.ground`,
          gap,
          "Set the displayed tyre tread on the original road.",
        ));
        rejected.add(index);
      }
      if (
        !AutoMovieEnginePlanarGeometry.pointInPolygon(
          { x: tread.x, y: tread.z },
          outline.map(({ x, z }: IAutoMovieVector3): IAutoMoviePlanarPoint => ({
            x,
            y: z,
          })),
        )
      ) {
        errors.push(refuseImprintContact(
          `${prefix}.outline`,
          index,
          "Enclose the displayed tyre tread at the section's start.",
        ));
        rejected.add(index);
      }
    }
  }
  return finishImprintPreparation(
    ground,
    material,
    rejected.size === 0 ? contacts : contacts.filter(({ index }) => !rejected.has(index)),
    errors,
  );
}
