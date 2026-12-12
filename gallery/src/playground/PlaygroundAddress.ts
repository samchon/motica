import { AutoMovieEngineHumanoidSurfaceRegions, AutoMovieEngineScheduleCut } from "@automovie/engine";
import type {
  IAutoMovieHumanForceSite,
  IAutoMovieIntent,
  IAutoMovieMotionHumanForceImpulseInput,
  IAutoMovieMotionHumanImpulse,
} from "@automovie/interface";
import LZString from "lz-string";
import type { IPlaygroundComposition } from "./structures/IPlaygroundComposition";

/**
 * The composition in the page's address, so a link reproduces a performance.
 *
 * The composition is JSON, compressed with lz-string, in the fragment under the
 * key `c`. The query is left to the inspector, which keeps its own request
 * there and refuses a key it does not know.
 */
export namespace PlaygroundAddress {
  /** The newest composition format; versions 1 and 2 remain readable. */
  export const VERSION: IPlaygroundComposition["version"] = 3;

  /** Every version this page reads. */
  const READS: readonly number[] = [1, 2, 3];

  /** The fragment key the composition is kept under. */
  const KEY: string = "c";

  /**
   * Write a composition as a fragment.
   *
   * @param composition The composition.
   * @returns The fragment, with its leading `#`.
   * @throws {Error} When a cut is malformed, authored forces are damaged or
   *   need version 3.
   */
  export function encode(composition: IPlaygroundComposition): string {
    admitForces(composition);
    const canonical: IPlaygroundComposition = normalizeCuts(composition);
    return `#${KEY}=${LZString.compressToEncodedURIComponent(JSON.stringify(canonical))}`;
  }

  /**
   * Read the composition of a fragment.
   *
   * @param hash The address's fragment, with or without its leading `#`.
   * @returns The composition with numeric object seeds, or null when the
   *   fragment carries none. A saved text seed is read as the same number that
   *   the former model producer received.
   * @throws {Error} When the fragment's composition or a cut cannot be read, or
   *   is of another version, naming the version it needs.
   */
  export function decode(hash: string): IPlaygroundComposition | null {
    const text: string | null = new URLSearchParams(
      hash.startsWith("#") ? hash.slice(1) : hash,
    ).get(KEY);
    if (text === null || text === "") return null;

    let value: unknown;
    try {
      value = JSON.parse(
        LZString.decompressFromEncodedURIComponent(text) ?? "",
      );
    } catch {
      throw new Error("The address carries a composition that cannot be read");
    }
    if (typeof value !== "object" || value === null)
      throw new Error("The address carries a composition that cannot be read");

    const version: unknown = (value as IVersionedAddress).version;
    if (typeof version !== "number" || !READS.includes(version))
      throw new Error(
        `The address carries a composition of version ${String(version)}; this page reads versions ${READS.join(" and ")}`,
      );
    const composition: IPlaygroundComposition = value as IPlaygroundComposition;
    const objects: IPlaygroundComposition.IObject[] | undefined = readObjects(
      composition.objects,
    );
    if (
      typeof composition.seed !== "string" ||
      !Array.isArray(composition.performers) ||
      !composition.performers.every(performer) ||
      !Array.isArray(composition.mutuals) ||
      !composition.mutuals.every(
        (mutual: unknown): boolean =>
          record(mutual) &&
          typeof mutual.name === "string" &&
          record(mutual.cast) &&
          record(mutual.params),
      ) ||
      (composition.entityMotion !== undefined &&
        !entityMotion(composition.entityMotion)) ||
      (composition.water !== undefined &&
        (composition.entityMotion !== undefined ||
          !Array.isArray(composition.water) ||
          !composition.water.every((law: unknown): boolean =>
            record(law) && law.name === "AutoMovieMotionWave.ocean" &&
            token(law.subject) && record(law.params),
          )))
    )
      throw new Error("The address carries a composition that cannot be read");
    admitForces(composition);
    return normalizeCuts({
      ...composition,
      ...(objects === undefined ? {} : { objects }),
      ...(composition.forces === undefined
        ? {}
        : { forces: migrateForces(composition.forces) }),
    });
  }

