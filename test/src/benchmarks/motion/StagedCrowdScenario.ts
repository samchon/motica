import assert from "node:assert/strict";

import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineComposition,
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEnginePopulationFormation,
  AutoMovieEnginePopulationRuntime,
  AutoMovieEngineQuaternion,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import {
  SCENES_COMBAT,
  SceneTake,
  type IPlaygroundComposition,
} from "@automovie/gallery";
import { PlaygroundBodies, PlaygroundChain } from "@automovie/gallery/compute";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieComposition,
  IAutoMovieFormationDesign,
  IAutoMovieFormationMotion,
  IAutoMovieFormationMotionState,
  IAutoMovieGait,
  IAutoMovieModel,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
} from "@automovie/motions";
import { AutoMovieRenderFormation } from "@automovie/render";

type Representation = "individual" | "instanced";
type Density = "sparse" | "dense";
type GroupMaterial = "markers" | "canonical";
type Endpoint = IAutoMovieMotionHumanPerformance.IGroupContactEndpoint;
type Region = NonNullable<IAutoMovieMotionHumanBody["surfaces"]["regions"][AutoMovieHumanoidRegion]>;

const ORIGIN = { x: 0, y: 0, z: 0 };
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const BODY_IDS = ["f2", "m1", "m2"] as const;

/** Staged crowd benchmark scenario builders and contact refusal verifier. */
export namespace StagedCrowdScenario {
  /** Specification for a staged crowd benchmark run. */
  export interface IStagedCrowdSpecification {
    /** Total actor count across featured performers, contact groups, and formations. */
    count: number;
    /** Deterministic seed for formation layouts and variation. */
    seed: number;
    /** Scenario duration in seconds. */
    duration: number;
    /** Featured choreography composition placed in the foreground. */
    motion: IPlaygroundComposition;
    /** Contact collider geometry mode for group-contact performers. */
    groupMaterial: GroupMaterial;
    /** Contact-coupled performer groups participating alongside the foreground choreography. */
    groupPeople: readonly (readonly IPlaygroundComposition.IPerformer[])[];
    /** Background crowd formations instantiated for the run. */
    formations: readonly IFormation[];
  }

  /** Build a staged crowd specification for the requested count, seed, density, and collider mode. */
  export function specifyStagedCrowd(
    count: number,
    seed: number,
    density: Density,
    groupMaterial: GroupMaterial,
  ): IStagedCrowdSpecification {
    if (!Number.isSafeInteger(count) || count < 12)
      throw new Error("A staged crowd needs at least twelve actors");
    const duration = 10;
    const record = SCENES_COMBAT.find(({ id }) => id === "dojo");
    if (
      record?.composition === undefined ||
      record.composition === null ||
      record.takes.length === 0
    )
      throw new Error("The gallery Dojo choreography is unavailable");
    const source = SceneTake.apply(record.composition, record.takes[0]!);
    const motion: IPlaygroundComposition = {
      ...source,
      performers: source.performers.slice(0, 2).map((person) => ({
        ...person,
        x: person.x - 11,
        actions: person.actions.slice(0, 3),
      })),
    };
    const groupCount = density === "dense"
      ? 1
      : Math.max(1, Math.floor(count / 40));
    const groupSize = density === "dense" ? Math.min(24, count - 6) : 3;
    const groupPeople = Array.from({ length: groupCount }, (_, group) =>
      contactPeople(groupSize, group),
    );
    const background = count - motion.performers.length - groupCount * groupSize;
    const formations = BODY_IDS.map((body, index) =>
      formation(
        body,
        index,
        Math.floor((background + BODY_IDS.length - 1 - index) / BODY_IDS.length),
        seed,
      ),
    );
    return {
      count,
      seed,
      duration,
      motion,
      groupMaterial,
      groupPeople,
      formations,
    };
  }

  /** Warm canonical bodies and build the contact fixture body for a staged crowd specification. */
  export function prepareStagedCrowdBodies(input: IStagedCrowdSpecification): IContactBody {
    const actors = [
      ...input.motion.performers,
      ...input.groupPeople.flat(),
      ...input.formations,
    ];
    for (const body of new Set(actors.map((actor) => actor.body))) PlaygroundBodies.get(body);
    const body = PlaygroundBodies.get("m1").body;
    return input.groupMaterial === "markers"
      ? markerBody(body)
      : canonicalContactBody(body, input.duration);
  }

