import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBasketballHoop } from "../../sport/AutoMovieArchetypeBasketballHoop";
import { AutoMovieArchetypeFieldGoal } from "../../sport/AutoMovieArchetypeFieldGoal";
import { AutoMovieArchetypeGoal } from "../../sport/AutoMovieArchetypeGoal";
import { AutoMovieArchetypeTennisNet } from "../../sport/AutoMovieArchetypeTennisNet";
import { AutoMovieArchetypeVolleyballNet } from "../../sport/AutoMovieArchetypeVolleyballNet";
import type { IArchetypeDispatch } from "./IArchetypeDispatch";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** Reads a saved goal recipe using its canonical producer. */
export function createGoalArchetype(
  params: AutoMovieArchetypeGoal.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeGoal.Affordance,
  AutoMovieArchetypeGoal.Dimension
> {
  const kind: AutoMovieArchetypeGoal.Kind = params.kind;

  // The stored input can carry any former choice. The selected draw admits only its own profile.
  // Each variant admits the saved parameters with its own draw, so the table
  // holds its producers as dispatch methods.
  const variants: Readonly<
    Record<
      AutoMovieArchetypeGoal.Kind,
      IArchetypeDispatch<
        Omit<AutoMovieArchetypeGoal.IParams, "kind">,
        AutoMovieArchetype.IConstruction<
          AutoMovieArchetypeGoal.Affordance,
          AutoMovieArchetypeGoal.Dimension
        >
      >
    >
  > = {
    footballGoal: { build: AutoMovieArchetypeFieldGoal.create },
    fieldHockeyGoal: { build: AutoMovieArchetypeFieldGoal.create },
    iceHockeyGoal: { build: AutoMovieArchetypeFieldGoal.create },
    lacrosseGoal: { build: AutoMovieArchetypeFieldGoal.create },
    handballGoal: { build: AutoMovieArchetypeFieldGoal.create },
    basketballHoop: { build: AutoMovieArchetypeBasketballHoop.create },
    volleyballNet: { build: AutoMovieArchetypeVolleyballNet.create },
    tennisNet: { build: AutoMovieArchetypeTennisNet.create },
  };
  if (!Object.hasOwn(variants, kind))
    return refuseArchetypeVariant("goal", "kind", kind, variants);
  return variants[kind].build(params, seed);
}
