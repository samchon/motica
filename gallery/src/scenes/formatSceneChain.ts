import { AutoMovieEngineScheduleCut, AutoMovieEngineText } from "@automovie/engine";

import { ArchetypeRegistry } from "../archetypes/ArchetypeRegistry";
import { playgroundAidWalkAction } from "../playground/package/playgroundAidWalkAction";
import { PlaygroundConstraintRefusal } from "../playground/package/PlaygroundConstraintRefusal";
import type { IPlaygroundComposition } from "../playground/structures/IPlaygroundComposition";
import { SceneArchetype } from "./package/SceneArchetype";
import type { ISceneChainNames } from "./structures/ISceneChainNames";

/** Display the scene's template playings and its performance input. */
export function formatSceneChain(
  composition: IPlaygroundComposition,
  names: ISceneChainNames,
): string {
  const objects: readonly IPlaygroundComposition.IObject[] =
    composition.objects ?? [];
  const trajectories = new Map<IPlaygroundComposition.IObject, string | null>();
  for (const object of objects) {
    if (object.tow !== undefined) trajectories.set(object, null);
    else if (object.trajectory !== undefined) {
      const planner = ArchetypeRegistry.findTrajectoryExpression(object.producer);
      if (planner !== undefined) trajectories.set(object, planner);
    }
  }
  const imports: Set<string> = new Set<string>(["AutoMovieMotionHumanChain"]);
  const body: string[] = [];
  const requiredParts: string[] = [];
  const aidTracks: Set<string> = new Set();
  const seats: Map<string, ISeatSource> = new Map();
  const bindings: Set<string> = new Set([
    "bodies", "errors", "warnings", "readResult", "unavailable", "cues", "scene", "props", "input", "value",
    "prepared", "performance", "rideFindings", "recordSampleResult", "recordRideSample", "archetypes",
    "Object", "Reflect", "JSON", "Map", "undefined", "seconds", "id", "state", "sample", "posed", "piece",
    "AutoMovieMotionHumanChain", "AutoMovieMotionHumanObject",
    "AutoMovieMotionHumanPerformance", "AutoMovieMotionProp", "AutoMovieMotionHumanLocomotion",
    "AutoMovieEngineQuaternion", "AutoMovieEngineRigidTransform", "AutoMovieEngineVector3",
  ]);
  for (const row of Object.values(names.rows)) {
    bindings.add(row.expression.split(".")[0]!);
    if (row.playing !== undefined) bindings.add(row.playing.split(".")[0]!);
  }
  const subjectNames: Map<string, string> = new Map();
  function claim(stem: string, suffixes: readonly string[] = [""]): string {
    let candidate: string = stem;
    while (suffixes.some((suffix) => bindings.has(candidate + suffix))) candidate += "_";
    for (const suffix of suffixes) bindings.add(candidate + suffix);
    return candidate;
  }
  function nameOf(subject: string): string {
    const previous: string | undefined = subjectNames.get(subject);
    if (previous !== undefined) return previous;
    const name: string = claim(identifier(subject) || "subject", [
      "", "At", "AidTrack", "Site", "Region", "Contact", "Wear", "Costume", "CostumePieces", "Fitting",
      "Trajectory", "Ride", "Joints", "KeyTracks", "State", "Gaits", "Instants", "Sheath",
    ]);
    subjectNames.set(subject, name);
    return name;
  }
  for (const { subject } of [...objects, ...composition.performers]) nameOf(subject);
  let fitsWornRegion: boolean = false;
  function value(v: unknown): string {
    return indent(literal(v, imports, { name: nameOf, seat: seatSource }), "  ");
  }
  function seatSource(subject: string, id: string | undefined): string {
    const key: string = JSON.stringify([subject, id]);
    const existing: ISeatSource | undefined = seats.get(key);
    if (existing !== undefined) return existing.name;
    const name: string = claim(`${nameOf(subject)}Seat${seats.size}`, ["", "Reader"]);
    seats.set(key, { name, subject, id });
    return name;
  }
  function placedSecond(at: IPlaygroundComposition.Seconds, stem: string, mayHold: boolean): string {
    if (typeof at === "number") return String(at);
    const name: string = claim(stem);
    body.push(
      `// Place ${value(at)} on the performance's clock.`,
      `declare const ${name}: ${mayHold ? "number | undefined" : "number"};`,
    );
    return name;
  }
  const { calls, playing, templates, use } = actionSource(names.rows, imports, value, claim);

  // The body of the performer a fitted costume piece is worn by.
  function wearer(subject: string): string {
    const found: IPlaygroundComposition.IPerformer | undefined =
      composition.performers.find(
        (p: IPlaygroundComposition.IPerformer): boolean => p.subject === subject,
      );
    return `bodies[${JSON.stringify(found?.body ?? subject)}]!`;
  }

  body.push(
    "// Each body id's motion body, prepared from the site's measures.",
    "declare const bodies: Record<string, IAutoMovieMotionHumanBody>;",
    "",
    "const errors: IAutoMovieError[] = [];",
    "const warnings: IAutoMovieError[] = [];",
    "function readResult<T, F>(result: IAutoMovieResult<T, IAutoMovieError, F>): T | F {",
    "  warnings.push(...(result.warnings ?? []));",
    "  if (!result.success) errors.push(...result.errors);",
    "  return result.value;",
    "}",
    "const unavailable = () => ({ success: false as const, value: null, errors, warnings });",
    "",
  );
  for (const o of objects) {
    const name: string = nameOf(o.subject);
    const worn: IPlaygroundComposition.IWornFitted | undefined = SceneArchetype.fits(o) ? o.worn : undefined;
    const missingWearer: IPlaygroundComposition.IWornFitted | undefined =
      worn !== undefined && !composition.performers.some(({ subject }) => subject === worn.subject)
        ? worn
        : undefined;
    const factory: ArchetypeRegistry.IFactory | undefined = ArchetypeRegistry.get(o.producer);
    const producer: string =
      factory?.expression ?? `archetypes.${o.producer}`;
    const key: string = names.frames.includes(o.producer)
      ? "frame"
      : names.formats.includes(o.producer)
        ? "format"
        : "kind";
    // A fitted piece is built to its wearer's measure, its subject its id.
    const made: string = options(o, key);
    const fitted: string = worn !== undefined
      ? `${made === "{}" ? "{ " : `${made.slice(0, -2)}, `}measure: ${wearer(worn.subject)}.measure, id: ${JSON.stringify(o.subject)} }`
      : made;
    const call: string = `${producer}(${fitted}${o.seed === undefined ? "" : `, ${JSON.stringify(o.seed)}`})`;
    if (missingWearer !== undefined) {
      body.push(
        `errors.push(${value(PlaygroundConstraintRefusal.finding(
          o.subject, "worn.subject", missingWearer.subject,
          `No performer named ${missingWearer.subject} with an installed body can wear ${o.subject}.`,
          "Name a placed performer with an installed body as the wearer.",
        ))});`,
        `const ${name}: archetypes.AutoMovieArchetypeArmour.IAssemblyModel | null = null;`,
      );
    } else if (factory?.validates === true) {
      body.push(`const ${name} = readResult(${call});`);
      if (worn === undefined || o.soft !== undefined || o.trajectory !== undefined || o.tow !== undefined || o.joints !== undefined)
        body.push(`if (${name} === null) return unavailable();`);
    } else body.push(`const ${name} = ${call};`);
    if (o.worn !== undefined && "contact" in o.worn && o.worn.contact !== undefined) {
      fitsWornRegion = true;
      const contact = o.worn.contact;
      body.push(
        `const ${name}Site = ${name}.affordance(${JSON.stringify(contact.site)}).frame;`,
        `const ${name}Region = ${wearer(o.worn.subject)}.surfaces.regions[${JSON.stringify(contact.region)}];`,
        `const ${name}Contact = archetypes.AutoMovieArchetypeFrame.facing(`,
        `  AutoMovieEngineVector3.add(${name}Region.point, ${value(o.worn.offset.position)}),`,
        `  AutoMovieEngineVector3.scale(${name}Region.normal, -1),`,
        `  AutoMovieEngineQuaternion.rotateVector(${value(o.worn.offset.rotation)}, archetypes.AutoMovieArchetypeFrame.axis(${name}Site, "x")),`,
        ");",
        `const ${name}Wear = AutoMovieEngineRigidTransform.prepareCompose({ position: ${name}Contact.translation, rotation: ${name}Contact.rotation })(`,
        `  AutoMovieEngineRigidTransform.inverse({ position: ${name}Site.translation, rotation: ${name}Site.rotation }),`,
        ");",
      );
    }
    body.push(
      o.rotation === undefined
        ? `const ${name}At = { at: { x: ${o.x}, y: ${o.y ?? 0}, z: ${o.z} }, yaw: ${o.yaw}${o.fixed === true ? ", fixed: true" : ""} };`
        : `const ${name}At = { position: { x: ${o.x}, y: ${o.y ?? 0}, z: ${o.z} }, rotation: ${literal(o.rotation, imports)}${o.fixed === true ? ", fixed: true" : ""} };`,
    );
    if (o.trajectory !== undefined && !trajectories.has(o))
      body.push(`errors.push(${value(PlaygroundConstraintRefusal.finding(
        o.subject, "trajectory.producer", o.producer,
        `"${o.producer}" does not supply a vehicle trajectory.`,
        "Use a stock model with a trajectory driver.",
      ))});`);
    const aid = playgroundAidWalkAction(o, composition.performers);
    if (!aid.success)
      body.push(`errors.push(...${value(aid.errors)});`);
    else if (aid.value !== undefined && (o.fixed === true || o.worn !== undefined || o.trajectory !== undefined || o.tow !== undefined))
      body.push(`errors.push(${value(PlaygroundConstraintRefusal.finding(
        o.subject, "aidWalk", o.aidWalk,
        "A floor aid must be a movable placed prop with one route.",
        "Remove the other placement or route from the floor aid.",
      ))});`);
    else if (aid.value !== undefined) {
      aidTracks.add(o.subject);
      body.push(
        `const ${name}AidTrack = readResult(${use("AutoMovieMotionHumanLocomotion.prepareAidTrack")}(${use("AutoMovieMotionHumanObject.prepareFrame")}()(${name}At), ${value(aid.value)}));`,
      );
    }
  }
  // Each wearer's fitted pieces are bound together, one a slot, as the
  // playground binds them.
  const costumes: Map<string, IFittedCostumeSource> = new Map();
  for (const object of objects) {
    if (!SceneArchetype.fits(object)) continue;
    const { subject, slot } = object.worn;
    let costume: IFittedCostumeSource | undefined = costumes.get(subject);
    if (costume === undefined) {
      costume = { pieces: new Map(), conflicting: false };
      costumes.set(subject, costume);
    }
    if (costume.pieces.has(slot)) {
      costume.conflicting = true;
      body.push(`errors.push(${value(PlaygroundConstraintRefusal.finding(
        object.subject, "worn.slot", slot,
        `${subject} wears two fitted pieces on ${slot}; a fitting takes one a slot.`,
        "Give this wearer one fitted piece per slot.",
      ))});`);
    } else costume.pieces.set(slot, nameOf(object.subject));
  }
  for (const [subject, { pieces, conflicting }] of costumes) {
    const name = `${nameOf(subject)}Costume`;
    if (conflicting) {
      body.push(`const ${name}: readonly archetypes.AutoMovieArchetypeArmour.IAssemblyPiece[] = [];`);
      continue;
    }
    const inputs: string[] = [...pieces].map(([slot, model]): string => `...(${model} === null ? {} : { ${slot}: ${model} })`);
    const source: string = [...pieces.values()].map((model: string): string => `piece.model === ${model}`).join(" || ");
    const split: ReturnType<typeof PlaygroundConstraintRefusal.finding> = PlaygroundConstraintRefusal.finding(
      subject, "worn.slot", null,
      "This fitted piece is split over several bones.",
      "Place the fitting as separate bone pieces.",
    );
    body.push(
      `const ${name}Pieces = { ${inputs.join(", ")} };`,
      `const ${name}: readonly archetypes.AutoMovieArchetypeArmour.IAssemblyPiece[] = Object.keys(${name}Pieces).length === 0`,
      "  ? []",
      `  : readResult(archetypes.AutoMovieArchetypeArmour.assembleCostumeArmour({ subject: ${JSON.stringify(subject)}, body: ${wearer(subject)}, pieces: ${name}Pieces })) ?? [];`,
      `for (const piece of ${name}) if (!(${source}))`,
      `  errors.push({ ...${value(split)}, value: piece.model.id });`,
    );
  }
  for (const object of objects)
    if (SceneArchetype.fits(object) && object.soft === undefined) {
      const name: string = nameOf(object.subject);
      body.push(`const ${name}Fitting = ${nameOf(object.worn.subject)}Costume.find((piece) => piece.model === ${name});`);
    }
  for (const [object, planner] of trajectories) {
    const name: string = nameOf(object.subject);
    if (object.tow !== undefined) {
      body.push(
        `// Use AutoMovieMotionVehicle.tow on ${nameOf(object.tow.leader)}'s ${object.tow.site} site for the same film interval.`,
        `declare const ${name}Ride: archetypes.AutoMovieArchetypeRide.IRide<string, string>;`,
      );
    } else {
      const { at, ...route } = object.trajectory!;
      const trajectory = {
        ...route,
        start: { x: object.x, z: object.z, heading: object.yaw },
      };
      const clock: string = placedSecond(at ?? 0, `${name}StartTime`, false);
      const routeName: string = `${name}Trajectory`;
      body.push(
        `const ${routeName}: IAutoMovieMotionTrajectory.ITrajectory = { ...${value(trajectory)}, time: ${clock} };`,
      );
      if (planner === "AutoMovieArchetypeRide.along")
        body.push(
          `const ${name}Ride = readResult(archetypes.AutoMovieArchetypeRide.along(${name}, ${routeName}));`,
          `if (${name}Ride === null) return unavailable();`,
        );
      else body.push(
        `// Supply the posed model and instants from ${planner} for this trajectory.`,
        `declare const ${name}Ride: archetypes.AutoMovieArchetypeRide.IRide<string, string>;`,
      );
    }
    if (object.joints === undefined) continue;
    const joints: string[] = Object.entries(object.joints).map(([joint, keys], index): string => {
      const source: string[] = keys.map(({ seconds, value }, key): string =>
        `    { seconds: ${placedSecond(seconds, `${name}Joint${index}Key${key}Time`, true)}, value: ${value} },`,
      );
      return `  ${JSON.stringify(joint)}: [\n${source.join("\n")}\n  ],`;
    });
    body.push(
      `const ${name}Joints: Record<string, readonly { seconds: number | undefined; value: number }[]> = {\n${joints.join("\n")}\n};`,
      `const ${name}KeyTracks = Object.entries(${name}Joints).map(([joint, source]) => {`,
      "  const keys: { seconds: number; value: number }[] = [];",
      "  for (const { seconds, value } of source) {",
      "    if (seconds === undefined) break;",
      "    keys.push({ seconds, value });",
      "  }",
      "  return { joint, keys };",
      "});",
      `const ${name}State = (seconds: number, native = ${name}Ride.at(seconds).archetype.state) => ({`,
      "  ...native,",
      `  ...Object.fromEntries(${name}KeyTracks.filter(({ keys }) => keys.length !== 0).map(({ joint, keys }) => {`,
      "    const later = keys.findIndex((key) => key.seconds > seconds);",
      "    if (later < 1) return [joint, (later === -1 ? keys.at(-1) : keys[0])!.value];",
      "    const a = keys[later - 1]!;",
      "    const b = keys[later]!;",
      "    return [joint, a.value + ((seconds - a.seconds) / (b.seconds - a.seconds)) * (b.value - a.value)];",
      "  })),",
      "});",
    );
  }

  // A native ride publishes its authored gait instants on the film clock.
  const hasCues: boolean =
    trajectories.size !== 0 || composition.cues !== undefined;
  if (hasCues) {
    body.push(
      "",
      `const cues: Record<string, NonNullable<IAutoMovieMotionHumanPerformance.IInput["cues"]>[string]> = ${value(
        Object.fromEntries(Object.entries(composition.cues ?? {}).map(([name, track]) => [
          name, track.map(({ name, seconds }) => ({ name, time: seconds })),
        ])),
      )};`,
    );
    for (const object of trajectories.keys()) {
      const name: string = nameOf(object.subject);
      body.push(
        `const ${name}Instants = ${name}Ride.instants`,
        '  .filter(({ label }) => !label.startsWith("gait:"))',
        "  .map(({ label, time }) => ({ name: label, time }));",
        `if (${name}Instants.length !== 0) cues[${JSON.stringify(`${object.subject}:trajectory`)}] = ${name}Instants;`,
        `const ${name}Gaits = ${name}Ride.instants`,
        '  .filter(({ label }) => label.startsWith("gait:"))',
        "  .map(({ label, time }) => ({ name: label, time }));",
        `if (${name}Gaits.length !== 0) cues[${JSON.stringify(`${object.subject}:gaits`)}] = ${name}Gaits;`,
      );
    }
  }
  if (objects.length !== 0) body.push("");
  const beforeActions: number = body.length;

  for (const performer of composition.performers) {
    if (performer.actions.length === 0) continue;
    body.push(
      `// ${performer.subject}: body ${performer.body}, at (${performer.x}, ${performer.z}) m${performer.y === undefined ? "" : `, ${performer.y} m up`}, facing ${performer.yaw}°, ${performer.proficiency}`,
      `const ${nameOf(performer.subject)} = AutoMovieMotionHumanChain.subject(${JSON.stringify(performer.subject)})`,
      ...calls(performer.actions, "  "),
    );
    body[body.length - 1] += ";";
    body.push("");
  }

  // The people's chains run at once and each mutual action follows them, as
  // the performance joins them: `with` the others, then `next` the mutuals.
  const acting: string[] = composition.performers
    .filter(
      (p: IPlaygroundComposition.IPerformer): boolean => p.actions.length !== 0,
    )
    .map((p: IPlaygroundComposition.IPerformer): string =>
      nameOf(p.subject),
    );
  const mutuals: string[] = composition.mutuals.map((mutual, index) => {
    const parts = names.mutuals[index];
    if (parts == null) {
      const name: string = claim(`mutualParts${index}`);
      requiredParts.push(
        `declare const ${name}: readonly AutoMovieMotionHumanChain.IPart[]; // ${JSON.stringify(mutual.name)}`,
      );
      return `AutoMovieMotionHumanChain.together(${name})`;
    }
    return `AutoMovieMotionHumanChain.together([
${parts.map(({ subject, act }) =>
  `  { chain: AutoMovieMotionHumanChain.subject(${JSON.stringify(subject)}), playing: ${indent(playing(act.name, act.params), "  ")} },`,
).join("\n")}
])`;
  });
  const people: string | undefined =
    acting.length === 0
      ? undefined
      : acting.length === 1
        ? acting[0]!
        : `${acting[0]}.with(${acting.slice(1).join(", ")})`;
  const head: string =
    people ?? mutuals[0] ?? 'AutoMovieMotionHumanChain.subject("a")';
  const rest: string[] = people === undefined ? mutuals.slice(1) : mutuals;
  body.push(
    rest.length === 0
      ? `const scene = ${head};`
      : `const scene = ${head}.next(\n  ${rest.map((m: string): string => indent(m, "  ")).join(",\n  ")},\n);`,
  );

  // Each placed archetype is a prop the actions name; one worn at the start
  // rides the wearer's bone until a hand draws it.
  if (objects.length !== 0) {
    imports.add("AutoMovieMotionHumanObject");
    body.push(
      "",
      costumes.size === 0
        ? "const props: IAutoMovieMotionHumanProp[] = ["
        : "const props: (IAutoMovieMotionHumanProp | null)[] = [",
      ...objects.map((o: IPlaygroundComposition.IObject): string => {
        const name: string = nameOf(o.subject);
        if (o.soft !== undefined)
          return `  readResult(AutoMovieMotionHumanObject.textile(${JSON.stringify(o.subject)}, ${name}, ${name}At, ${indent(literal(o.soft, imports), "  ")})) ?? AutoMovieMotionHumanObject.prop(${JSON.stringify(o.subject)}, ${name}, ${name}At),`;
        const state: string = o.joints === undefined ? "sample.archetype.state" : `${name}State(seconds, sample.archetype.state)`;
        const trackState: string = o.joints === undefined ? `${name}Ride.at(seconds).archetype.state` : `${name}State(seconds)`;
        const homeState =
          o.joints === undefined
            ? `${name}Ride.at(0).archetype.state`
            : `${name}State(0)`;
        const travel: string =
          aidTracks.has(o.subject)
            ? `, ${name}AidTrack ?? undefined`
            : !trajectories.has(o)
              ? ""
              : `, (seconds) => {
    const sample = ${name}Ride.at(seconds);
    recordRideSample(sample, ${JSON.stringify(o.subject)}, seconds);
    const { translation, rotation } = sample.placement;
    return { position: translation, rotation };
  }, (id) => (seconds, state) => {
    const sample = ${name}Ride.at(seconds);
    recordRideSample(sample, ${JSON.stringify(o.subject)}, seconds);
    const posed = sample.archetype.articulate({ ...${state}, ...state });
    recordSampleResult(posed, ${JSON.stringify(o.subject)}, seconds, sample.placement.translation);
    return archetypes.AutoMovieArchetypeFrame.compose(sample.placement, posed.value.affordance(id as Parameters<typeof ${name}.affordance>[0]).frame);
  }, Object.keys(${homeState}).map((articulation) => ({
    articulation, start: 0, travel: (seconds) => Reflect.get(${trackState}, articulation) ?? 0,
  }))`;
        const fitted: boolean = SceneArchetype.fits(o);
        const model: string = fitted ? `${name}Fitting.model` : name;
        const made: string = `AutoMovieMotionHumanObject.prop(${JSON.stringify(o.subject)}, ${model}, ${name}At${travel})`;
        const mount: string = o.mounted === undefined
          ? ""
          : `, mounted: ${indent(literal(o.mounted, imports), "  ")}`;
        if (o.worn === undefined)
          return mount === "" ? `  ${made},` : `  { ...${made}${mount} },`;
        if ("contact" in o.worn && o.worn.contact !== undefined)
          return `  { ...${made}${mount}, worn: { subject: ${JSON.stringify(o.worn.subject)}, bone: ${JSON.stringify(o.worn.bone)}, offset: ${name}Wear } },`;
        if ("hip" in o.worn && o.worn.hip !== undefined) {
          const offset: string = `${use("AutoMovieMotionProp.hang")}(${wearer(o.worn.subject)}, ${value({ ...o.worn.hip, rotation: o.worn.offset.rotation })})`;
          return `  { ...${made}${mount}, worn: { subject: ${JSON.stringify(o.worn.subject)}, bone: ${JSON.stringify(o.worn.bone)}, offset: ${offset} } },`;
        }
        // A fitted piece is worn where its wearer's fitting binds it.
        return fitted
          ? `  ${name}Fitting === undefined ? null : { ...${made}${mount}, worn: ${name}Fitting.worn },`
          : `  { ...${made}${mount}, worn: ${indent(literal(o.worn, imports), "  ")} },`;
      }),
      "];",
    );

    // A blade that starts seated in a carrier is staged with it.
    objects.forEach(
      (o: IPlaygroundComposition.IObject, index: number): void => {
        if (o.sheath === undefined) return;
        const carrier: number = objects.findIndex(
          (c: IPlaygroundComposition.IObject): boolean =>
            c.subject === o.sheath!.carrier,
        );
        if (carrier === -1) {
          body.push(`errors.push(${value(PlaygroundConstraintRefusal.finding(
            o.subject, "sheath.carrier", o.sheath.carrier,
            `The composition does not place the carrier ${o.sheath.carrier}.`,
            "Name the placed carrier or remove its attachment.",
          ))});`);
          return;
        }
        const params: Omit<IPlaygroundComposition.ISheath, "carrier"> = {
          mouth: o.sheath.mouth,
          tip: o.sheath.tip,
          handle: o.sheath.handle,
          clearance: o.sheath.clearance,
        };
        const staged: string = `${nameOf(o.subject)}Sheath`;
        imports.add("AutoMovieMotionProp");
        if (costumes.size !== 0) body.push(`if (props[${carrier}] !== null && props[${index}] !== null) {`);
        body.push(
          `const ${staged} = readResult(AutoMovieMotionProp.sheathe(props[${carrier}]!, props[${index}]!, ${literal(params, imports)}));`,
          `if (${staged} !== null) {`,
          `  props[${carrier}] = ${staged}.carrier;`,
          `  props[${index}] = ${staged}.blade;`,
          "}",
        );
        if (costumes.size !== 0) body.push("}");
      },
    );
  }

  if (seats.size !== 0) {
    imports.add("AutoMovieMotionHumanObject");
    const seatedBindings: string[] = [];
    for (const { name, subject, id } of seats.values()) {
      const object: IPlaygroundComposition.IObject | undefined = objects.find((placed) => placed.subject === subject);
      if (object === undefined) {
        seatedBindings.push(
          `errors.push(${value(PlaygroundConstraintRefusal.finding(
            subject, "seat", id, `No placed object named ${subject} supplies this seat.`,
            "Place the object or name a placed seat provider.",
          ))});`,
          "return unavailable();",
        );
        continue;
      }
      const model: string = nameOf(subject);
      const seatId: string = id === undefined ? "undefined" : JSON.stringify(id);
      const match: string = id === undefined ? "" : ` && site.id === ${seatId}`;
      const carrier: string = trajectories.has(object)
        ? JSON.stringify(subject)
        : `${model}.affordances.some((site) => site.kind === "seat"${match} && (site.footrests !== undefined || site.handholds !== undefined)) ? ${JSON.stringify(subject)} : undefined`;
      if (SceneArchetype.fits(object)) seatedBindings.push(`if (${model} === null) return unavailable();`);
      seatedBindings.push(
        `const ${name}Reader = readResult(AutoMovieMotionHumanObject.prepareSeat(${model}, ${seatId}, ${carrier}));`,
        `if (${name}Reader === null) return unavailable();`,
        `const ${name} = ${name}Reader(${model}At);`,
      );
    }
    body.splice(beforeActions, 0, ...seatedBindings, "");
  }

  // The performance reads the same composition and props as the player.
  imports.add("AutoMovieMotionHumanPerformance");
  body.push(
    "",
    "const input: IAutoMovieMotionHumanPerformance.IInput = {",
    `  seed: ${JSON.stringify(composition.seed)},`,
    "  performers: [",
    ...composition.performers.map(
      (p: IPlaygroundComposition.IPerformer): string =>
        `    { subject: ${JSON.stringify(p.subject)}, body: bodies[${JSON.stringify(p.body)}]!, at: { x: ${p.x}, y: ${p.y ?? 0}, z: ${p.z} }, yaw: ${p.yaw}, proficiency: { type: "level", level: ${JSON.stringify(p.proficiency)} } },`,
    ),
    "  ],",
    "  composition: scene.node,",
    ...(composition.forces === undefined
      ? []
      : [`  forces: ${value(composition.forces)},`]),
    ...(objects.length === 0 ? [] : [costumes.size === 0
      ? "  props,"
      : "  props: props.filter((prop): prop is IAutoMovieMotionHumanProp => prop !== null),"]),
    ...(hasCues ? ["  cues,"] : []),
    "};",
    "const value = readResult(AutoMovieMotionHumanPerformance.prepare(input));",
    "return errors.length === 0",
    "  ? { success: true as const, value, warnings }",
    "  : { success: false as const, value, errors, warnings };",
  );

  const header: string[] = [
    `import type { IAutoMovieError, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPerformance, IAutoMovieResult${objects.length === 0 ? "" : ", IAutoMovieMotionHumanProp"}${templates.size === 0 ? "" : ", IAutoMovieMotionHumanTemplate"}${trajectories.size === 0 ? "" : ", IAutoMovieMotionTrajectory, IAutoMovieVector3"} } from "@automovie/interface";`,
    `import { ${[...imports].sort(AutoMovieEngineText.compareCodeUnits).join(", ")} } from "@automovie/motions";`,
    ...(fitsWornRegion ? ['import { AutoMovieEngineQuaternion, AutoMovieEngineRigidTransform, AutoMovieEngineVector3 } from "@automovie/engine";'] : []),
    ...(objects.length === 0
      ? []
      : ['import * as archetypes from "@automovie/archetypes";']),
    "",
    ...Array.from(templates, ([name, template]) =>
      `declare const ${template}: IAutoMovieMotionHumanTemplate; // ${JSON.stringify(name)}`,
    ),
    ...requiredParts,
    ...(templates.size === 0 && requiredParts.length === 0 ? [] : [""]),
  ];
  const declarations = body.filter((line) => line.startsWith("declare const "));
  const usesUnavailable: boolean = body.some((line) => line.includes("return unavailable()"));
  return [
    ...header,
    ...declarations,
    ...(trajectories.size === 0 ? [] : rideFindingsSource()),
    "const prepared = (() => {",
    ...body.filter((line) => !line.startsWith("declare const ") && (usesUnavailable || !line.startsWith("const unavailable ="))).map((line) => indent(line, "  ")).map((line) => line === "" ? "" : `  ${line}`),
    "})();",
    "const performance = prepared.value;",
  ].join("\n");
}