  /** Construct the staged crowd performance and performer rosters for the chosen representation. */
  export function buildStagedCrowdPerformance(
    input: IStagedCrowdSpecification,
    representation: Representation,
    contact: IContactBody,
  ) {
    const exact = representation === "individual"
      ? input.formations.flatMap(({ people }) => people)
      : [];
    const groupPeople = input.groupPeople.flat();
    const people = [...input.motion.performers, ...groupPeople, ...exact];
    const contactSubjects = new Set(groupPeople.map(({ subject }) => subject));
    const performers = people.map((person) =>
      performer(
        person,
        contactSubjects.has(person.subject)
          ? contact.body
          : PlaygroundBodies.get(person.body).body,
      ),
    );
    const cast = requireChain(input.motion);
    const measured = exact.length === 0
      ? []
      : [
          requireChain({
            ...input.motion,
            performers: exact,
            mutuals: [],
          }),
        ];
    const articulated = input.groupPeople.map((members) => members[1]!.subject);
    const movingHeads = new Set(articulated);
    const probes = groupPeople.map((person) =>
      contactSpan(
        person,
        input.duration,
        undefined,
        movingHeads.has(person.subject),
      ),
    );
    const groups = input.groupPeople.map((members) =>
      groupContacts(members, contact),
    );
    const performance = new AutoMovieMotionHumanPerformance({
      seed: input.motion.seed,
      performers,
      composition: AutoMovieEngineComposition.parallel(
        cast,
        ...probes,
        ...measured,
      ),
      groupContacts: groups,
    });
    return { performance, people, groupPeople, groups, articulated };
  }

  function requireChain(composition: IPlaygroundComposition): IAutoMovieComposition {
    const result = PlaygroundChain.build(composition);
    assert(result.success, !result.success ? result.errors.map(({ reason }) => reason).join("\n") : undefined);
    return result.value;
  }

  /** The last member crosses an unlinked actor between two accepted windows. */
  export function verifyStagedCrowdRefusal(contact: IContactBody, duration: number) {
    const people = contactPeople(3, 0);
    const group = groupContacts(people, contact);
    const displacement = AutoMovieEngineVector3.scale(contact.outerShift, -1);
    const attempted = AutoMovieMotionHumanPerformance.prepare({
      seed: "staged-crowd-contact-refusal",
      performers: people.map((person) => performer(person, contact.body)),
      composition: AutoMovieEngineComposition.parallel(...people.map((person, index) =>
        contactSpan(person, duration, index === 2 ? displacement : undefined),
      )),
      groupContacts: [{ ...group, contacts: group.contacts.map((edge, index) =>
        index === 0 ? { ...edge, end: 3 } : { ...edge, start: 6 },
      ) }],
    });
    if (!attempted.success) {
      const collision = attempted.errors.find((error) =>
        error.axis === "groupContacts[0]" && error.reason.includes("interpenetrate"));
      const value = collision?.value;
      if (
        typeof value === "object" && value !== null &&
        "time" in value && typeof value.time === "number" &&
        "distance" in value && typeof value.distance === "number" &&
        value.time > 3 && value.time < 6 && value.distance < -AutoMovieEngineFilmTolerance.SELF
      ) {
        attempted.value.pose(people[0]!.subject)(value.time);
        return { time: value.time, distance: value.distance };
      }
      throw new Error(attempted.errors.map((error) => error.reason).join("\n"));
    }
    throw new Error("The intrusive native contact sequence was admitted");
  }

  /** Materialize and build instanced render formations for a staged crowd specification. */
  export function buildStagedFormations(input: IStagedCrowdSpecification) {
    return input.formations.map(({ body, design, motions }) => {
      const models = new Map([
        [body, backgroundModel(body, body, true)],
        [`${body}-far`, backgroundModel(`${body}-far`, body, false)],
      ]);
      const compiled = AutoMovieEnginePopulationRuntime.materializeCompiledFormation(
        { formation: design, models },
      );
      return AutoMovieRenderFormation.buildInstancedFormation({
        formation: compiled,
        models: new Map(
          compiled.lod.map(({ model, runtimeModel }) => [
            runtimeModel,
            models.get(model)!,
          ]),
        ),
        motions,
      });
    });
  }
}

