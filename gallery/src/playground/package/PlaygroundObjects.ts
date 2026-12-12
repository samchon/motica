import { AutoMovieArchetypeArmour, AutoMovieArchetypeFrame } from "@automovie/archetypes";
import { AutoMovieEngineQuaternion, AutoMovieEngineRigidTransform, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieError,
  IAutoMovieErrorAlternatives,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanProp,
  IAutoMovieTransform,
} from "@automovie/interface";
import * as motions from "@automovie/motions";
import { ArchetypeRegistry } from "../../archetypes/ArchetypeRegistry";
import { SceneArchetype } from "../../scenes/package/SceneArchetype";
import type { IPlaygroundComposition } from "../structures/IPlaygroundComposition";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";
import { PlaygroundBodies } from "./PlaygroundBodies";
import { playgroundAidWalkAction } from "./playgroundAidWalkAction";
import { playgroundVehicleTrajectory } from "./playgroundVehicleTrajectory";
import type { playgroundWaterLaw } from "./playgroundWaterLaw";

/**
 * The archetypes a composition places, as the props and seats its actions read,
 * through `AutoMovieMotionHumanObject` of `@automovie/motions`.
 *
 * A composition is plain data, so an action names a seat or an opening by the
 * object that carries it: a parameter value `{ "$seat": "<object subject>" }`
 * or `{ "$aperture": "<object subject>" }`, with an optional `"id"` for the
 * affordance, is replaced by that object's seat or opening before the chain is
 * built. A seat names its object as its carrier whenever the sit reads anything
 * of that object: an object that travels a `trajectory`, so a sit on it moves with
 * it, or a seat that declares the rests and holds its sitter takes
 * (`IAutoMovieAffordance.footrests`, `handholds`), so what bears on them bears
 * on the object (`IAutoMovieMotionHumanSeated.ISeat.carrier`).
 */
export namespace PlaygroundObjects {
  type IPlacement = IAutoMovieMotionHumanObject.IPlacement;

  interface IReferenceRefusal extends IAutoMovieConstraintError {
    readonly feasible: IAutoMovieErrorAlternatives;
  }

  /** Staged props and the source models used by their action references. */
  export interface IPrepared {
    props: IAutoMovieMotionHumanProp[] | undefined;
    models: ReadonlyMap<string, SceneArchetype.Model>;
  }

  /** One placed object and its fitted appearance. */
  interface IStaged {
    object: IPlaygroundComposition.IObject;
    fitting: AutoMovieArchetypeArmour.IAssemblyPiece | undefined;
    rest: SceneArchetype.Model;
  }

  interface IFittedObject extends IPlaygroundComposition.IObject {
    worn: IPlaygroundComposition.IWornFitted;
  }