/** Keep the first located finding observed while sampling each displayed ride. */
function rideFindingsSource(): string[] {
  return [
    "const rideFindings = new Map<string, IAutoMovieError>();",
    "function recordSampleResult<T, F>(",
    "  result: IAutoMovieResult<T, IAutoMovieError, F>, subject: string, filmTime: number, point: IAutoMovieVector3,",
    "): void {",
    "  const findings = [...(result.success ? [] : result.errors), ...(result.warnings ?? [])];",
    "  for (const finding of findings) {",
    "    const key = JSON.stringify([subject, finding.domain, finding.kind, finding.severity, finding.path, finding.reason]);",
    "    if (!rideFindings.has(key)) rideFindings.set(key, {",
    "      ...finding, location: { subject, filmTime, point, ...finding.location },",
    "    });",
    "  }",
    "}",
    "function recordRideSample(sample: archetypes.AutoMovieArchetypeRide.ISample<string, string>, subject: string, filmTime: number): void {",
    "  if (sample.articulation !== undefined)",
    "    recordSampleResult(sample.articulation, subject, filmTime, sample.placement.translation);",
    "}",
    "",
  ];
}

interface ISeatSource {
  name: string;
  subject: string;
  id: string | undefined;
}

interface IFittedCostumeSource {
  pieces: Map<IPlaygroundComposition.IWornFitted["slot"], string>;
  conflicting: boolean;
}