interface IContactBody {
  body: IAutoMovieMotionHumanBody;
  left: Pick<Endpoint, "part" | "region">;
  right: Pick<Endpoint, "part" | "region">;
  outerShift: IAutoMovieVector3;
}

interface IFormation {
  body: string;
  design: IAutoMovieFormationDesign;
  motions: IAutoMovieFormationMotion[];
  people: IPlaygroundComposition.IPerformer[];
}

function contactPeople(
  count: number,
  group: number,
): IPlaygroundComposition.IPerformer[] {
  return Array.from({ length: count }, (_, index) => ({
    subject: `contact-${group}-${index}`,
    body: "m1",
    x: -6,
    z: 5 + 4 * group,
    yaw: index % 2 === 0 ? 0 : 180,
    proficiency: "trained",
    actions: [],
  }));
}

function groupContacts(
  people: readonly IPlaygroundComposition.IPerformer[],
  body: IContactBody,
): IAutoMovieMotionHumanPerformance.IGroupContacts {
  const members = people.map(({ subject }) => subject);
  return {
    members,
    anchor: members[0]!,
    contacts: members.slice(1).map((subject, index) => {
      // Adjacent members face opposite directions, so their same-side
      // support anchors have the same height despite asymmetric rig geometry.
      const site = index % 2 === 0 ? body.left : body.right;
      return {
        a: { subject: members[index]!, ...site },
        b: { subject, ...site },
        start: 2,
        end: 7,
      };
    }),
  };
}

function formation(body: string, index: number, count: number, seed: number): IFormation {
  const id = `formation-${body}`;
  const files = Math.min(10, count);
  const ranks = Math.ceil(count / files);
  const design: IAutoMovieFormationDesign = {
    id,
    model: body,
    count,
    layout: {
      kind: "line",
      files,
      ranks,
      spacing: { lateral: 1.25, depth: 1.6 },
    },
    anchor: { x: 9 + 24 * (index % 2), y: 0, z: 24 * Math.floor(index / 2) },
    facingDeg: 0,
    seed: seed + index,
    capabilities: ["advance", "hold"],
    heroOverrides: [],
    lod: [
      { tier: "near", maxDistance: 34, model: body },
      { tier: "far", maxDistance: null, model: `${body}-far` },
    ],
  };
  const from: IAutoMovieFormationMotionState = {
    translation: ORIGIN,
    facingOffsetDeg: 0,
    spacingScale: { lateral: 1, depth: 1 },
  };
  const middle: IAutoMovieFormationMotionState = {
    ...from,
    translation: { x: 0, y: 0, z: 2 },
  };
  const to: IAutoMovieFormationMotionState = {
    ...middle,
    translation: { x: 0, y: 0, z: 4 },
    facingOffsetDeg: 12,
    spacingScale: { lateral: 1.15, depth: 1 },
  };
  const layout: IAutoMovieFormationDesign["layout"] = {
    kind: "line",
    files,
    ranks,
    spacing: { lateral: 1.5, depth: 1.85 },
  };
  const motions: IAutoMovieFormationMotion[] = [
    {
      id: `${id}-advance`,
      formation: id,
      action: "advance",
      gait: "walk",
      start: 0,
      end: 4,
      from,
      to: middle,
      easing: "easeInOut",
    },
    {
      id: `${id}-reform`,
      formation: id,
      action: "advance",
      gait: "walk",
      layout,
      start: 4,
      end: 8,
      from: middle,
      to,
      easing: "easeInOut",
    },
    {
      id: `${id}-hold`,
      formation: id,
      action: "hold",
      gait: "stand",
      start: 8,
      end: 10,
      from: to,
      to,
      easing: "linear",
    },
  ];
  const state = AutoMovieEnginePopulationFormation.prepareSampleFormationMotion(
    motions,
    id,
  );
  const slots = state.prepareSlots(design);
  const transform = AutoMovieEnginePopulationFormation.prepareTransformFormationPoints(
    design.anchor,
    design.facingDeg,
  );
  const first = state.sample(4);
  const second = state.sample(8);
  const advancing = transform(first.motion);
  const reforming = transform(second.motion);
  const people: IPlaygroundComposition.IPerformer[] = Array.from(
    { length: count },
    (_, member) => {
      const at = slots.rest(member);
      const place = slots.prepareMember(member, at);
      return {
        subject: `${id}-${member}`,
        body,
        x: at.x,
        y: at.y,
        z: at.z,
        yaw: 0,
        proficiency: member % 3 === 0 ? "novice" : "trained",
        actions: [
          { name: "walk", params: { to: advancing(place(first.arrangement)) } },
          { name: "walk", params: { to: reforming(place(second.arrangement)) } },
        ],
      };
    },
  );
  return { body, design, motions, people };
}

