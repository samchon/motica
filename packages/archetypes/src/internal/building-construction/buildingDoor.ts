import {
  AutoMovieEngineFraming,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieClip,
  IAutoMovieComputeModelRestExtent,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieMotionHumanObject,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { createDoorArchetype } from "../building-openings/createDoorArchetype";
import { prepareArchetypeShapes } from "../path-clearance/prepareArchetypeShapes";
import type { IBuildingDoorDoor } from "./IBuildingDoorDoor";
import { relativeToBuildingDoorFrame as relativeToFrame } from "./relativeToBuildingDoorFrame";
import { refuseBuildingInput } from "./refuseBuildingInput";

/**
 * Divide the standard door into a fixed frame and a portable hinge-root leaf.
 *
 * The wall cut uses the fixed frame's measured extent. The moving leaf's
 * geometry and handle points share the same leaf-frame coordinates; a normal
 * staged node rotation carries both. Shot time comes from the caller.
 *
 * The leaf frame is the one an opening panel reads: its origin is the leaf's
 * bottom corner on the hinge line, in the plane of the leaf face the hinge sits
 * on, and its +X runs along the leaf toward the latch edge. A right-hinged
 * leaf runs toward the door's -X, so its frame is turned a half turn about +Y;
 * the panel's `width` by `height` rectangle from the frame origin then covers
 * the leaf for either hand. The hinge axis is the door's own, `(0, s, 0)` with
 * `s` the hinge side, and a half turn about +Y leaves that axis unchanged.
 */
export function buildingDoor(
  id: string,
  opening: AutoMovieArchetypeEnvironment.IBuildingDoorOpening,
  seed: number | undefined,
): IAutoMovieResult<IBuildingDoorDoor, IAutoMovieArchetypeError, null> {
  const admitted = createDoorArchetype({ ...opening.door, kind: "hinged", id }, seed);
  if (!admitted.success) return admitted;
  const door = admitted.value;
  const hinge: IAutoMovieAffordance = door.affordance("hinge");
  const swing = opening.swing;
  if (
    swing !== undefined &&
    (swing.from < 0 ||
      swing.to <= swing.from ||
      swing.degrees <= 0 ||
      swing.degrees >= 180 ||
      swing.degrees > hinge.travel!)
  ) {
    const failure = refuseBuildingInput(
      `${id}.swing`,
      swing,
      `door "${id}" needs increasing nonnegative shot seconds and a swing within hinge travel below 180 degrees`,
      "Use increasing shot times and a positive swing within the hinge travel.",
    );
    return { ...failure, warnings: admitted.warnings };
  }
  const hingeParts: string[] | undefined = hinge.parts;
  if (hingeParts === undefined)
    throw new Error(`door "${id}" has no hinge parts`);
  const axis: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(
    hinge.frame,
    "y",
  );
  // The door hinges on +X for a right hand, where its axis points up.
  const right: boolean = axis.y > 0;
  const leafFrame: IAutoMovieTransform = {
    translation: AutoMovieEngineVector3.create(
      hinge.frame.translation.x,
      0,
      hinge.frame.translation.z,
    ),
    rotation: right
      ? AutoMovieEngineQuaternion.prepareAxisAngle(
          AutoMovieEngineVector3.create(0, 1, 0),
        )(180)
      : AutoMovieEngineQuaternion.identity(),
    scale: AutoMovieEngineVector3.create(1, 1, 1),
  };
  const moving: string[] = [...hingeParts];
  // What an affordance rides, the latest where an id is declared twice.
  const ridden = (carrier: string): string | undefined => {
    for (let k: number = door.affordances.length - 1; k >= 0; --k)
      if (door.affordances[k]!.id === carrier)
        return door.affordances[k]!.rides;
    return undefined;
  };
  const mobileAffordances: IAutoMovieAffordance[] = door.affordances.filter(
    (affordance: IAutoMovieAffordance): boolean => {
      // The door producer already supplies an acyclic carrier chain.
      let carrier: string | undefined = affordance.rides;
      while (carrier !== undefined && carrier !== hinge.id)
        carrier = ridden(carrier);
      return carrier === hinge.id;
    },
  );
  for (const affordance of mobileAffordances)
    for (const part of affordance.parts ?? [])
      if (!moving.includes(part)) moving.push(part);
  const fixed: IAutoMovieModel = {
    id: `${id}/frame`,
    name: "door frame",
    origin: "generated",
    acoustic: door.acoustic,
    parts: door.parts.filter(
      (part: IAutoMovieModelPart): boolean => !moving.includes(part.id),
    ),
    skeleton: null,
    body: null,
    materials: door.materials,
    asset: null,
  };
  const leafParts: IAutoMovieModelPart[] = door.parts
    .filter((part: IAutoMovieModelPart): boolean => moving.includes(part.id))
    .map(
      (part: IAutoMovieModelPart): IAutoMovieModelPart => ({
        ...part,
        transform: relativeToFrame(
          part.transform ??
            AutoMovieArchetypeFrame.upright(
              AutoMovieEngineVector3.create(0, 0, 0),
            ),
          leafFrame,
        ),
      }),
    );
  const readShapes = prepareArchetypeShapes(leafParts)(leafParts, leafParts);
  const leaf: IAutoMovieModel & IAutoMovieMotionHumanObject.IModel = {
    id,
    name: "door leaf",
    origin: "generated",
    acoustic: door.acoustic,
    parts: leafParts,
    // The hand closes on the same leaf and hardware that ride the hinge.
    shapes: readShapes,
    skeleton: null,
    body: null,
    affordances: mobileAffordances.flatMap(
      (affordance: IAutoMovieAffordance): IAutoMovieAffordance[] => {
        if (affordance.kind !== "handle" && affordance.kind !== "surface")
          return [];
        const { rides, ...rest } = affordance;
        return [{ ...rest, frame: relativeToFrame(rest.frame, leafFrame) }];
      },
    ),
    materials: door.materials,
    asset: null,
  };
  const bounds: IAutoMovieComputeModelRestExtent.IResult =
    AutoMovieEngineFraming.computeModelRestExtent(fixed);
  if (bounds === null) throw new Error(`door "${id}" has no fixed frame`);
  const aperture: IAutoMovieAffordance = door.affordance("aperture");
  const travel: number = hinge.travel! * AutoMovieEngineQuaternion.DEG2RAD;

  const value: IBuildingDoorDoor = {
    fixed,
    leaf,
    leafFrame,
    width: bounds.max.x - bounds.min.x,
    height: bounds.max.y,
    clearWidth: aperture.width!,
    clearHeight: aperture.height!,
    clearCenter: aperture.frame.translation.x,
    // The door producer's leaf is one box of these sizes on the threshold.
    panel: {
      width: door.dimensions.width!,
      height: door.dimensions.height!,
      motion: {
        kind: "revolute",
        axis: AutoMovieEngineVector3.create(0, right ? 1 : -1, 0),
        pivot: AutoMovieEngineVector3.create(0, 0, 0),
        min: 0,
        max: travel,
      },
      open:
        swing === undefined
          ? travel
          : swing.degrees * AutoMovieEngineQuaternion.DEG2RAD,
    },
    clip: (rotation: IAutoMovieQuaternion): IAutoMovieClip | null => {
      if (swing === undefined) return null;
      const { from, to, degrees } = swing;
      const last: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        rotation,
        AutoMovieEngineQuaternion.prepareAxisAngle(axis)(degrees),
      );
      return {
        id: `${id}/swing`,
        name: "door swing",
        duration: to,
        loop: "none",
        tracks: [
          {
            channel: { kind: "node", node: id, path: "rotation" },
            times: [from, to],
            values: [
              rotation.x,
              rotation.y,
              rotation.z,
              rotation.w,
              last.x,
              last.y,
              last.z,
              last.w,
            ],
            interpolation: "linear",
          },
        ],
      };
    },
  };
  return { success: true, value, warnings: admitted.warnings };
}