  /**
   * The props of a composition's objects.
   *
   * @param objects The placed objects.
   * @param performers The performers: those who author floor-aid routes, and
   *   the wearers whose bodies fit and hang worn objects.
   * @param gaits Receives each ridden animal's own gait changes as the cue
   *   track `<subject>:gaits`, and each trajectory ride's other instants (`depart`,
   *   `stop` and the rest) as the cue track `<subject>:trajectory`.
   * @param oceans The prepared surfaces available to hull trajectories.
   * Keeps placed props available when a route or attachment cannot be realized.
   */
  export function props(
    objects: readonly IPlaygroundComposition.IObject[],
    performers: readonly IPlaygroundComposition.IPerformer[],
    gaits: Record<string, IPlaygroundComposition.ICue[]> = {},
    oceans?: ReadonlyMap<string, playgroundWaterLaw.IPlacedOcean>,
    observe?: PlaygroundConstraintRefusal.ObserveSample,
  ): IAutoMovieResult<IPrepared, IAutoMovieError> {
    const models = new Map<string, SceneArchetype.Model>();
    if (objects.length === 0) return { success: true, value: { props: undefined, models } };
    const errors: IAutoMovieError[] = [];
    const warnings: IAutoMovieError[] = [];
    const human: typeof motions.AutoMovieMotionHumanObject =
      motions.AutoMovieMotionHumanObject;
    // A costume piece fitted to its wearer is built and worn where the
    // wearer's whole fitting binds it, read once for all of that wearer's
    // pieces.
    const fitted = fit(objects, performers);
    if (!fitted.success) errors.push(...fitted.errors);
    warnings.push(...(fitted.warnings ?? []));
    const staged: IStaged[] = [];
    for (const object of objects) {
      const fitting = fitted.value.get(object.subject);
      if (fitting === undefined && SceneArchetype.fits(object)) continue;
      const built = fitting === undefined
        ? PlaygroundConstraintRefusal.located(SceneArchetype.prepare(object), object.subject)
        : { success: true as const, value: fitting.model };
      if (!built.success) {
        errors.push(...built.errors);
        warnings.push(...(built.warnings ?? []));
        continue;
      }
      if ("warnings" in built) warnings.push(...(built.warnings ?? []));
      models.set(object.subject, built.value);
      staged.push({ object, fitting, rest: built.value });
    }
    const indexed = new Map(staged.map((entry) => [entry.object.subject, entry]));
    const trajectories = new Map<string, playgroundVehicleTrajectory.ITrajectory | undefined>();
    const visiting = new Set<string>();
    const refused = new Set<string>();
    function travelOf(subject: string): playgroundVehicleTrajectory.ITrajectory | undefined {
      if (trajectories.has(subject)) return trajectories.get(subject);
      const entry = indexed.get(subject);
      if (visiting.has(subject) || entry === undefined) {
        errors.push(PlaygroundConstraintRefusal.finding(
          subject, "tow.leader", subject,
          entry === undefined ? `The tow leader ${subject} is not placed.` : `A tow returns to ${subject}.`,
          "Choose a placed leader outside the dependent tow chain.",
        ));
        refused.add(subject);
        return undefined;
      }
      visiting.add(subject);
      const leader = entry.object.tow?.leader;
      const following = leader === undefined ? undefined : travelOf(leader);
      const result = leader !== undefined && refused.has(leader)
        ? undefined
        : playgroundVehicleTrajectory(entry.object, entry.rest, oceans, following, observe);
      visiting.delete(subject);
      if (result !== undefined) {
        warnings.push(...(result.warnings ?? []));
        if (!result.success) errors.push(...result.errors);
      }
      if (result === undefined || (!result.success && result.value === null)) refused.add(subject);
      const travel = result?.value ?? undefined;
      trajectories.set(subject, travel);
      return travel;
    }

    // An object worn at the start rides the wearer's bone until a hand
    // draws it, as `IAutoMovieMotionHumanProp.worn` says.
    const made: IAutoMovieMotionHumanProp[] = staged.map(
      ({ object, fitting, rest }): IAutoMovieMotionHumanProp => {
        if (object.soft !== undefined) {
          const flat = (): IAutoMovieMotionHumanProp =>
            human.prop(object.subject, rest, placement(object));
          if (
            object.worn !== undefined || object.fixed === true ||
            object.mounted !== undefined || object.sheath !== undefined ||
            object.trajectory !== undefined || object.tow !== undefined ||
            object.joints !== undefined || object.aidWalk !== undefined
          ) {
            errors.push(PlaygroundConstraintRefusal.finding(
              object.subject, "soft", object.soft,
              `Textile ${object.subject} moves through its material anchors and grips.`,
              "Remove rigid placement, vehicle motion or articulation from the textile.",
            ));
            return flat();
          }
          if (object.soft.staff !== undefined) {
            const staff = indexed.get(object.soft.staff);
            if (staff === undefined || staff.object.soft !== undefined ||
                staff.object.producer !== object.producer || staff.object.kind !== object.kind) {
              errors.push(PlaygroundConstraintRefusal.finding(
                object.subject, "soft.staff", object.soft.staff,
                `Textile ${object.subject} needs its placed rigid flag staff.`,
                "Place a rigid copy of this flag as its named staff.",
              ));
              return flat();
            }
          }
          const textile = PlaygroundConstraintRefusal.located(
            human.textile(object.subject, rest, placement(object), object.soft), object.subject,
          );
          warnings.push(...(textile.warnings ?? []));
          if (!textile.success) errors.push(...textile.errors);
          return textile.value ?? flat();
        }
        const travel: playgroundVehicleTrajectory.ITrajectory | undefined = travelOf(object.subject);
        if (travel !== undefined && travel.gaits.length > 0)
          gaits[`${object.subject}:gaits`] = travel.gaits;
        if (travel !== undefined && travel.instants.length > 0)
          gaits[`${object.subject}:trajectory`] = travel.instants;
        const placed: IPlacement = placement(object);
        const aid = playgroundAidWalkAction(object, performers);
        if (!aid.success) errors.push(...aid.errors);
        let motion: IAutoMovieMotionHumanProp["motion"] = travel?.placement;
        if (aid.success && aid.value !== undefined) {
          if (object.trajectory !== undefined || object.tow !== undefined || object.fixed === true || object.worn !== undefined)
            errors.push(PlaygroundConstraintRefusal.finding(
              object.subject, "aidWalk", object.aidWalk,
              "A floor aid must be a movable placed prop with one route.",
              "Remove the other placement or route from the floor aid.",
            ));
          else {
            const track = PlaygroundConstraintRefusal.located(
              motions.AutoMovieMotionHumanLocomotion.prepareAidTrack(human.prepareFrame()(placed), aid.value),
              object.subject,
            );
            warnings.push(...(track.warnings ?? []));
            if (!track.success) errors.push(...track.errors);
            motion = track.value ?? undefined;
          }
        }
        const prop: IAutoMovieMotionHumanProp = human.prop(
          object.subject,
          rest,
          placed,
          motion,
          travel?.contact,
          travel?.tracks,
          travel?.model,
        );
        const initiallyPlaced: IAutoMovieMotionHumanProp = object.mounted === undefined
          ? prop
          : { ...prop, mounted: object.mounted };
        if (fitting !== undefined) return { ...initiallyPlaced, worn: fitting.worn };
        if (object.worn === undefined || "slot" in object.worn) return initiallyPlaced;
        const worn = wear(object.subject, object.worn, performers, rest);
        if (!worn.success) {
          errors.push(...worn.errors);
          return initiallyPlaced;
        }
        return { ...initiallyPlaced, worn: worn.value };
      },
    );

    // A blade seated in a carrier object is staged with it by `HumanSheath`,
    // which adds the carrier's seat and entry and mounts the blade.
    const bySubject: ReadonlyMap<string, number> = new Map(
      staged.map(({ object }, index) => [object.subject, index]),
    );
    staged.forEach(
      ({ object }: IStaged, index: number): void => {
        if (object.sheath === undefined) return;
        const carrier: number | undefined = bySubject.get(object.sheath.carrier);
        if (carrier === undefined) {
          errors.push(PlaygroundConstraintRefusal.finding(
            object.subject, "sheath.carrier", object.sheath.carrier,
            `The composition does not place the carrier ${object.sheath.carrier}.`,
            "Name the placed carrier or remove its attachment.",
          ));
          return;
        }
        const staging = PlaygroundConstraintRefusal.located(
          motions.AutoMovieMotionProp.sheathe(
            made[carrier]!,
            made[index]!,
            {
              mouth: object.sheath.mouth,
              tip: object.sheath.tip,
              handle: object.sheath.handle,
              clearance: object.sheath.clearance,
            },
          ),
          object.subject,
        );
        warnings.push(...(staging.warnings ?? []));
        if (!staging.success) errors.push(...staging.errors);
        if (staging.value === null) return;
        made[carrier] = staging.value.carrier;
        made[index] = staging.value.blade;
      },
    );
    const value: IPrepared = { props: made, models };
    return errors.length === 0
      ? { success: true, value, warnings }
      : { success: false, value, errors, warnings };
  }

