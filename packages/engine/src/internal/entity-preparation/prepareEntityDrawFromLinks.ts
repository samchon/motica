import type {
  IAutoMovieEntity,
  IAutoMovieLinkBody,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { inverse } from "../rotation/quaternion/inverse";
import { multiply } from "../rotation/quaternion/multiply";
import { rotateVector } from "../rotation/quaternion/rotateVector";
import { add } from "../vectors/vector3/add";
import { subtract } from "../vectors/vector3/subtract";

/** Prepare the rigid model-part placements from resolved link frames. */
export function prepareEntityDrawFromLinks<Link extends string, Site extends string>(
  model: IAutoMovieModel,
  entity: IAutoMovieEntity<Link, Site>,
  rest: Readonly<Record<Link, IAutoMovieRigidTransform>>,
): (links: Readonly<Record<Link, IAutoMovieRigidTransform>>) => IAutoMovieModel {
  const parts: readonly ((
    links: Readonly<Record<Link, IAutoMovieRigidTransform>>,
  ) => IAutoMovieModelPart)[] = model.parts.map(
    (
      part: IAutoMovieModelPart,
    ): ((
      links: Readonly<Record<Link, IAutoMovieRigidTransform>>,
    ) => IAutoMovieModelPart) => {
      const carrier: IAutoMovieLinkBody<Link> | undefined =
        entity.bodies.find(
          (body: IAutoMovieLinkBody<Link>): boolean =>
            body.parts.includes(part.id),
        );
      if (carrier === undefined) return (): IAutoMovieModelPart => part;
      // A part skin follows its joint parts from its own rest placement, so a
      // link that also moved it would apply that link's motion twice.
      if (
        part.geometry.type === "mesh" &&
        part.geometry.mesh.partSkin !== undefined
      )
        throw new RangeError(
          `Part ${part.id} deforms by its part skin and rides no link, but ${carrier.link}'s body lists it`,
        );
      const link: Link = carrier.link;
      const from: IAutoMovieRigidTransform = rest[link];
      const unturn: IAutoMovieQuaternion = inverse(
        from.rotation,
      );
      const own: IAutoMovieTransform = part.transform ?? {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      };
      const offset: IAutoMovieVector3 = subtract(
        own.translation,
        from.position,
      );
      return (
        links: Readonly<Record<Link, IAutoMovieRigidTransform>>,
      ): IAutoMovieModelPart => {
        const to: IAutoMovieRigidTransform = links[link];
        // The link's motion from rest, applied in the model's frame.
        const turn: IAutoMovieQuaternion = multiply(
          to.rotation,
          unturn,
        );
        return {
          ...part,
          transform: {
            translation: add(
              to.position,
              rotateVector(turn, offset),
            ),
            rotation: multiply(turn, own.rotation),
            scale: { ...own.scale },
          },
        };
      };
    },
  );
  return (links: Readonly<Record<Link, IAutoMovieRigidTransform>>): IAutoMovieModel => {
    return {
      ...model,
      parts: parts.map(
        (
          part: (
            links: Readonly<Record<Link, IAutoMovieRigidTransform>>,
          ) => IAutoMovieModelPart,
        ): IAutoMovieModelPart => part(links),
      ),
    };
  };
}
