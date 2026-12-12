import type {
  IAutoMovieAffordanceCoupling,
  IAutoMovieArchetypeError,
  IAutoMovieResult,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { IArchetypePose } from "../internal/articulated-placement/IArchetypePose";
import { preparePoseArchetype } from "../internal/articulated-placement/preparePoseArchetype";
import { travelsArticulationArchetype } from "../internal/articulated-placement/travelsArticulationArchetype";
import { admitAssemblyCoupling } from "../internal/model-assembly/admitAssemblyCoupling";
import { prepareAssemblyRest } from "../internal/model-assembly/prepareAssemblyRest";
import { readPosedAssemblyMember } from "../internal/model-assembly/readPosedAssemblyMember";
import type { ArchetypeShapesReader } from "../internal/path-clearance/ArchetypeShapesReader";
import { AutoMovieArchetype } from "./AutoMovieArchetype";

/**
 * Several archetypes as one placed and ridden object: a chariot of a platform,
 * wheels and a pole, a railway carriage of a floor, seats, bars and doors, a
 * limbered gun.
 *
 * An assembly is an `AutoMovieArchetype` of its members, each placed in the
 * assembly's space and named by a key. Its parts, affordances and spans are the
 * members', their ids prefixed `<key>/`, so a seat inside it is named as
 * `bench2/seat`; its materials are the union of theirs; its mass properties are
 * theirs combined. It goes wherever an archetype goes: a ride moves it along a
 * trajectory, a prop or a seat of a performance reads its affordances, and it
 * serialises as one model. Its `articulate` takes prefixed ids, and an
 * articulation follows one of another member only through the assembly's own
 * couplings (`couple`), so no member's own model is changed. `member(key)`
 * gives a member as it is posed in the assembly, with the member's own typed
 * accessors.
 *
 * An assembly is composed in a production's own source: it adds no dimension of
 * its own and is not a producer, so no finished set enters the package. The
 * same members, placements and seeds give the same assembly.
 *
 * @template M The members by key.
 */
export class AutoMovieArchetypeAssembly<
  M extends Readonly<Record<string, AutoMovieArchetypeAssembly.IMember>>,
> extends AutoMovieArchetype<AutoMovieArchetypeAssembly.Ids<M>, never> {
  /** The members by key, as given. */
  readonly #members: M;

  /** The assembly at rest, as its members and couplings build it. */
  readonly #props: AutoMovieArchetype.IProps<
    AutoMovieArchetypeAssembly.Ids<M>,
    never
  >;

  /**
   * An assembly at an articulation state.
   *
   * @param members The members by key.
   * @param props The merged model at rest.
   * @param state The travel of each leader articulation, by prefixed id.
   * @param readShapes The fixed local shapes from the preceding assembly.
   * @param pose The prepared reader for the same merged rest model.
   * @param admission The admitted state for the prepared pose reader.
   * @throws {IAutoMovieArchetypeError} As `AutoMovieArchetype`'s constructor
   *   does.
   */
  private constructor(
    members: M,
    props: AutoMovieArchetype.IProps<AutoMovieArchetypeAssembly.Ids<M>, never>,
    state: Partial<Record<AutoMovieArchetypeAssembly.Ids<M>, number>>,
    readShapes?: ArchetypeShapesReader,
    pose?: ReturnType<typeof preparePoseArchetype<AutoMovieArchetypeAssembly.Ids<M>>>,
    admission?: IArchetypePose<AutoMovieArchetypeAssembly.Ids<M>>,
  ) {
    super(props, state, readShapes, pose, admission);
    this.#members = members;
    this.#props = props;
  }

  /**
   * An assembly of placed members.
   *
   * @param id The model's id, unique in a scene.
   * @param name Its readable name, such as `railway carriage`.
   * @param members The members by key, each an archetype and its placement in
   *   the assembly's space with unit scale; a member's own articulation state
   *   is kept.
   * @returns The assembled model, or the findings on the member set, placements or pose.
   */
  public static of<
    M extends Readonly<Record<string, AutoMovieArchetypeAssembly.IMember>>,
  >(id: string, name: string, members: M): AutoMovieArchetype.IAdmission<AutoMovieArchetypeAssembly<M>> {
    const prepared: ReturnType<typeof prepareAssemblyRest<M>> = prepareAssemblyRest(
      AutoMovieArchetypeAssembly.ARCHETYPE,
      id,
      name,
      members,
    );
    if (!prepared.success) return prepared;
    const [props, state]: typeof prepared.value = prepared.value;
    const pose: ReturnType<typeof preparePoseArchetype<AutoMovieArchetypeAssembly.Ids<M>>> = preparePoseArchetype(props);
    const admitted: ReturnType<typeof pose> = pose(travelsArticulationArchetype(state));
    const warnings: readonly IAutoMovieArchetypeError[] = [...(prepared.warnings ?? []), ...(admitted.warnings ?? [])];
    if (!admitted.success) return { ...admitted, warnings };
    return {
      success: true,
      value: new AutoMovieArchetypeAssembly<M>(members, props, state, undefined, pose, admitted.value),
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }

  /**
   * This assembly with an articulation of one member following an articulation
   * of another, as the members' own `follows` would within one member: a
   * chariot's wheel turning with its pole, a gun's elevation with a limber's
   * crank.
   *
   * @param follower The follower's prefixed id; it must not already follow, by
   *   its member's own declaration or an earlier coupling.
   * @param follows Its rule, with the leader's prefixed id.
   * @returns An assembly with the coupling or the original assembly with the
   *   findings for an invalid follower or articulated pose.
   */
  public couple(
    follower: AutoMovieArchetypeAssembly.Ids<M>,
    follows: IAutoMovieAffordanceCoupling & {
      id: AutoMovieArchetypeAssembly.Ids<M>;
    },
  ): IAutoMovieResult<AutoMovieArchetypeAssembly<M>, IAutoMovieArchetypeError> {
    const coupled: ReturnType<typeof admitAssemblyCoupling<M>> = admitAssemblyCoupling<M>(
      AutoMovieArchetypeAssembly.ARCHETYPE,
      this.#props,
      follower,
      follows,
    );
    if (!coupled.success) return { ...coupled, value: this };
    const props: AutoMovieArchetype.IProps<AutoMovieArchetypeAssembly.Ids<M>, never> = coupled.value;
    const state: Partial<Record<AutoMovieArchetypeAssembly.Ids<M>, number>> = this.state;
    const pose: ReturnType<typeof preparePoseArchetype<AutoMovieArchetypeAssembly.Ids<M>>> = preparePoseArchetype(props);
    const admitted: ReturnType<typeof pose> = pose(travelsArticulationArchetype(state));
    const warnings: readonly IAutoMovieArchetypeError[] = [...(coupled.warnings ?? []), ...(admitted.warnings ?? [])];
    if (!admitted.success) return { ...admitted, value: this, warnings };
    return {
      success: true,
      value: new AutoMovieArchetypeAssembly<M>(this.#members, props, state, this.preparedShapes, pose, admitted.value),
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }

  /**
   * One member as it is posed in this assembly, in the member's own space, with
   * its own typed accessors.
   *
   * @param key The member's key.
   * @returns The member archetype at the travels this assembly gives its
   *   articulations, a coupled follower's included.
   * When the member is absent, returns the assembly's available keys.
   */
  public member<K extends keyof M & string>(
    key: K,
  ): ReturnType<typeof readPosedAssemblyMember<M, K>> {
    return readPosedAssemblyMember(
      AutoMovieArchetypeAssembly.ARCHETYPE,
      this.#members,
      key,
      (id) => this.travel(id),
    );
  }

  /**
   * This assembly with its articulations at stated travels, by prefixed id, as
   * `AutoMovieArchetype.articulate` documents.
   *
   * @param state The travel of each leader articulation by prefixed id.
   * @returns A new assembly; this one is unchanged.
   * A refusal carries the original assembly as its playable value.
   */
  public override articulate(
    state: Partial<Record<AutoMovieArchetypeAssembly.Ids<M>, number>>,
  ): IAutoMovieResult<AutoMovieArchetypeAssembly<M>, IAutoMovieArchetypeError> {
    const admission = this.admitArticulation(state);
    return admission.success
      ? {
          success: true,
          value: new AutoMovieArchetypeAssembly<M>(
            this.#members,
            this.#props,
            state,
            this.preparedShapes,
            this.preparedPose,
            admission.value,
          ),
        }
      : { ...admission, value: this };
  }
}

/**
 * Companion types and constant of {@link AutoMovieArchetypeAssembly}: a member
 * is an archetype and a rigid placement, and the id unions are derived from the
 * members' own closed unions, read by the assembly's methods' signatures; the
 * class's own claims cover them.
 */
export namespace AutoMovieArchetypeAssembly {
  /** The name refusals carry for an assembly, which is no producer's. */
  export const ARCHETYPE: string = "assembly";

  /**
   * One member: an archetype and where it sits in the assembly.
   *
   * @template I The member's affordance ids.
   * @template D The member's free dimensions.
   */
  export interface IMember<
    I extends string = string,
    D extends string = string,
  > {
    /** The member, at the articulation state it enters the assembly with. */
    archetype: AutoMovieArchetype<I, D>;

    /** Its placement in the assembly's space, with unit scale. */
    placement: IAutoMovieTransform;
  }

  /** A member's affordance ids, read from its archetype's type. */
  export type MemberId<T extends IMember> =
    T["archetype"]["affordances"][number]["id"];

  /** A member's free dimensions, read from its archetype's type. */
  export type MemberDimension<T> = T extends {
    archetype: AutoMovieArchetype<string, infer D>;
  }
    ? D
    : never;

  /**
   * Every id an assembly gives: each member's affordance ids under its key, as
   * `<key>/<id>`.
   */
  export type Ids<M extends Readonly<Record<string, IMember>>> = {
    [K in keyof M & string]: `${K}/${MemberId<M[K]>}`;
  }[keyof M & string];
}