type SeatSource = (subject: string, id: string | undefined) => string;

interface ILiteralBindings {
  name(subject: string): string;
  seat: SeatSource;
}

export namespace formatSceneChain {
  /** Format independent portions of the named performer chains for display. */
  export function excerpt(
    chains: readonly ICastActions[],
    rows: ISceneChainNames["rows"],
    module: string,
    previous?: string,
    notes: readonly string[] = [],
  ): string[] {
    const imports: Set<string> = new Set();
    const { calls, templates } = actionSource(
      rows,
      imports,
      (value): string => literal(value, imports).replace(/\n\s*/gu, " "),
    );
    if (previous === undefined) imports.add("AutoMovieMotionHumanChain");
    const body: string[] = chains.flatMap(({ subject, actions }): string[] => {
      const name: string = identifier(subject);
      const start: string = previous === undefined
        ? `AutoMovieMotionHumanChain.subject(${JSON.stringify(subject)})`
        : `${previous}.${name}`;
      const lines: string[] = [`  ${name}: ${start}`, ...calls(actions, "    ")];
      lines[lines.length - 1] += ",";
      return lines;
    });
    if (templates.size !== 0)
      throw new Error(`The scene excerpt names unpublished templates: ${[...templates.keys()].join(", ")}`);
    return [
      ...(imports.size === 0 ? [] : [`import { ${[...imports].sort(AutoMovieEngineText.compareCodeUnits).join(", ")} } from "@automovie/motions";`]),
      ...(previous === undefined ? [] : [`import { ${previous} } from "./${previous}";`]),
      "",
      ...notes,
      `export const ${module} = {`,
      ...body,
      "};",
    ];
  }

