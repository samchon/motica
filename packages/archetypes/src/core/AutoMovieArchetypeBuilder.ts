import type {
  IAutoMovieAffordance,
  IAutoMovieBodyContact,
  IAutoMovieBodyDrag,
  IAutoMovieGeometry,
  IAutoMovieMesh,
  IAutoMovieMeshPartSkin,
  IAutoMoviePrimitiveShape,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { archetypeSpanAnchor } from "../internal/articulated-placement/archetypeSpanAnchor";
import { stateSpanArchetype } from "../internal/articulated-placement/stateSpanArchetype";
import { requireStockArchetype } from "../internal/seeded-parameters/requireStockArchetype";
import type { IArchetypeBuilderParts } from "../internal/model-assembly/IArchetypeBuilderParts";
import type { IArchetypeBuilderTypesOptions } from "../internal/model-assembly/IArchetypeBuilderTypesOptions";
import type { IArchetypeBuilderTypesProps } from "../internal/model-assembly/IArchetypeBuilderTypesProps";
import { NEUTRAL_ARCHETYPE_COLOR } from "../internal/model-assembly/NEUTRAL_ARCHETYPE_COLOR";
import { addArchetypeBuilderPart } from "../internal/model-assembly/addArchetypeBuilderPart";
import { admitBuilderFractures } from "../internal/model-assembly/admitBuilderFractures";
import { appendArchetypeConvexCell } from "../internal/model-assembly/appendArchetypeConvexCell";
import { appendArchetypePartSkin } from "../internal/model-assembly/appendArchetypePartSkin";
import { appendArchetypeRod } from "../internal/model-assembly/appendArchetypeRod";
import { buildArchetypeModel } from "../internal/model-assembly/buildArchetypeModel";
import { createArchetypeBuilderParts } from "../internal/model-assembly/createArchetypeBuilderParts";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";
import type { AutoMovieArchetypeConvexCell } from "./AutoMovieArchetypeConvexCell";
import type { AutoMovieArchetypeFracture } from "./AutoMovieArchetypeFracture";
import { AutoMovieArchetypeFriction } from "./AutoMovieArchetypeFriction";
import type { AutoMovieArchetypeSpan } from "./AutoMovieArchetypeSpan";
import type { IAutoMovieArchetypeRecord } from "./IAutoMovieArchetypeRecord";

/**
 * What every producer assembles an archetype with: dimensioned primitives,
 * convex cells or visual meshes, the affordances an act reads, and the total
 * mass.
 *
 * A producer states named dimensions and formulas: a box by its size and
 * centre, a rod by its radius and ends, a ball by its radius and centre, or a
 * convex wall by its generating corners. Hollow forms assemble separate wall
 * cells so rendering, mass and collision preserve their empty space. The
 * repository keeps every model as coarse as identification allows. Parts carry
 * unit scale, flat colours and no texture.
 *
 * `build` computes the centre of mass and inertia from the parts under the
 * stated total mass ({@link AutoMovieArchetypeMass}) and returns the
 * {@link AutoMovieArchetype}.
 *
 * @template Id The archetype's affordance ids.
 * @template Dimension The archetype's free dimensions.
 */
export class AutoMovieArchetypeBuilder<
  Id extends string,
  Dimension extends string,
> {
  /** Parts and their common material/mass/cell ownership. */
  readonly #inventory: IArchetypeBuilderParts;

  /** The affordances so far, at rest. */
  readonly #affordances: (IAutoMovieAffordance & { id: Id })[] = [];

  /** The spans so far. */
  readonly #spans: AutoMovieArchetypeSpan.ISpan[] = [];

  /** The fragment sets declared so far. */
  readonly #fractures: AutoMovieArchetypeFracture.ISet[] = [];

  /** The producer's identity and its draws. */
  readonly #props: AutoMovieArchetypeBuilder.IProps<Dimension>;

  /** What the producer builds the model from, when it publishes it. */
  #record: IAutoMovieArchetypeRecord | undefined;

  /**
   * An empty archetype under construction.
   *
   * @param props The model's id and name, and the producer's draws, which name
   *   the producer.
   */
  public constructor(props: AutoMovieArchetypeBuilder.IProps<Dimension>) {
    this.#props = props;
    this.#inventory = createArchetypeBuilderParts(props.draw.archetype);
  }

  /**
   * Publish what the producer builds the model from with the model
   * (`AutoMovieArchetype.record`), so readers take it from the model rather
   * than from the drawn geometry.
   *
   * @param record The producer's record.
   * @returns This builder.
   */
  public publish(record: IAutoMovieArchetypeRecord): this {
    this.#record = record;
    return this;
  }

  /**
   * A box.
   *
   * @param id Part id, unique in the archetype.
   * @param size Full sizes along the part's X, Y and Z, metres.
   * @param at The box's centre in the model's space, metres.
   * @param options Colour, relative density and rotation.
   * @returns This builder.
   * @throws {Error} When the id repeats one already used, a producer's defect.
   */
  public box(
    id: string,
    size: IAutoMovieVector3,
    at: IAutoMovieVector3,
    options?: AutoMovieArchetypeBuilder.IOptions,
  ): this {
    return this.#add(
      id,
      { type: "box", width: size.x, height: size.y, depth: size.z },
      at,
      options?.rotation,
      options,
    );
  }

  /**
   * A straight round bar between two points: a leg, a rail, a shaft, a wheel
   * seen as a short thick bar.
   *
   * @param id Part id, unique in the archetype.
   * @param radius The bar's radius, metres.
   * @param from The centre of one end, metres.
   * @param to The centre of the other end, metres.
   * @param options Colour and relative density; `round` gives the bar
   *   hemispherical ends beyond the two points; a rotation is ignored, because
   *   the two ends fix it.
   * @returns This builder.
   * @throws {Error} When the id repeats one already used, a producer's defect.
   */
  public rod(
    id: string,
    radius: number,
    from: IAutoMovieVector3,
    to: IAutoMovieVector3,
    options?: AutoMovieArchetypeBuilder.IOptions & { round?: boolean },
  ): this {
    appendArchetypeRod(this.#inventory, id, radius, from, to, options);
    return this;
  }

  /**
   * A ball.
   *
   * @param id Part id, unique in the archetype.
   * @param radius The ball's radius, metres.
   * @param at Its centre, metres.
   * @param options Colour and relative density.
   * @returns This builder.
   * @throws {Error} When the id repeats one already used, a producer's defect.
   */
  public ball(
    id: string,
    radius: number,
    at: IAutoMovieVector3,
    options?: AutoMovieArchetypeBuilder.IOptions,
  ): this {
    return this.#add(id, { type: "sphere", radius }, at, undefined, options);
  }

  /**
   * Add one convex wall cell, sharing its visible and physical boundary.
   *
   * @param id Unique part id.
   * @param points Cell-local corners in metres, or an immutable admitted cell
   *   prepared by AutoMovieArchetypeConvexCell.of for repeated rigid
   *   instances.
   * @param at Local origin in model metres; zero when absent.
   * @param options Existing colour, rigid rotation, mass weight and surface
   *   options.
   * @returns This builder.
   * @throws {Error} For a repeated id or inadmissible convex cell.
   */
  public convex(
    id: string,
    points: readonly IAutoMovieVector3[] | AutoMovieArchetypeConvexCell.ICell,
    at: IAutoMovieVector3 | undefined = undefined,
    options?: AutoMovieArchetypeBuilder.IOptions,
  ): this {
    appendArchetypeConvexCell(this.#inventory, id, points, at, options);
    return this;
  }

  /**
   * Place a visual mesh in model metres with an optional flat colour and
   * rotation. The builder takes the mesh buffers as supplied. An invisible
   * mesh can carry a part skin without contributing a mass or convex cell.
   */
  public visualMesh(
    id: string,
    mesh: IAutoMovieMesh,
    at: IAutoMovieVector3,
    options?: Pick<AutoMovieArchetypeBuilder.IOptions, "color" | "rotation" | "opacity">,
  ): this {
    const geometry: IAutoMovieGeometry = { type: "mesh", mesh };
    addArchetypeBuilderPart(
      this.#inventory,
      id,
      geometry,
      at,
      options?.rotation,
      options,
    );
    return this;
  }

  /**
   * A display skin over parts already laid: one mesh whose vertices follow
   * those parts as they move (`IAutoMovieMeshPartSkin`), as an animal's coat
   * runs unbroken over the bars of its limbs. The builder binds each joint at
   * the placement its part has at rest. The skin has no mass and no collider,
   * and no carrier or link moves it; its joint parts keep their mass and
   * colliders, and a producer makes the parts it covers transparent.
   *
   * @param id Part id, unique in the archetype.
   * @param mesh The surface at rest, in the model's metres.
   * @param skin The joint part ids and each vertex's four influences, grouped
   *   in fours.
   * @param options Colour.
   * @returns This builder.
   * @throws {Error} When the id repeats one already used, or a joint names no
   *   part laid before, a producer's defect.
   */
  public partSkin(
    id: string,
    mesh: Omit<IAutoMovieMesh, "partSkin">,
    skin: Omit<IAutoMovieMeshPartSkin, "binds">,
    options?: Pick<AutoMovieArchetypeBuilder.IOptions, "color">,
  ): this {
    appendArchetypePartSkin(this.#inventory, id, mesh, skin, options);
    return this;
  }

  /**
   * A span: a taut line between two frames of the model, laid again between
   * them after every pose (`AutoMovieArchetypeSpan`), such as a bowstring
   * between its limbs' tips.
   *
   * @param id Part id of the line, unique in the archetype.
   * @param from One end: a part already recorded with a point in its own
   *   coordinates, or an affordance already recorded.
   * @param to The other end, likewise.
   * @param radius The line's radius, metres.
   * @param options Colour and relative density; a rotation is ignored, because
   *   the two ends fix it.
   * @param length The line's rest length, metres, when it has one: the span
   *   reports itself slack whenever its ends are closer.
   * @returns This builder.
   * @throws {Error} When the id repeats one already used, a producer's defect.
   * @throws {IAutoMovieArchetypeError} When an end names a part or affordance
   *   not yet recorded, or the two ends meet at rest.
   */
  public span(
    id: string,
    from: AutoMovieArchetypeSpan.IEnd,
    to: AutoMovieArchetypeSpan.IEnd,
    radius: number,
    options?: AutoMovieArchetypeBuilder.IOptions,
    length?: number,
  ): this {
    const span: AutoMovieArchetypeSpan.ISpan = {
      id,
      from,
      to,
      radius,
      length: length ?? null,
    };
    const endpoints: AutoMovieArchetypeSpan.IState =
      requireStockArchetype(stateSpanArchetype(
        this.#props.draw.archetype,
        span,
        this.#inventory.parts,
        this.#affordances,
      ));
    this.rod(id, radius, endpoints.from, endpoints.to, {
      ...options,
      round: false,
    });
    this.#spans.push(span);
    return this;
  }

  /** Bind a construction point to a real part already laid by this builder. */
  public anchor(
    id: string,
    point: IAutoMovieVector3,
  ): AutoMovieArchetypeSpan.IPartEnd {
    const result: ReturnType<typeof archetypeSpanAnchor> = this.anchorResult(id, point);
    if (!result.success) throw result.errors[0]!;
    return result.value;
  }

  /** Bind an authored span endpoint and report the available carriers if it declines. */
  public anchorResult(id: string, point: IAutoMovieVector3): AutoMovieArchetype.IAdmission<AutoMovieArchetypeSpan.IPartEnd> {
    return archetypeSpanAnchor(
      this.#props.draw.archetype,
      this.#inventory.parts,
      id,
      point,
    );
  }

  /**
   * An affordance.
   *
   * @param affordance The contact at rest, its frame in the model's space;
   *   `extent` is null for every kind but `stack-top`.
   * @returns This builder.
   */
  public affordance(affordance: IAutoMovieAffordance & { id: Id }): this {
    this.#affordances.push(affordance);
    return this;
  }

  /**
   * Declare the sets of parts a hit breaks off, each a fragment; the threshold
   * is the body's `contact.fracture`, given to `build` as `outcome`.
   *
   * @param sets The fragment sets, each an id, the parts it carries away and
   *   the contacts on them that move none; declared after those contacts.
   * @returns This builder.
   * @throws {Error} When a set's id is declared twice, a set carries no part, a
   *   set names a part not yet recorded or one a set already names (its own
   *   included), or a contact not yet declared or one a set already carries, a
   *   producer's defect.
   */
  public fracture(sets: readonly AutoMovieArchetypeFracture.ISet[]): this {
    admitBuilderFractures(
      sets,
      this.#fractures,
      this.#inventory.parts,
      this.#affordances,
    );
    this.#fractures.push(...sets);
    return this;
  }

  /**
   * The finished archetype.
   *
   * @param mass The total mass, kilograms, from the producer's cited band.
   * @param contact Resting and ground materials select their cited friction
   *   pair. An explicit restitution is admitted from 0 to 1; otherwise
   *   restitution remains unknown; a material reference never supplies a
   *   universal scalar. Drag and outcome are the launched body's optional
   *   flight data. The constructor's physical material declaration is required
   *   independently of optical colours and resting surfaces. The archetype
   *   sounds as the constructor's declared acoustic class, or as the class its
   *   homogeneous material gives; a composite without one has none.
   * @returns The archetype at rest.
   * @throws {Error} As `AutoMovieArchetypeMass.of` does when no part has mass.
   * @throws {IAutoMovieArchetypeError} When the physical material is missing
   *   or unknown, an explicit restitution is invalid, or no source measured a
   *   declared resting pair.
   */
  public build(
    mass: number,
    contact?: AutoMovieArchetypeBuilder.IBuildContact,
  ): AutoMovieArchetype<Id, Dimension> {
    return buildArchetypeModel(
      this.#props,
      this.#inventory,
      this.#affordances,
      this.#spans,
      this.#fractures,
      this.#record,
      mass,
      contact,
    );
  }

  /** Record one primitive through the shared part/material owner. */
  #add(
    id: string,
    shape: IAutoMoviePrimitiveShape,
    at: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion | undefined,
    options: AutoMovieArchetypeBuilder.IOptions | undefined,
  ): this {
    const geometry: IAutoMovieGeometry = { type: "primitive", shape };
    addArchetypeBuilderPart(
      this.#inventory,
      id,
      geometry,
      at,
      rotation,
      options,
    );
    return this;
  }
}

/** Companion types of {@link AutoMovieArchetypeBuilder}. */
export namespace AutoMovieArchetypeBuilder {
  /** The colour of a part that states none: a mid grey. */
  export const NEUTRAL: string = NEUTRAL_ARCHETYPE_COLOR;

  /** The producer identity and draw record, with an explicit physical material. */
  export type IProps<Dimension extends string> =
    IArchetypeBuilderTypesProps<Dimension>;

  /** The primitive-part options, preserving the existing public builder name. */
  export type IOptions = IArchetypeBuilderTypesOptions;

  /** The `contact` argument of `AutoMovieArchetypeBuilder.build`. */
  export interface IBuildContact {
    /**
     * The material the archetype rests on its support with; absent leaves its
     * friction unknown.
     */
    rests?: AutoMovieArchetypeFriction.Material;

    /**
     * The support material the resting material is paired with; the default
     * ground when absent.
     */
    ground?: AutoMovieArchetypeFriction.Material;

    /**
     * Explicit normal restitution ratio in [0, 1]; unknown when absent, since a
     * material never supplies one.
     *
     * @minimum 0
     * @maximum 1
     */
    restitution?: number;

    /** The launched body's flight drag; none when absent. */
    drag?: IAutoMovieBodyDrag;

    /** The launched body's contact outcome; none when absent. */
    outcome?: IAutoMovieBodyContact;
  }
}