  /** Check the stored entity-motion envelope before preparing any law. */
  function entityMotion(value: unknown): boolean {
    return record(value) && numeric(value.end) && Array.isArray(value.laws) &&
      value.laws.every((law: unknown): boolean =>
        record(law) && token(law.name) && token(law.subject) && record(law.params),
      ) && (value.groups === undefined || (Array.isArray(value.groups) &&
        value.groups.every((law: unknown): boolean => record(law) && token(law.name) &&
          Array.isArray(law.subjects) && law.subjects.every(token) && record(law.params),
        )
      )) && (value.water === undefined || (Array.isArray(value.water) &&
        value.water.every((law: unknown): boolean =>
          record(law) && token(law.name) && token(law.subject) && record(law.params),
        ))) && (value.cloth === undefined || (record(value.cloth) &&
          value.cloth.name === "AutoMovieMotionCloth.capsuleExchange" &&
          token(value.cloth.subject) && token(value.cloth.capsule) &&
          record(value.cloth.velocity) && numeric(value.cloth.velocity.x) &&
          numeric(value.cloth.velocity.y) && numeric(value.cloth.velocity.z)));
  }

  /** Canonicalize cuts without changing a saved composition's other data. */
  function normalizeCuts(
    composition: IPlaygroundComposition,
  ): IPlaygroundComposition {
    return {
      ...composition,
      performers: composition.performers.map(
        (person: IPlaygroundComposition.IPerformer) => ({
          ...person,
          actions: person.actions.map(normalizeAction),
        }),
      ),
    };
  }

  /** Normalize one action and every action nested in its overlays. */
  function normalizeAction(
    action: IPlaygroundComposition.IAction,
  ): IPlaygroundComposition.IAction {
    return {
      ...action,
      params: savedParams(action),
      ...(action.until === undefined
        ? {}
        : { until: savedCut(action.until) }),
      ...(action.over === undefined
        ? {}
        : { over: action.over.map(normalizeAction) }),
    };
  }

  /**
   * Convert the earlier stand and face-contact action inputs into current
   * template parameters.
   */
  function savedParams(
    action: IPlaygroundComposition.IAction,
  ): IPlaygroundComposition.IAction["params"] {
    if (action.name === "handToFace" && "contact" in action.params)
      return savedFaceContact(action.params);
    if (
      action.name !== "stand" ||
      action.params.hold !== undefined ||
      !("seconds" in action.params)
    )
      return action.params;
    const { seconds, ...params } = action.params;
    return { ...params, hold: seconds };
  }

  /** Preserve the hand, dwell and working point of a saved face-contact task. */
  function savedFaceContact(
    input: IPlaygroundComposition.IAction["params"],
  ): IPlaygroundComposition.IAction["params"] {
    const { contact, hold, ...params } = input;
    if (!record(contact) || (hold !== undefined && typeof hold !== "number"))
      throw new Error("The address carries a face contact that cannot be read");
    const { type } = contact;
    if (type === "drink" || type === "phone") {
      if (contact.prop !== undefined && !token(contact.prop))
        throw new Error("The address carries a face prop that cannot be read");
      const dwell: number = hold ?? (type === "drink" ? 1.71 : 3);
      return {
        ...params,
        kind: type,
        ...(contact.prop === undefined
          ? { hand: params.hand ?? "right" }
          : { prop: contact.prop }),
        strokeSeconds: type === "drink" ? dwell : 0,
        hold: type === "drink" ? 0 : dwell,
      };
    }
    if ((type !== "touch" && type !== "cover" && type !== "wipe") || !token(contact.region))
      throw new Error("The address carries a face contact that cannot be read");
    const dwell: number = hold ?? (type === "wipe" ? 0.6 : type === "cover" ? 1.2 : 1);
    // The current row names the right-hand reference even for a left action.
    const region: string = params.hand === "left"
      ? contact.region.replace(/(?:Left|Right)$/u, (side) => side === "Left" ? "Right" : "Left")
      : contact.region;
    return {
      ...params,
      hand: params.hand ?? "right",
      strokeSeconds: type === "wipe" ? dwell : 0,
      kind: {
        type: "row",
        row: {
          region,
          effector: type === "touch"
            ? { surface: "indexTip", shape: "point" }
            : { surface: "palm", shape: "flat" },
          kind: type === "wipe" ? "rub" : "hold",
          count: 1,
          hold: type === "wipe" ? 0 : dwell,
          tangent: "across",
          head: 0,
          at: "atFace",
        },
      },
    };
  }