  interface ICastActions {
    subject: string;
    actions: readonly IPlaygroundComposition.IAction[];
  }
}

/** Bind the public action names and collect the imports used by their source. */
function actionSource(
  rows: ISceneChainNames["rows"],
  imports: Set<string>,
  value: (input: unknown) => string,
  claim: (name: string) => string = (name) => name,
) {
  const templates: Map<string, string> = new Map();

  // The namespace a qualified name such as `HumanSocial.toast` is imported by.
  function use(expression: string): string {
    imports.add(expression.split(".")[0]!);
    return expression;
  }

  function playing(
    name: string,
    params: object,
    anchor?: string,
    catching?: IPlaygroundComposition.IAction["catching"],
  ): string {
    const row = Object.hasOwn(rows, name) ? rows[name] : undefined;
    const bound: string = value({ ...params, ...row?.fixed });
    const label: string = JSON.stringify(name);
    const id: string = anchor === undefined ? "" : `, anchor: ${JSON.stringify(anchor)}`;
    const catchProp: string = catching === undefined ? "" : `, catching: ${value(catching)}`;
    if (row?.public && row.playing !== undefined)
      return `{ ...${use(row.playing)}(${bound}), name: ${label}${id}${catchProp} }`;
    let template: string;
    if (row?.public) template = use(row.expression);
    else {
      if (!templates.has(name)) templates.set(name, claim(`template${templates.size}`));
      template = templates.get(name)!;
    }
    return `{ name: ${label}, template: ${template}, params: ${bound}${id}${catchProp} }`;
  }

  function calls(actions: readonly IPlaygroundComposition.IAction[], by: string): string[] {
    return actions.flatMap((action): string[] => {
      const out: string[] = [
        `${by}.play(${indent(playing(action.name, action.params, action.anchor, action.catching), by)})`,
      ];
      if (action.until !== undefined)
        out.push(`${by}.until(${indent(value(AutoMovieEngineScheduleCut.normalize(action.until)), by)})`);
      if (action.over !== undefined && action.over.length !== 0)
        out.push(`${by}.over((overlay) =>`, `${by}  overlay`, ...calls(action.over, `${by}    `), `${by})`);
      if (action.sync !== undefined)
        out.push(`${by}.sync(${indent(value(action.sync), by)})`);
      return out;
    });
  }
  return { calls, playing, templates, use };
}