function performer(
  person: IPlaygroundComposition.IPerformer,
  body: IAutoMovieMotionHumanBody,
): IAutoMovieMotionHumanPerformer {
  return {
    subject: person.subject,
    body,
    at: { x: person.x, y: person.y ?? 0, z: person.z },
    yaw: person.yaw,
    proficiency: { type: "level", level: person.proficiency },
  };
}

function markerBody(body: IAutoMovieMotionHumanBody): IContactBody {
  const radius = 0.1;
  const site = (direction: -1 | 1) => ({
    bone: "hips" as const,
    point: { x: direction * radius, y: 0, z: 0 },
    normal: { x: direction, y: 0, z: 0 },
  });
  return {
    body: {
      ...body,
      colliders: {
        bones: ["hips"],
        segments: [
          {
            bone: "hips",
            offset: ORIGIN,
            rotation: IDENTITY,
            shapes: [
              {
                kind: "sphere",
                id: "contact-marker",
                material: "skin",
                radius,
                transform: { position: ORIGIN, rotation: IDENTITY },
              },
            ],
          },
        ],
      },
      surfaces: {
        ...body.surfaces,
        regions: {
          ...body.surfaces.regions,
          hipLeft: site(1),
          hipRight: site(-1),
        },
      },
    },
    left: { part: "seat", region: "hipLeft" },
    right: { part: "seat", region: "hipRight" },
    outerShift: { ...ORIGIN, x: 4 * radius },
  };
}

/** Use a lateral support plane of the entire displayed body for each site. */
function canonicalContactBody(source: IAutoMovieMotionHumanBody, duration: number): IContactBody {
  const neutral = { ...contactPeople(1, 0)[0]!, x: 0, z: 0 };
  const staged = new AutoMovieMotionHumanPerformance({
    seed: "staged-crowd-contact-reference",
    performers: [performer(neutral, source)],
    composition: contactSpan(neutral, duration),
  });
  const bones = staged.bones(neutral.subject)(0);
  const segments = AutoMovieMotionHumanPosture.prepareColliderPlacement(source)(
    bones,
  );
  function site(sign: 1 | -1): { name: AutoMovieHumanoidRegion; region: Region; world: IAutoMovieVector3 } {
    const axis: IAutoMovieVector3 = { ...ORIGIN, x: sign };
    let best: { reach: number; bone: AutoMovieHumanoidBone; point: IAutoMovieVector3 } | undefined;
    for (const { bone, pose, shapes } of segments)
      for (const shape of shapes) {
        const support = AutoMovieEnginePhysics.preparePhysicalShapeSupport(shape)(
          pose,
          axis,
        );
        const reach = sign * support.x;
        if (best === undefined || reach > best.reach) {
          const direction = AutoMovieEngineQuaternion.rotateVector(
            AutoMovieEngineQuaternion.inverse(pose.rotation),
            axis,
          );
          const { point } = AutoMovieEnginePhysics.preparePhysicalShapeSurfaceAnchor(shape)(
            pose,
            direction,
          );
          best = { reach, bone, point };
        }
      }
    if (best === undefined) throw new Error("The benchmark rig has no lateral support");
    const bone = bones[AutoMovieEngineBoneIndex[best.bone]]!;
    const inverse = AutoMovieEngineQuaternion.inverse(bone.worldRotation);
    const point = AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(best.point, bone.worldPosition),
    );
    const names = Object.keys(
      source.surfaces.regions,
    ) as AutoMovieHumanoidRegion[];
    let name: AutoMovieHumanoidRegion | undefined;
    let distance = Infinity;
    for (const candidate of names) {
      const region = source.surfaces.regions[candidate]!;
      if (region.bone !== best.bone) continue;
      const gap = AutoMovieEngineVector3.distance(point, region.point);
      if (gap < distance) {
        name = candidate;
        distance = gap;
      }
    }
    if (name === undefined) throw new Error(`No anatomical region belongs to ${best.bone}`);
    return {
      name,
      world: best.point,
      region: {
        bone: best.bone,
        point,
        normal: AutoMovieEngineQuaternion.rotateVector(inverse, axis),
      },
    };
  }
  const left = site(1);
  const right = site(-1);
  if (left.name === right.name) throw new Error("The support planes need distinct anatomical regions");
  const body: IAutoMovieMotionHumanBody = {
    ...source,
    surfaces: {
      ...source.surfaces,
      regions: {
        ...source.surfaces.regions,
        [left.name]: left.region,
        [right.name]: right.region,
      },
    },
  };
  return {
    body,
    left: { region: left.name, part: partOf(left.region.bone) },
    right: { region: right.name, part: partOf(right.region.bone) },
    outerShift: {
      x: 2 * (left.world.x - right.world.x),
      y: 0,
      z: 2 * (left.world.z - right.world.z),
    },
  };
}