  /** Resolve placed seat and aperture references before binding an action. */
  export function resolve(
    params: Record<string, unknown>,
    objects: readonly IPlaygroundComposition.IObject[],
    models?: ReadonlyMap<string, SceneArchetype.Model>,
  ): IAutoMovieResult<Record<string, unknown>, IAutoMovieError, null> {
    const errors: IAutoMovieError[] = [];
    const warnings: IAutoMovieError[] = [];
    function reference(
      subject: string,
      kind: "seat" | "aperture",
      id: string | undefined,
      path: string,
    ): unknown {
      const object = objects.find((candidate) => candidate.subject === subject);
      if (object === undefined) {
        errors.push(PlaygroundConstraintRefusal.finding(
          subject, path, subject,
          `No placed object named ${subject} supplies this ${kind}.`,
          `Place the object or name a placed ${kind} provider.`,
        ));
        return undefined;
      }
      let rest = models?.get(subject);
      if (rest === undefined) {
        if (models !== undefined) {
          errors.push(PlaygroundConstraintRefusal.finding(
            subject, path, subject,
            `The placed object ${subject} did not produce a usable ${kind}.`,
            `Fix the construction finding on ${subject} or name a different ${kind} provider.`,
          ));
          return undefined;
        }
        const built = PlaygroundConstraintRefusal.located(SceneArchetype.prepare(object), subject);
        warnings.push(...(built.warnings ?? []));
        if (!built.success) {
          errors.push(...built.errors);
          return undefined;
        }
        rest = built.value;
      }
      const placed = placement(object);
      if (kind === "aperture") {
        const openings = motions.AutoMovieMotionHumanObject.prepareApertures(rest)(placed);
        const opening = id === undefined ? openings[0] : openings.find((one) => one.id === id);
        if (opening !== undefined) return opening;
      } else {
        const seats = (rest.affordances ?? []).filter((one) => one.kind === "seat");
        const declared = id === undefined
          ? seats.length === 1 ? seats[0] : undefined
          : seats.find((seat) => seat.id === id);
        const seat = PlaygroundConstraintRefusal.located(
          motions.AutoMovieMotionHumanObject.prepareSeat(
            rest,
            id,
            object.trajectory !== undefined || object.tow !== undefined ||
              declared?.footrests !== undefined ||
              declared?.handholds !== undefined
              ? subject
              : undefined,
          ),
          subject,
        );
        warnings.push(...(seat.warnings ?? []));
        if (seat.success) return seat.value(placed);
        errors.push(...seat.errors);
        return undefined;
      }
      const finding: IAutoMovieConstraintError = PlaygroundConstraintRefusal.finding(
        subject, path, id,
        `The object ${subject} does not resolve the authored ${kind}.`,
        `Name an existing ${kind} on the placed object.`,
      );
      const refused: IReferenceRefusal = {
        ...finding,
        feasible: {
          kind: "alternatives",
          values: (rest.affordances ?? []).filter((one) => one.kind === kind).map((one) => one.id),
        },
      };
      errors.push(refused);
      return undefined;
    }
    function walk(value: unknown, path: string): unknown {
      if (Array.isArray(value)) return value.map((item, index) => walk(item, `${path}[${index}]`));
      if (typeof value !== "object" || value === null) return value;
      const record: Record<string, unknown> = value as Record<string, unknown>;
      const id = typeof record.id === "string" ? record.id : undefined;
      if (typeof record.$seat === "string") return reference(record.$seat, "seat", id, path);
      if (typeof record.$aperture === "string") return reference(record.$aperture, "aperture", id, path);
      return Object.fromEntries(
        Object.entries(record).map(([key, inner]) => [key, walk(inner, `${path}.${key}`)]),
      );
    }
    const value = walk(params, "params") as Record<string, unknown>;
    return errors.length === 0
      ? { success: true, value, warnings }
      : { success: false, value: null, errors, warnings };
  }