function indent(text: string, by: string): string {
  return text.split("\n").join(`\n${by}`);
}

/** The words a variable cannot be named. */
const RESERVED: ReadonlySet<string> = new Set<string>(
  "break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await arguments eval".split(
    " ",
  ),
);

/**
 * A subject id as a variable name: a reserved word, or one that starts with a
 * digit, is changed so it is not one.
 */
function identifier(subject: string): string {
  const name: string = subject.replace(/[^A-Za-z0-9_$]/g, "_");
  return /^[0-9]/.test(name)
    ? `_${name}`
    : RESERVED.has(name)
      ? `${name}_`
      : name;
}

/**
 * A value as a TypeScript literal: short objects on one line, longer ones one
 * member a line; it records the namespaces it names.
 */
function literal(value: unknown, imports: Set<string>, bindings?: ILiteralBindings): string {
  if (Array.isArray(value)) {
    const items: string[] = value.map((v: unknown): string =>
      literal(v, imports, bindings),
    );
    const flat: string = `[${items.join(", ")}]`;
    return flat.length <= 60 ? flat : `[\n  ${items.join(",\n  ")},\n]`;
  }
  if (typeof value === "object" && value !== null) {
    const seated: unknown = (value as Record<string, unknown>)["$seat"];
    const aperture: unknown = (value as Record<string, unknown>)["$aperture"];
    const id: unknown = (value as Record<string, unknown>)["id"];
    if (typeof aperture === "string") {
      imports.add("AutoMovieMotionHumanObject");
      const name: string = bindings?.name(aperture) ?? identifier(aperture);
      return `AutoMovieMotionHumanObject.prepareApertures(${name})(${name}At)${typeof id === "string" ? `.find((o) => o.id === ${JSON.stringify(id)})!` : "[0]!"}`;
    }
    if (typeof seated === "string" && bindings !== undefined)
      return bindings.seat(seated, typeof id === "string" ? id : undefined);
    const entries: string[] = Object.entries(value).map(
      ([key, inner]): string =>
        `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${literal(inner, imports, bindings).replaceAll("\n", "\n  ")}`,
    );
    if (entries.length === 0) return "{}";
    const flat: string = `{ ${entries.join(", ")} }`;
    return flat.length <= 60 && !flat.includes("\n")
      ? flat
      : `{\n  ${entries.join(",\n  ")},\n}`;
  }
  return JSON.stringify(value);
}

/**
 * Emit the stated parameters and any variant under the producer's declared key,
 * such as `kind`, `frame` or `format`.
 */
function options(object: IPlaygroundComposition.IObject, key: string): string {
  const entries = Object.entries({
    ...(object.params ?? {}),
    ...(object.kind === undefined ? {} : { [key]: object.kind }),
  });
  return entries.length === 0
    ? "{}"
    : `{ ${entries.map(([key, value]): string => `${key}: ${JSON.stringify(value)}`).join(", ")} }`;
}
