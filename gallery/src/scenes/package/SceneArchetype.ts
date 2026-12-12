import type { AutoMovieArchetype } from "@automovie/archetypes";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieBodyMeasure,
  IAutoMovieResult,
} from "@automovie/interface";

import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";

import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";

/**
 * Builds the archetype a composition places, from `@automovie/archetypes`
 * alone, so a page that only draws a scene never loads the motion package.
 */
export namespace SceneArchetype {
  /** A scene prop, including the native articulation of its generated model. */
  export type Model = ArchetypeRegistry.Model;

  /** Whether a model has the mass and contacts that physical laws consume. */
  export function physical(model: Model): model is AutoMovieArchetype<string, string> {
    return model.body !== null && model.properties !== null;
  }

  /**
   * Require the model of a placed object.
   *
   *
   * @param object The placed object.
   * @param measure The wearer's body measure, which a costume piece fitted to
   *   its wearer (`IPlaygroundComposition.IWornFitted`) is built to, its
   *   subject its model id; read only for such a piece.
   * @returns The model its producer builds.
   * @throws The construction findings when the producer cannot build the model.
   */
  export function model(
    object: IPlaygroundComposition.IObject,
    measure?: Readonly<IAutoMovieBodyMeasure>,
  ): Model {
    return ArchetypeRegistry.requireValue(prepare(object, measure));
  }

  /** Prepare the placed model or return its construction findings. */
  export function prepare(
    object: IPlaygroundComposition.IObject,
    measure?: Readonly<IAutoMovieBodyMeasure>,
  ): IAutoMovieResult<Model, IAutoMovieArchetypeError, null> {
    const producer: ArchetypeRegistry.IFactory | undefined =
      ArchetypeRegistry.get(object.producer);
    if (producer === undefined) return ArchetypeRegistry.missingProducer(object.producer, object.subject);
    const fitted = fits(object);
    if (fitted && measure === undefined)
      return { success: false, value: null, errors: [{
        domain: "archetype", kind: "parameter", severity: "error",
        archetype: object.producer, axis: "worn.subject", path: "worn.subject", value: object.worn.subject,
        expected: "a placed wearer with a body measure",
        reason: `${object.subject} is fitted to ${object.worn.subject}, whose body measure was not given`,
        fix: "Supply the placed wearer's body measure.",
        feasible: null, location: { subject: object.subject },
      }] };

    // Saved compositions store the selector under `kind`.
    const key: string = producer.variant.key || "kind";
    return ArchetypeRegistry.construct(
      producer,
      {
        ...(object.params ?? {}),
        ...(object.kind === undefined ? {} : { [key]: object.kind }),
        // Each fitted piece is its own model in its wearer's fitting.
        ...(fitted ? { measure, id: object.subject } : {}),
      },
      object.seed,
    );
  }

  /**
   * Whether an object is a costume piece fitted to its wearer
   * (`IPlaygroundComposition.IWornFitted`).
   *
   * @param object The placed object.
   * @returns Whether its wear names a slot.
   */
  export function fits(
    object: IPlaygroundComposition.IObject,
  ): object is IPlaygroundComposition.IObject & IFittedCostume {
    return object.worn !== undefined && "slot" in object.worn;
  }

  /**
   * The archetype of a placed object as a take draws it: a fitted piece built
   * to the measure the take records for its wearer (`ITake.IFigure.measure`).
   *
   * @param object The placed object.
   * @param figures The take's figures.
   * @returns The model its producer builds.
   * @throws {Error} When the model cannot be built, or the take records no
   *   measure for a fitted piece's wearer.
   */
  export function drawn(
    object: IPlaygroundComposition.IObject,
    figures: readonly IMeasuredArchetype[],
  ): Model {
    return model(
      object,
      fits(object)
        ? figures.find(
            (figure): boolean =>
              figure.subject === object.worn.subject,
          )?.measure
        : undefined,
    );
  }

  interface IFittedCostume {
    worn: IPlaygroundComposition.IWornFitted;
  }

  interface IMeasuredArchetype {
    subject: string;
    measure?: Readonly<IAutoMovieBodyMeasure>;
  }
}