  /**
   * Each costume piece fitted to its wearer, built and worn, by its subject:
   * every fitted piece of one wearer bound together on that wearer's body
   * (`AutoMovieArchetypeArmour.assembleCostumeArmour`), each built to that
   * body's measure with its subject as its model id (`SceneArchetype.model`).
   */
  function fit(
    objects: readonly IPlaygroundComposition.IObject[],
    performers: readonly IPlaygroundComposition.IPerformer[],
  ): IAutoMovieResult<ReadonlyMap<string, AutoMovieArchetypeArmour.IAssemblyPiece>, IAutoMovieError> {
    const fitted: Map<string, AutoMovieArchetypeArmour.IAssemblyPiece> =
      new Map();
    const errors: IAutoMovieError[] = [];
    const warnings: IAutoMovieError[] = [];
    const wearers: Map<string, IFittedObject[]> = new Map();
    for (const object of objects) {
      if (!SceneArchetype.fits(object)) continue;
      const group: IFittedObject[] | undefined = wearers.get(object.worn.subject);
      if (group === undefined) wearers.set(object.worn.subject, [object]);
      else group.push(object);
    }
    for (const [subject, group] of wearers) {
      const person: IPlaygroundComposition.IPerformer | undefined = performers.find(
        (candidate: IPlaygroundComposition.IPerformer): boolean => candidate.subject === subject,
      );
      if (person === undefined || !PlaygroundBodies.has(person.body)) {
        for (const object of group)
          errors.push(PlaygroundConstraintRefusal.finding(
            object.subject, "worn.subject", subject,
            `No performer named ${subject} with an installed body can wear ${object.subject}.`,
            "Name a placed performer with an installed body as the wearer.",
          ));
        continue;
      }
      const body: IAutoMovieMotionHumanBody = PlaygroundBodies.get(person.body).body;
      const pieces: Partial<
        Record<
          AutoMovieArchetypeArmour.IAssemblySlot,
          AutoMovieArchetypeArmour.IAssemblyModel
        >
      > = {};
      let conflicting: boolean = false;
      const occupied: Set<AutoMovieArchetypeArmour.IAssemblySlot> = new Set();
      for (const object of group) {
        if (occupied.has(object.worn.slot)) {
          conflicting = true;
          errors.push(PlaygroundConstraintRefusal.finding(
            object.subject, "worn.slot", object.worn.slot,
            `${subject} wears two fitted pieces on ${object.worn.slot}; a fitting takes one a slot.`,
            "Give this wearer one fitted piece per slot.",
          ));
          continue;
        }
        occupied.add(object.worn.slot);
        const built = PlaygroundConstraintRefusal.located(
          SceneArchetype.prepare(object, body.measure), object.subject,
        );
        warnings.push(...(built.warnings ?? []));
        if (!built.success) errors.push(...built.errors);
        else pieces[object.worn.slot] = built.value as AutoMovieArchetypeArmour.IAssemblyModel;
      }
      if (conflicting || Object.keys(pieces).length === 0) continue;
      const assembled = PlaygroundConstraintRefusal.located(
        AutoMovieArchetypeArmour.assembleCostumeArmour({ subject, body, pieces }),
        subject,
      );
      warnings.push(...(assembled.warnings ?? []));
      if (!assembled.success) errors.push(...assembled.errors);
      if (assembled.value === null) continue;
      const source: ReadonlySet<AutoMovieArchetypeArmour.IAssemblyModel | undefined> = new Set(Object.values(pieces));
      for (const piece of assembled.value) {
        // A piece split by bones comes back as segment models, not itself.
        if (source.has(piece.model)) fitted.set(piece.model.id, piece);
        else
          errors.push(PlaygroundConstraintRefusal.finding(
            subject, "worn.slot", piece.model.id,
            `The fitted piece ${piece.model.id} is split over several bones, which one placed object cannot ride.`,
            "Place the fitting as separate bone pieces.",
          ));
      }
    }
    return errors.length === 0
      ? { success: true, value: fitted, warnings }
      : { success: false, value: fitted, errors, warnings };
  }

