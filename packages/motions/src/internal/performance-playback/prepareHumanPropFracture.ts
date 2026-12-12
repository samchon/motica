import type {
  IAutoMovieArchetypeError,
  IAutoMovieInteractionEvent,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanPropFracture,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanPropFractureDetachedItem } from "./prepare-human-prop-fracture/IHumanPropFractureDetachedItem";
import { prepareFlight } from "./prepare-human-prop-fracture/prepareFlight";

/**
 * Prepare one authored fracture from the performance's observed hit. Detached
 * pieces preserve their displayed orientation and fly under gravity until their
 * lowest collider point reaches the flat floor. The remainder continues on the
 * original prop carrier.
 */
export function prepareHumanPropFracture<
  Piece extends IAutoMovieMotionHumanObject.IModel,
>(
  request: IAutoMovieMotionHumanPropFracture.IRequest<Piece>,
  hit: IAutoMovieInteractionEvent,
  carrier: (t: number) => IAutoMovieRigidTransform,
): IAutoMovieResult<IAutoMovieMotionHumanPropFracture.IPlan<Piece> | null, IAutoMovieArchetypeError> {
  const broken: ReturnType<typeof request.model.broken> = request.model.broken(
    request.budget,
  );
  if (broken.value === null) return { ...broken, value: null };
  const split: NonNullable<typeof broken.value> = broken.value;

  const start: number = hit.time;
  const frame: IAutoMovieRigidTransform = carrier(start);
  const origin: IAutoMovieRigidTransform = {
    position: { ...frame.position },
    rotation: { ...frame.rotation },
  };
  const remainder: Piece | null = split.remainder;
  const contact: IAutoMovieInteractionEvent = {
    ...hit,
    id: `${hit.id}:fracture`,
    kind: "contact",
    source: "impactOutput",
  };
  const detached: IHumanPropFractureDetachedItem<Piece>[] = split.fragments.map(
    ({ id, archetype, velocity }: (typeof split.fragments)[number]) => ({
      fragment: id,
      model: archetype,
      at: prepareFlight(archetype, origin, velocity),
    }),
  );
  const value: IAutoMovieMotionHumanPropFracture.IPlan<Piece> = {
    contact,
    at(
      t: number,
    ): readonly IAutoMovieMotionHumanPropFracture.IPlaced<Piece>[] | null {
      if (t < start) return null;

      const placed: IAutoMovieMotionHumanPropFracture.IPlaced<Piece>[] = [];
      if (remainder !== null)
        placed.push({
          fragment: null,
          model: remainder,
          frame: carrier(t),
        });
      for (const piece of detached)
        placed.push({
          fragment: piece.fragment,
          model: piece.model,
          frame: piece.at(t - start),
        });
      return placed;
    },
  };
  return { ...broken, value };
}
