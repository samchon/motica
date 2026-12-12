import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanSeated,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanSeatDeclaredSupport } from "./IHumanSeatDeclaredSupport";
import { prepareHumanSeatNamedSupport } from "./prepareHumanSeatNamedSupport";

/**
 * The affordances a seat names for its sitter's sides, placed in the world:
 * where its feet rest (`IAutoMovieAffordance.footrests`) or what its hands
 * hold (`IAutoMovieAffordance.handholds`), each of any kind. A seat states
 * its own: one that names none rests the feet and holds the hands on
 * nothing of the object, and whether a leg or an arm reaches what it names
 * is the sitting law's to judge on the body that sits.
 * Findings identify each named side whose affordance is absent.
 */
export function prepareHumanSeatDeclaredSupport(
  affordances: readonly IAutoMovieAffordance[],
  seat: IAutoMovieAffordance,
  field: "footrests" | "handholds",
): IAutoMovieResult<SupportReader, IAutoMovieMotionError, null> {
  const names: Partial<Record<AutoMovieHumanSide, string>> =
    (field === "footrests" ? seat.footrests : seat.handholds) ?? {};
  const left = prepareHumanSeatNamedSupport(
    affordances,
    seat,
    field,
    "left",
    names.left,
  );
  const right = prepareHumanSeatNamedSupport(
    affordances,
    seat,
    field,
    "right",
    names.right,
  );
  if (!left.success || !right.success)
    return {
      success: false,
      value: null,
      errors: [
        ...(left.success ? [] : left.errors),
        ...(right.success ? [] : right.errors),
      ],
    };
  return {
    success: true,
    value: (world: IAutoMovieRigidTransform): IHumanSeatDeclaredSupport => {
      const l: IAutoMovieMotionHumanSeated.IHandhold | undefined = left.value?.frame(world);
      const r: IAutoMovieMotionHumanSeated.IHandhold | undefined = right.value?.frame(world);
      return {
        at: {
          ...(l === undefined ? {} : { left: l.position }),
          ...(r === undefined ? {} : { right: r.position }),
        },
        ids: {
          ...(left.value === null ? {} : { left: left.value.id }),
          ...(right.value === null ? {} : { right: right.value.id }),
        },
        frames: {
          ...(l === undefined ? {} : { left: l }),
          ...(r === undefined ? {} : { right: r }),
        },
      };
    },
  };
}

/** Place the known linked affordances in the seat's world frame. */
type SupportReader = (world: IAutoMovieRigidTransform) => IHumanSeatDeclaredSupport;