function partOf(bone: AutoMovieHumanoidBone): Endpoint["part"] {
  if (
    bone === "leftUpperArm" ||
    bone === "rightUpperArm" ||
    bone === "leftLowerArm" ||
    bone === "rightLowerArm" ||
    bone === "leftUpperLeg" ||
    bone === "rightUpperLeg" ||
    bone === "leftLowerLeg" ||
    bone === "rightLowerLeg" ||
    bone === "leftFoot" ||
    bone === "rightFoot" ||
    bone === "head"
  )
    return bone;
  if (bone === "hips") return "seat";
  if (bone.startsWith("left")) return "leftHand";
  if (bone.startsWith("right")) return "rightHand";
  return "chest";
}

function contactSpan(
  person: IPlaygroundComposition.IPerformer,
  duration: number,
  invade?: IAutoMovieVector3,
  nod: boolean = false,
): IAutoMovieComposition {
  return AutoMovieMotionHumanChain.subject(person.subject).play({
    name: "contact-probe",
    template: probeMotion,
    params: { duration, travel: person.yaw === 0 ? 0.5 : -0.5, invade, nod },
  }).node;
}

interface IProbeMotion {
  duration: number;
  travel: number;
  invade?: IAutoMovieVector3;
  nod: boolean;
}

function probeMotion(
  context: IAutoMovieMotionHumanActionContext<IProbeMotion>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { duration, travel: distance, invade, nod }: IProbeMotion = context.params;
  const position = (time: number): number => {
    const t = time / duration;
    return distance * t * t * (3 - 2 * t);
  };
  const velocity = (time: number): IAutoMovieVector3 => {
    const t = time / duration;
    return { ...ORIGIN, z: 6 * distance / duration * t * (1 - t) };
  };
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"opening" | "crossing" | "intrusion" | "return">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "opening", length: 3, fixed: true, event: false },
        { name: "crossing", length: 1.5, fixed: true, event: false },
        { name: "intrusion", length: 1.5, fixed: true, event: false },
        { name: "return", length: duration - 6, fixed: true, event: false },
      ],
    });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const base: ReturnType<typeof AutoMovieMotionHumanBase.entered> = AutoMovieMotionHumanBase.entered(context, { phases });
  const travel: ReturnType<typeof AutoMovieMotionHumanPose.root> = AutoMovieMotionHumanPose.root(context, {
    phases,
    keys: [
      { time: "start", root: { position: ORIGIN, rotation: IDENTITY } },
      ...(invade === undefined ? [] : [
        {
          time: "crossing" as const,
          root: { position: { ...ORIGIN, z: position(3) }, rotation: IDENTITY },
          velocity: velocity(3), after: ORIGIN,
        },
        {
          time: "intrusion" as const,
          root: { position: { ...invade, z: invade.z + position(4.5) }, rotation: IDENTITY },
          velocity: ORIGIN,
        },
        {
          time: "return" as const,
          root: { position: { ...ORIGIN, z: position(6) }, rotation: IDENTITY },
          velocity: ORIGIN, after: velocity(6),
        },
      ]),
      { time: "end", root: { position: { ...ORIGIN, z: distance }, rotation: IDENTITY } },
    ],
  });
  const entered = context.entry.posture;
  const [flexion, abduction, twist] = entered.joints.head ?? [0, 0, 0];
  const posture = (delta: number) => ({
    ...entered,
    limbs: {},
    joints: { head: [flexion + delta, abduction, twist] as const },
  });
  const head: ReturnType<typeof AutoMovieMotionHumanPose.keys> | undefined = nod
    ? AutoMovieMotionHumanPose.keys(context, {
        phases,
        channels: ["head"],
        keys: [
          { time: "start", posture: posture(0) },
          { time: "intrusion", posture: posture(0.8), stop: true },
          { time: "end", posture: posture(0) },
        ],
      })
    : undefined;
  const plan: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: { ...base, tracks: base.tracks.filter((track) =>
        track.type !== "root" && !(nod && track.type === "joint" && track.bone === "head"),
      ), contacts: [] },
      parts: head === undefined ? [travel] : [travel, head],
    });
  return clock.warnings === undefined
    ? plan
    : { ...plan, warnings: [...clock.warnings, ...(plan.warnings ?? [])] };
}