  /** Convert the shapes saved by the website before the SDK required tagged cuts. */
  function savedCut(value: unknown): IAutoMovieIntent.IUntil {
    if (record(value)) {
      const keys: string[] = Object.keys(value);
      if (keys.length === 1 && !("type" in value)) {
        if ("share" in value)
          return AutoMovieEngineScheduleCut.normalize({ type: "share", ratio: value.share });
        if ("event" in value)
          return AutoMovieEngineScheduleCut.normalize({ type: "event", event: value.event });
        if ("proximity" in value)
          return AutoMovieEngineScheduleCut.normalize({ type: "proximity", proximity: value.proximity });
      }
      if (!("type" in value) && "of" in value && "event" in value)
        return AutoMovieEngineScheduleCut.normalize({ ...value, type: "anchor-event" });
      if (keys.length === 2 && value.type === "share" && "share" in value)
        return AutoMovieEngineScheduleCut.normalize({ type: "share", ratio: value.share });
    }
    return AutoMovieEngineScheduleCut.normalize(value);
  }

  /**
   * Admit the object list with legacy text seeds converted at the address
   * boundary.
   */
  function readObjects(
    value: unknown,
  ): IPlaygroundComposition.IObject[] | undefined {
    if (value === undefined) return undefined;
    if (!Array.isArray(value))
      throw new Error("The address carries a composition that cannot be read");
    const objects: unknown[] = value.map(migrateObjectSeed);
    if (!objects.every(object))
      throw new Error("The address carries a composition that cannot be read");
    return objects;
  }

  /** Numeric conversion formerly done by the producer for saved text seeds. */
  function migrateObjectSeed(value: unknown): unknown {
    if (!record(value) || (!token(value.seed) && value.seed !== ""))
      return value;
    return { ...value, seed: Number(value.seed) };
  }

  /**
   * Refuse lost force capabilities and malformed impulses before JSON or
   * playback can discard them.
   */
  function admitForces(composition: IPlaygroundComposition): void {
    if (composition.forces === undefined) return;
    if (composition.version !== 3)
      throw new Error("Authored impulses require composition version 3");
    if (
      !Array.isArray(composition.forces) ||
      !composition.forces.every(
        (value: unknown): boolean =>
          impulse(value) &&
          record(value) &&
          composition.performers.some(
            (person: IPlaygroundComposition.IPerformer): boolean =>
              person.subject === value.subject,
          ),
      )
    )
      throw new Error(
        "The address carries an authored impulse that cannot be read",
      );
  }

