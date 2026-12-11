import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../core/AutoMovieArchetypeBuilder";
import { layQuadrupedEquipmentArchetype } from "../internal/quadruped-anatomy/layQuadrupedEquipmentArchetype";
import type { IQuadrupedEquipmentPlan } from "../internal/quadruped-equipment/IQuadrupedEquipmentPlan";
import { prepareQuadrupedEquipmentArchetype } from "../internal/quadruped-equipment/prepareQuadrupedEquipmentArchetype";
import { refusedArchetypeConstruction } from "../internal/seeded-parameters/refusedArchetypeConstruction";
import type { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";

/**
 * A yoke and a pack frame laid on a quadruped's rest landmarks, every dimension
 * authored in metres.
 *
 * The model faces `+Z` with its left on `+X`. The yoke is a crossbeam ahead of
 * the neck root with a U hook, `hitch`; the pack frame is two side pads on
 * rails joined by over-back crossbars, with a U hook on each side, `leftLoad`
 * and `rightLoad`. Bearing rails touch the neck or the flanks and carry each
 * frame, which otherwise keeps its authored clearance from the body and from
 * any extra body spheres the producer emits (`ISphere`). The geometry and the
 * hook contacts come from the same plan.
 *
 * The assemblies claim no maker specification, measured fit, padding, pressure
 * distribution or load rating, and the caller supplies the body-plus-equipment
 * mass.
 */
export namespace AutoMovieArchetypeQuadrupedEquipment {
  /**
   * One extra spherical body part the producer emits, in model metres; the
   * equipment keeps its clearance from it.
   */
  export interface ISphere {
    /** Identity of the emitted body sphere. */
    readonly id: string;
    /** Primitive sphere radius, positive finite metres. */
    readonly radius: number;
    /** Primitive centre in the neutral model frame, metres. */
    readonly centre: Readonly<IAutoMovieVector3>;
  }

  /**
   * The affordance ids the equipment adds to a quadruped:
   *
   * - `lead`: the middle of the lead rope's held run, where a handler's hand
   *   holds it; `AutoMovieArchetypeQuadrupedLead` fits the collar and lead that
   *   carry it.
   * - `leftLoad`, `rightLoad`: under a pack saddle, the middle of each side's pad
   *   on `+X` and `-X`, facing out, where a side load rests.
   * - `hitch`: on a yoke, the inner bearing surface of the U hook ahead of the
   *   crossbeam's middle, an upright frame (`+Y` up), where a cart's pole is
   *   held and its `coupling` is drawn from (`AutoMovieMotionVehicle.tow`
   *   names it as the leader's site). It rides the neck with the yoke.
   * - `head`: an ox's poll on the top of its head, a surface facing up as wide as
   *   the head, which a roper's loop targets.
   * - `horns`: the middle between an ox's horn bases on the skull, a surface
   *   facing up as wide as the bases are apart, a head loop's target.
   * - `hind`: the middle between an ox's hocks, a surface as wide as the hocks
   *   are apart, where a heel loop closes.
   */
  export type Affordance =
    | "lead"
    | "leftLoad"
    | "rightLoad"
    | "hitch"
    | "head"
    | "horns"
    | "hind";

  /** An open-up U hook made from three real circular bars, all lengths metres. */
  export interface IHook {
    /** Circular bar radius, positive finite metres. */
    radius: number;

    /** Clear fore-aft opening between the two upright bars, metres. */
    opening: number;

    /**
     * Vertical clear depth from the inner bearing surface to the open ends,
     * metres.
     */
    depth: number;
  }

  /** Optional assemblies, with every dimension explicitly authored. */
  export interface IParams {
    /** Crossbeam in front of the neck root, with a connected hitch hook. */
    yoke?: IYoke;

    /**
     * Two side pads, longitudinal rails and over-back crossbars, with two load
     * hooks.
     */
    pack?: IPack;
  }

  /**
   * A yoke's authored dimensions, metres: a lateral crossbeam at a distance
   * along the neck axis, kept a clearance off neck and trunk, with its hitch
   * hook.
   */
  export interface IYoke {
    /**
     * The beam's whole length across the neck, metres; it must span the neck,
     * the beam's radius and the clearance.
     */
    width: number;

    /** Circular crossbeam radius, metres. */
    radius: number;

    /**
     * Distance along the neck axis from its root, metres, inside the neck's
     * positive span.
     */
    neckAt: number;

    /**
     * Free beam/hitch separation from neck and trunk, metres, zero allowed; the
     * separate visible bearing rail touches the neck.
     */
    clearance: number;

    /** Authored hitch geometry; its radius cannot exceed the beam's. */
    hook: IHook;
  }

  /**
   * A pack frame's authored dimensions, metres: two side pads on rails, kept a
   * clearance off the body, with one shared load hook shape.
   */
  export interface IPack {
    /**
     * The pads' and rails' length fore and aft, metres; the crossbars must fit
     * the trunk behind where the neck joins it.
     */
    length: number;

    /**
     * Each side pad's vertical width, metres; must fit the barrel and stay
     * above ground.
     */
    width: number;

    /** Each side pad's lateral thickness, metres. */
    thickness: number;

    /** Supporting rail radius, metres; its diameter must fit the pad thickness. */
    railRadius: number;

    /**
     * Free pad/frame separation from the body, metres, zero allowed; separate
     * visible bearing rails touch its upper flanks.
     */
    clearance: number;

    /**
     * Both load hooks share these explicit dimensions; each fits within the
     * pad's length.
     */
    hook: IHook;
  }

  /**
   * Add admitted yoke/pack geometry and their three possible real hook sites.
   *
   * @param builder The animal builder, whose caller supplies total
   *   equipment-inclusive mass.
   * @param rig Canonical +Z-forward rest landmarks of that animal.
   * @param params Complete authored metre dimensions for each requested
   *   assembly.
   * @param archetype The producer identity reported by a parameter refusal.
   * @param spheres Additional emitted body spheres, in neutral model metres;
   *   defaults to an empty list and is copied during planning.
   * @returns Completion or the invalid dimensions, rig fit or clearance findings.
   * @throws {RangeError} If an additional sphere has a nonpositive radius.
   * @throws {Error} If the producer already used one of this equipment's part
   *   identities.
   */
  export function lay(
    builder: AutoMovieArchetypeBuilder<
      Affordance,
      AutoMovieArchetypeQuadrupedBody.Dimension
    >,
    rig: AutoMovieArchetypeQuadrupedBody.IRig,
    params: IParams,
    archetype: string,
    spheres: readonly ISphere[] | undefined = undefined,
  ): AutoMovieArchetype.IAdmission<undefined> {
    return layQuadrupedEquipmentArchetype(
      builder,
      rig,
      params,
      archetype,
      spheres,
    );
  }

  /**
   * Admit and plan complete authored equipment without mutating a builder.
   *
   * @param rig Neutral body landmarks and dimensions, metres.
   * @param params Complete authored assemblies; absence plans no parts.
   * @param archetype Producer identity used by actionable refusals.
   * @param spheres Additional body spheres in neutral model metres; defaults to
   *   an empty list, distinct from the ordinary rig envelope.
   * @returns A fixed-size equipment plan with independent additional-sphere
   *   copies, ready for one or more independent emissions.
   * The failure reports these input findings. For invalid assembly dimensions or
   *   insufficient body clearance.
   * @throws {RangeError} For nonpositive additional sphere radii.
   */
  export function prepare(
    rig: AutoMovieArchetypeQuadrupedBody.IRig,
    params: IParams,
    archetype: string,
    spheres: readonly ISphere[] | undefined = undefined,
  ): AutoMovieArchetype.IAdmission<IQuadrupedEquipmentPlan> {
    const prepared: AutoMovieArchetype.IAdmission<IQuadrupedEquipmentPlan> =
      prepareQuadrupedEquipmentArchetype(rig, params, archetype, spheres);
    return prepared.success ? prepared : refusedArchetypeConstruction(prepared.errors);
  }
}