const PARTS: readonly { bone: AutoMovieHumanoidBone; dimensions: readonly [number, number, number]; offset: number }[] = [
  { bone: "hips", dimensions: [0.36, 0.46, 0.24], offset: 0.23 },
  { bone: "head", dimensions: [0.17, 0.22, 0.17], offset: 0.08 },
  { bone: "leftUpperLeg", dimensions: [0.16, 0.45, 0.16], offset: -0.22 },
  { bone: "rightUpperLeg", dimensions: [0.16, 0.45, 0.16], offset: -0.22 },
  { bone: "leftLowerLeg", dimensions: [0.11, 0.42, 0.11], offset: -0.21 },
  { bone: "rightLowerLeg", dimensions: [0.11, 0.42, 0.11], offset: -0.21 },
  { bone: "leftUpperArm", dimensions: [0.11, 0.35, 0.11], offset: -0.15 },
  { bone: "rightUpperArm", dimensions: [0.11, 0.35, 0.11], offset: -0.15 },
];

function backgroundModel(id: string, body: string, near: boolean): IAutoMovieModel {
  const skeleton = PlaygroundBodies.get(body).body.skeleton;
  const walk: IAutoMovieGait = {
    name: "walk",
    period: body.endsWith("1") ? 0.95 : 1.12,
    limbs: [
      { bone: "leftUpperLeg", phase: 0, duty: 0.6, amplitude: 21 },
      { bone: "rightUpperLeg", phase: 0.5, duty: 0.6, amplitude: 21 },
      { bone: "leftUpperArm", phase: 0.5, duty: 0.6, amplitude: 16 },
      { bone: "rightUpperArm", phase: 0, duty: 0.6, amplitude: 16 },
    ],
  };
  return {
    id,
    name: body,
    origin: "generated",
    skeleton,
    body: null,
    asset: null,
    parts: PARTS.filter(({ bone }) => near || !bone.includes("LowerLeg")).map(
      ({ bone, dimensions: [width, height, depth], offset }) => ({
        id: bone,
        name: bone,
        geometry: {
          type: "primitive",
          shape: { type: "box", width, height, depth },
        },
        material: "cloth",
        attachedBone: bone,
        transform: AutoMovieEngineTransform.of(
          { x: 0, y: offset, z: 0 },
          IDENTITY,
        ),
      }),
    ),
    materials: [
      {
        id: "cloth",
        name: "Formation cloth",
        baseColor: {
          r: body.startsWith("f") ? 0.36 : 0.18,
          g: body.endsWith("1") ? 0.45 : 0.28,
          b: 0.53,
          a: 1,
          hex: null,
        },
        metallic: 0,
        roughness: 0.85,
        emissive: null,
        opacity: 1,
        baseColorTexture: null,
      },
    ],
    profiles: [
      {
        id: "cadence",
        name: "Formation cadence",
        drivers: [],
        limits: [],
        gaits: [walk, { name: "stand", period: 1, limbs: [] }],
      },
    ],
  };
}