  /** Whether a value is a plain object, which every record of a composition is. */
  function record(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  /**
   * Whether a subject or anatomical token names something rather than empty
   * text.
   */
  function token(value: unknown): value is string {
    return typeof value === "string" && value.trim().length !== 0;
  }

  /**
   * Whether a parsed JSON value is a number; JSON grammar admits no NaN or
   * Infinity.
   */
  function numeric(value: unknown): boolean {
    return typeof value === "number";
  }

  /**
   * Whether a value is a finite world vector, so damaged impulse data cannot
   * turn into an unforced stance.
   */
  function vector(value: unknown): boolean {
    return (
      record(value) &&
      ["x", "y", "z"].every((axis: string): boolean => numeric(value[axis]))
    );
  }

  /**
   * Check the serialized shape; the public type owns the authored region and
   * bone vocabulary.
   */
  function impulse(value: unknown): boolean {
    return (
      record(value) &&
      value.kind === "impulse" &&
      token(value.subject) &&
      (numeric(value.time) ? value.seconds === undefined : value.time === undefined && numeric(value.seconds)) &&
      site(value.at) &&
      vector(value.impulse)
    );
  }

  /**
   * Whether a force site is a tagged region or bone point, or a form saved
   * before the tag: a region name or an untagged bone point.
   */
  function site(value: unknown): boolean {
    if (token(value)) return true;
    if (!record(value)) return false;
    if (value.type === "region") return token(value.region);
    return (
      (value.type === "bone" || value.type === undefined) &&
      token(value.bone) &&
      vector(value.point)
    );
  }

  /** Read saved impulses with their sites under the tags the performance takes. */
  function migrateForces(
    forces: readonly IAutoMovieMotionHumanForceImpulseInput[],
  ): IAutoMovieMotionHumanImpulse[] {
    return forces.map(
      ({
        seconds, time, at, ...force
      }: IAutoMovieMotionHumanForceImpulseInput & IWithoutDuration): IAutoMovieMotionHumanImpulse => ({
        ...force,
        time: time ?? seconds!,
        at: taggedSite(at),
      }),
    );
  }

  /** A site's tagged form; a region name is the region shorthand. */
  function taggedSite(
    at: IAutoMovieHumanForceSite.Input,
  ): IAutoMovieHumanForceSite {
    if (typeof at === "string") return { type: "region", region: at };
    if (at.type !== undefined) return at;
    return { type: "bone", bone: at.bone, point: at.point };
  }

  /**
   * Whether a value has the members the editor reads of an action, through the
   * actions performed over it.
   */
  function action(value: unknown): boolean {
    return (
      record(value) &&
      typeof value.name === "string" &&
      record(value.params) &&
      (value.catching === undefined ||
        (record(value.catching) &&
          typeof value.catching.prop === "string" &&
          Array.isArray(value.catching.hands) &&
          value.catching.hands.every((hand) => hand === "left" || hand === "right"))) &&
      (value.over === undefined ||
        (Array.isArray(value.over) && value.over.every(action)))
    );
  }

  /** Whether a value is a quaternion's four numbers. */
  function quaternion(value: unknown): boolean {
    return (
      record(value) &&
      ["x", "y", "z", "w"].every(
        (k: string): boolean => typeof value[k] === "number",
      )
    );
  }

  /** Admit a serialized native path before the SDK validates its geometry. */
  function trajectory(value: unknown): boolean {
    return (
      record(value) &&
      (value.kind === undefined || value.kind === "trajectory") &&
      numeric(value.cruise) &&
      Array.isArray(value.legs) &&
      value.legs.every(
        (leg: unknown): boolean =>
          record(leg) &&
          (leg.kind === "straight"
            ? numeric(leg.length)
            : leg.kind === "turn" && numeric(leg.radius) && numeric(leg.angle)),
      ) &&
      ["acceleration", "deceleration", "startSpeed", "endSpeed"].every(
        (field: string): boolean =>
          value[field] === undefined || numeric(value[field]),
      ) &&
      (value.at === undefined || seconds(value.at)) &&
      (value.water === undefined || token(value.water)) &&
      (value.row === undefined ||
        (record(value.row) && numeric(value.row.stroke) &&
          numeric(value.row.driveEnd) && numeric(value.row.recoveryStart) &&
          numeric(value.row.bladeClearance))) &&
      (value.speeds === undefined ||
        (Array.isArray(value.speeds) && value.speeds.every(numeric)))
    );
  }

  /**
   * Admit a film second or the action instants it is the latest of
   * (`IPlaygroundComposition.Seconds`).
   */
  function seconds(value: unknown): boolean {
    return (
      numeric(value) ||
      (Array.isArray(value) &&
        value.length !== 0 &&
        value.every(
          (instant: unknown): boolean =>
            record(instant) &&
            typeof instant.of === "string" &&
            typeof instant.event === "string" &&
            (instant.offset === undefined || numeric(instant.offset)),
        ))
    );
  }

  function objectParameter(value: unknown): boolean {
    return typeof value === "number" || typeof value === "string" ||
      (record(value) && Object.values(value).every(objectParameter));
  }

  function object(value: unknown): value is IPlaygroundComposition.IObject {
    return (
      record(value) &&
      typeof value.subject === "string" &&
      typeof value.producer === "string" &&
      (value.kind === undefined || typeof value.kind === "string") &&
      (value.seed === undefined || typeof value.seed === "number") &&
      (value.params === undefined ||
        (record(value.params) && Object.values(value.params).every(objectParameter))) &&
      typeof value.x === "number" &&
      typeof value.z === "number" &&
      (value.y === undefined || typeof value.y === "number") &&
      (value.rotation === undefined || quaternion(value.rotation)) &&
      (value.trajectory === undefined || trajectory(value.trajectory)) &&
      (value.tow === undefined || (record(value.tow) && value.trajectory === undefined &&
        token(value.tow.leader) && token(value.tow.site))) &&
      (value.aidWalk === undefined ||
        (record(value.aidWalk) && token(value.aidWalk.subject))) &&
      (value.joints === undefined ||
        (value.trajectory !== undefined &&
          record(value.joints) &&
          Object.values(value.joints).every(
            (keys: unknown) =>
              Array.isArray(keys) &&
              keys.every(
                (key: unknown) =>
                  record(key) && seconds(key.seconds) && numeric(key.value),
              ),
          ))) &&
      (value.worn === undefined ||
        // A piece fitted to its wearer names the slot it covers; the fitting
        // refuses a slot its kind does not cover.
        (record(value.worn) &&
          typeof value.worn.subject === "string" &&
          typeof value.worn.slot === "string" &&
          value.worn.bone === undefined &&
          value.worn.offset === undefined &&
          value.worn.contact === undefined &&
          value.worn.hip === undefined) ||
        (record(value.worn) &&
          typeof value.worn.subject === "string" &&
          value.worn.slot === undefined &&
          typeof value.worn.bone === "string" &&
          record(value.worn.offset) &&
          record(value.worn.offset.position) &&
          ["x", "y", "z"].every(
            (k: string): boolean =>
              typeof (value.worn as IWornPosition).offset.position[k] === "number",
          ) &&
          quaternion(value.worn.offset.rotation) &&
          (value.worn.contact === undefined ||
            (value.worn.hip === undefined && record(value.worn.contact) &&
              typeof value.worn.contact.site === "string" &&
              typeof value.worn.contact.region === "string" &&
              Object.hasOwn(AutoMovieEngineHumanoidSurfaceRegions.TABLE, value.worn.contact.region))) &&
          (value.worn.hip === undefined ||
            (record(value.worn.hip) &&
              (value.worn.hip.side === "left" ||
                value.worn.hip.side === "right") &&
              numeric(value.worn.hip.height) &&
              numeric(value.worn.hip.ahead) &&
              numeric(value.worn.hip.room) &&
              record(value.worn.hip.mouth) &&
              ["x", "y", "z"].every((k: string): boolean =>
                numeric(
                  (value.worn as IWornMouth)
                    .hip.mouth[k],
                ),
              ))))) &&
      (value.fixed === undefined || typeof value.fixed === "boolean") &&
      (value.sheath === undefined ||
        (record(value.sheath) &&
          value.worn === undefined &&
          ["carrier", "mouth", "tip", "handle"].every(
            (k: string): boolean =>
              typeof (value.sheath as Record<string, unknown>)[k] === "string",
          ) &&
          typeof value.sheath.clearance === "number")) &&
      (value.mounted === undefined ||
        (record(value.mounted) &&
          value.sheath === undefined &&
          value.worn === undefined &&
          typeof value.mounted.prop === "string" &&
          typeof value.mounted.point === "string" &&
          record(value.mounted.offset) &&
          vector(value.mounted.offset.position) &&
          quaternion(value.mounted.offset.rotation))) &&
      (value.soft === undefined ||
        (value.worn === undefined && value.fixed !== true &&
          value.mounted === undefined && value.sheath === undefined &&
          value.trajectory === undefined && value.tow === undefined &&
          value.joints === undefined && value.aidWalk === undefined &&
          textile(value.soft))) &&
      typeof value.yaw === "number"
    );
  }

  /** Check the saved shape and let the native solver admit the numbers. */
  function textile(value: unknown): boolean {
    const material = (row: unknown): row is Record<string, unknown> =>
      record(row) && ["structural", "shear", "bend"].every((name) => numeric(row[name]));
    return record(value) &&
      numeric(value.columns) && numeric(value.rows) && numeric(value.friction) &&
      (value.staff === undefined || token(value.staff)) &&
      record(value.solver) && vector(value.solver.gravity) &&
      ["fixedStepDuration", "drag", "iterations", "referenceSpeed", "maxSteps"].every(
        (name) => numeric((value.solver as Record<string, unknown>)[name]),
      ) &&
      material(value.solver.stiffness) &&
      (value.solver.compliance === undefined || value.solver.compliance === null ||
        (material(value.solver.compliance) &&
          (value.solver.compliance.dihedral === undefined ||
            value.solver.compliance.dihedral === null ||
            numeric(value.solver.compliance.dihedral)))) &&
      (value.anchors === undefined ||
        (Array.isArray(value.anchors) && value.anchors.every((anchor: unknown) =>
          record(anchor) && token(anchor.id) && numeric(anchor.particle) &&
          (anchor.position === null || vector(anchor.position)) &&
          (anchor.binding === undefined || (record(anchor.binding) &&
            vector(anchor.binding.offset) &&
            (anchor.binding.kind === "node" && token(anchor.binding.node) ||
              anchor.binding.kind === "actor-bone" && token(anchor.binding.actor) && token(anchor.binding.bone)))),
        ))) &&
      (value.colliders === undefined ||
        (Array.isArray(value.colliders) && value.colliders.every(textileCollider)));
  }

  /** Validate the JSON shape of the solver's static and actor-bound colliders. */
  function textileCollider(value: unknown): boolean {
    if (!record(value) || !token(value.id)) return false;
    switch (value.kind) {
      case "plane": return vector(value.normal) && numeric(value.offset);
      case "sphere": return vector(value.center) && numeric(value.radius);
      case "box": return vector(value.min) && vector(value.max);
      case "body-capsule":
        return token(value.actor) && record(value.capsule) &&
          token(value.capsule.from) && token(value.capsule.to) && numeric(value.capsule.radius);
      default: return false;
    }
  }

  /** Whether a value has the members the editor reads of a performer. */
  function performer(value: unknown): boolean {
    return (
      record(value) &&
      typeof value.subject === "string" &&
      typeof value.body === "string" &&
      typeof value.x === "number" &&
      typeof value.z === "number" &&
      (value.y === undefined || typeof value.y === "number") &&
      typeof value.yaw === "number" &&
      typeof value.proficiency === "string" &&
      Array.isArray(value.actions) &&
      value.actions.every(action)
    );
  }

  interface IVersionedAddress {
    version?: unknown;
  }

  interface IWithoutDuration {
    seconds?: number;
  }

  interface IPositionRecord {
    position: Record<string, unknown>;
  }

  interface IWornPosition {
    offset: IPositionRecord;
  }

  interface IMouthRecord {
    mouth: Record<string, unknown>;
  }

  interface IWornMouth {
    hip: IMouthRecord;
  }
}
