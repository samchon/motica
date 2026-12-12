import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";

/*
 * Inputs of the non-equid builder, consumed by the dog and coherent
 * ox/camel/deer reference producers.
 */
/**
 * One producer's complete construction input.
 */
export interface IQuadrupedAnimalProps<Id extends string> {
  /**
   * The kind, whose gaits and carriage the animal publishes as its species.
   */
  kind: Exclude<
    AutoMovieArchetypeQuadruped.Kind,
    "horse" | "pony" | "donkey" | "mule"
  >;
  /**
   * Optional instance id.
   */
  id?: string;
  /**
   * Human-readable prototype name.
   */
  name: string;
  /**
   * Already admitted metres, kilograms and dimensionless tempo.
   */
  draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeQuadrupedBody.Dimension>;
  /**
   * Coarse proportions, with any unknown physical fields left absent.
   */
  body: AutoMovieArchetypeQuadrupedBody.IBody;
  /** Neutral rig prepared from the admitted body dimensions. */
  rig: AutoMovieArchetypeQuadrupedBody.IRig;
  /**
   * Add the species' identifying parts and authored tack to this model.
   */
  add?: (
    builder: AutoMovieArchetypeBuilder<
      Id,
      AutoMovieArchetypeQuadrupedBody.Dimension
    >,
    rig: AutoMovieArchetypeQuadrupedBody.IRig,
  ) => void;
}