  /**
   * An object's wear at an offset as the performance takes it: a carrier that
   * hangs at its wearer's hip (`IWornPlaced.hip`) placed on that performer's
   * own body (`AutoMovieMotionProp.hang`), any other wear as given.
   */
  function wear(
    subject: string,
    worn: IPlaygroundComposition.IWornPlaced,
    performers: readonly IPlaygroundComposition.IPerformer[],
    model: SceneArchetype.Model,
  ): IAutoMovieResult<NonNullable<IAutoMovieMotionHumanProp["worn"]>, IAutoMovieError, null> {
    const person = performers.find((performer) => performer.subject === worn.subject);
    if (person === undefined || !PlaygroundBodies.has(person.body))
      return PlaygroundConstraintRefusal.unavailable(
        subject, "worn.subject", worn.subject,
        `No performer named ${worn.subject} with an installed body can wear ${subject}.`,
        "Name a placed performer with an installed body as the wearer.",
      );
    const body = PlaygroundBodies.get(person.body).body;
    const bone = body.skeleton.bones.find((candidate) => candidate.bone === worn.bone)?.bone;
    if (bone === undefined || (worn.hip !== undefined && bone !== "hips"))
      return PlaygroundConstraintRefusal.unavailable(
        subject, "worn.bone", worn.bone,
        `The placement cannot wear ${subject} on ${worn.bone}.`,
        worn.hip === undefined ? "Use a bone of the wearer's rig." : "Hang a hip carrier on the hips.",
      );
    let offset = worn.offset;
    if (worn.contact !== undefined) {
      const region = body.surfaces.regions[worn.contact.region];
      if (region === undefined || region.bone !== bone)
        return PlaygroundConstraintRefusal.unavailable(
          subject, "worn.contact.region", worn.contact.region,
          `${worn.contact.region} cannot fit a prop on ${bone}.`,
          "Choose a surface region attached to the worn placement's bone.",
        );
      let site: IAutoMovieTransform;
      try {
        site = model.affordance(worn.contact.site).frame;
      } catch (error) {
        if (!ArchetypeRegistry.isArchetypeError(error)) throw error;
        return { success: false, value: null, errors: [{
          ...error,
          location: { ...error.location, subject: error.location?.subject ?? subject },
        }] };
      }
      const facing = AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.add(region.point, worn.offset.position),
        AutoMovieEngineVector3.scale(region.normal, -1),
        AutoMovieEngineQuaternion.rotateVector(worn.offset.rotation, AutoMovieArchetypeFrame.axis(site, "x")),
      );
      offset = AutoMovieEngineRigidTransform.prepareCompose({
        position: facing.translation, rotation: facing.rotation,
      })(AutoMovieEngineRigidTransform.inverse({ position: site.translation, rotation: site.rotation }));
    } else if (worn.hip !== undefined)
      offset = motions.AutoMovieMotionProp.hang(
        body,
        { ...worn.hip, rotation: worn.offset.rotation },
      );
    return { success: true, value: { subject: worn.subject, bone, offset } };
  }

  /**
   * Where an object rests: a heading on its floor point, or its whole rotation
   * as a world frame, the two forms `AutoMovieMotionHumanObject.Placement`
   * takes, and whether it is a fixture.
   */
  function placement(object: IPlaygroundComposition.IObject): IPlacement {
    const fixed =
      object.fixed === true ? { fixed: true } : {};
    return object.rotation === undefined
      ? {
          at: { x: object.x, y: object.y ?? 0, z: object.z },
          yaw: object.yaw,
          ...fixed,
        }
      : {
          position: { x: object.x, y: object.y ?? 0, z: object.z },
          rotation: object.rotation,
          ...fixed,
        };
  }
}
