import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentModule,
  IAutoMovieFurnishingPiece,
} from "@automovie/interface";

import type { AutoMovieArchetypeEnvironmentFurnishing } from "../../environments/AutoMovieArchetypeEnvironmentFurnishing";
import type { IResolveFurnishingPiecesPiece } from "./IResolveFurnishingPiecesPiece";
import { furnishRoom } from "./furnishRoom";
import { measureFurnishRoom } from "./measureFurnishRoom";
import { prepareFurnishRoomLayout } from "./prepareFurnishRoomLayout";
import { refuseFurnishRoomLayout } from "./refuseFurnishRoomLayout";

/**
 * Furnish a room by relations: pieces against walls, after one another along a
 * wall, facing an earlier piece, or at an absolute position.
 *
 * Place the module at the floor centre of the room, with walls at `x =
 * ±width/2` and `z = ±depth/2`. Each piece is measured from its model's rest
 * box, so a reseeded sofa that grows moves the end table placed after it and
 * keeps the coffee table facing it centred. Pieces resolve in record order and
 * a relation names only an earlier piece. Each piece is staged as the role
 * `<role>`, and its model affordances as `<role>/<affordance id>`. Each piece a
 * `wall` relation placed is returned in `mounts` with its wall, so a support
 * check can judge a hung mirror or board against it.
 *
 * @param params The room layout and its pieces by role.
 * @returns A room definition with premeasured pieces. Its placement reports
 *   the relation, role or clearance that prevented furnishing.
 */
export function createFurnishedRoom(
  params: AutoMovieArchetypeEnvironmentFurnishing.IFurnishedRoomParams,
): IAutoMovieEnvironmentItem["use"] {
  const layout: ReturnType<typeof prepareFurnishRoomLayout> = prepareFurnishRoomLayout(params);
  if (layout.refusals.length !== 0)
    return (context: IAutoMovieEnvironmentModule.IContext): IAutoMovieEnvironmentModule.IResult =>
      refuseFurnishRoomLayout(context.id, layout.refusals);
  const bounds = new Map<IAutoMovieFurnishingPiece["model"], IResolveFurnishingPiecesPiece["bounds"]>();
  const pieces: Readonly<Record<string, IResolveFurnishingPiecesPiece>> = Object.fromEntries(
    Object.entries(params.pieces).map(
      ([role, piece]: [string, IAutoMovieFurnishingPiece]) => {
        let box = bounds.get(piece.model);
        if (box === undefined) {
          box = measureFurnishRoom(piece.model);
          bounds.set(piece.model, box);
        }
        return [role, { ...piece, bounds: box }];
      },
    ),
  );
  return (context: IAutoMovieEnvironmentModule.IContext): IAutoMovieEnvironmentModule.IResult =>
    furnishRoom(context, { layout, pieces });
}
