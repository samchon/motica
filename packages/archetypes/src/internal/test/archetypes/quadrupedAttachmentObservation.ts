import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieModelPart, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetype } from "../../../core/AutoMovieArchetype";
import { AutoMovieArchetypeQuadrupedBody } from "../../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadruped } from "../../../animals/AutoMovieArchetypeQuadruped";
import { readQuadrupedJoints } from "../../quadruped-anatomy/readQuadrupedJoints";
import type { IQuadrupedRidePoseGoal } from "../../quadruped-placement/IQuadrupedRidePoseGoal";
import { ofQuadrupedCarriage } from "../../quadruped-placement/ofQuadrupedCarriage";
import { prepareQuadrupedRidePose } from "../../quadruped-placement/prepareQuadrupedRidePose";
import { requireArchetypeFixture } from "../../seeded-parameters/requireArchetypeFixture";

/** One nanometre for chained rigid arithmetic in metres. */
const ROUNDING: number = 1e-9;

/**
 * Solve a quadruped's ride pose grounded and with its left fore lifted, then
 * check every posed part against the source model with geometry read
 * independently of the solver.
 *
 * Each limb's bars keep their primitive, length and radius and join end to end;
 * the limbs, neck, head, tail and hindquarters stay attached to their parents;
 * each terminal's whole solid rests at its goal's lift over its footprint; each
 * contact keeps its semantics and its frame in its carrier; held reins run along
 * their rods; the nod turns the head; the carrier-only `frame` agrees with the
 * full pose; and a sample owns its result without touching the source.
 *
 * @param animal Source model.
 * @param species Its species table.
 * @param height Withers height, metres; the lifted foot rises 1/128 of it.
 * @param nod Head nod, degrees, for the lifted pose.
 * @param handContacts Reins a hand holds on the trunk while the rod's far end stays on the head.
 */
export function quadrupedAttachmentObservation<Id extends string, Dimension extends string>(
  animal: AutoMovieArchetype<Id, Dimension>,
  species: AutoMovieArchetypeQuadruped.ISpecies,
  height: number,
  nod: number = 2,
  handContacts: readonly string[] = [],
): void {
  const source: string = JSON.stringify(animal);
  const rig: ReturnType<typeof readQuadrupedJoints> = readQuadrupedJoints(animal);
  const prepared = requireArchetypeFixture(prepareQuadrupedRidePose(animal, ofQuadrupedCarriage(animal, species), rig));
  const placement: IAutoMovieTransform = {
    translation: { x: 2, y: 0, z: -3 },
    rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(29),
    scale: { x: 1, y: 1, z: 1 },
  };
  const goal = (limb: AutoMovieArchetypeQuadrupedBody.Limb): IQuadrupedRidePoseGoal => {
    const end: IAutoMovieVector3 = rig.limbs[limb][4]!;
    return { x: end.x, z: end.z, lift: 0, fold: 0 };
  };
  const grounded: Record<AutoMovieArchetypeQuadrupedBody.Limb, IQuadrupedRidePoseGoal> = {
    leftFore: goal("leftFore"),
    rightFore: goal("rightFore"),
    leftHind: goal("leftHind"),
    rightHind: goal("rightHind"),
  };
  const raised: Record<AutoMovieArchetypeQuadrupedBody.Limb, IQuadrupedRidePoseGoal> = {
    ...grounded,
    leftFore: { ...grounded.leftFore, lift: height / 128, load: 0 },
  };
  const settled: AutoMovieArchetype<Id, Dimension> = prepared(grounded, 0, 0).sample();
  const snapshot: string = JSON.stringify(settled);
  const sample: ReturnType<typeof prepared> = prepared(raised, nod, 0);
  const posed: AutoMovieArchetype<Id, Dimension> = sample.sample();
  for (const [name, model, goals] of [
    ["grounded", settled, grounded],
    ["raised", posed, raised],
  ] as const) {
    for (const [id, cell] of animal.convexCells) {
      const index: number = animal.parts.findIndex((part) => part.id === id);
      assert.ok(model.convexCells.get(id) === cell && model.parts[index]?.id === id && model.parts[index]?.geometry === cell.geometry, `${name}/${id} keeps its convex cell`);
    }
    const feet = observeAttachment(animal, model, placement, `${name}`, handContacts);
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
      const expected: IAutoMovieVector3 = world(placement, { ...rig.limbs[limb][4]!, y: 0 });
      const foot = feet.get(limb)!;
      assert.ok(
        nclose(foot.soleY, goals[limb].lift, ROUNDING) && nclose(foot.point.x, expected.x, ROUNDING) && nclose(foot.point.z, expected.z, ROUNDING),
        `${name}/${limb} rests its whole solid at ${goals[limb].lift} m over its footprint`,
      );
    }
  }
  const head: number = animal.parts.findIndex((part) => part.id === "head");
  assert.ok(Math.abs(dot(settled.parts[head]!.transform!.rotation, posed.parts[head]!.transform!.rotation)) < 1 - 1e-8, "the nod turns the head");
  for (const contact of posed.affordances) {
    const composed: IAutoMovieTransform = AutoMovieArchetypeFrame.compose(placement, contact.frame);
    assert.ok(AutoMovieEngineVector3.distance(composed.translation, world(placement, contact.frame.translation)) <= ROUNDING, `${contact.id} world placement`);
    if (!["seat", "hitch", "leftLoad", "rightLoad"].includes(contact.id)) continue;
    const frame: IAutoMovieTransform | undefined = sample.frame(contact.id);
    assert.ok(
      frame !== undefined &&
        AutoMovieEngineVector3.distance(frame.translation, contact.frame.translation) <= ROUNDING &&
        nclose(Math.abs(dot(frame.rotation, contact.frame.rotation)), 1, ROUNDING),
      `${contact.id} carrier-only frame agrees with the full pose`,
    );
  }
  posed.parts[0]!.transform!.translation.x += 10;
  posed.affordances[0]!.frame.translation.z += 10;
  assert.equal(JSON.stringify(animal), source, "the source model is untouched");
  assert.equal(JSON.stringify(prepared(grounded, 0, 0).sample()), snapshot, "an edited sample leaves a repeated read unchanged");
}

/** A measured barrel cell: section, straight-axis length and cap depth in metres. */
export interface IQuadrupedBarrel {
  halfWidth: number;
  halfDepth: number;
  length: number;
  capDepth: number;
}

/**
 * Measure a trunk or hindquarters barrel from its own mesh vertices, in its part
 * frame: axis along +Y, lateral semi-axis along X, dorsoventral along Z. The
 * vertices at the full lateral semi-axis lie on the two rims, whose distance is
 * the axis length.
 */
export function quadrupedBarrel(part: IAutoMovieModelPart): IQuadrupedBarrel | null {
  if (part.geometry.type !== "mesh") return null;
  const positions: readonly number[] = part.geometry.mesh.positions;
  let halfWidth: number = 0;
  let halfDepth: number = 0;
  let pole: number = 0;
  for (let i: number = 0; i < positions.length; i += 3) {
    halfWidth = Math.max(halfWidth, Math.abs(positions[i]!));
    halfDepth = Math.max(halfDepth, Math.abs(positions[i + 2]!));
    pole = Math.max(pole, Math.abs(positions[i + 1]!));
  }
  let rim: number = 0;
  for (let i: number = 0; i < positions.length; i += 3) if (Math.abs(positions[i]!) === halfWidth) rim = Math.max(rim, Math.abs(positions[i + 1]!));
  return { halfWidth, halfDepth, length: 2 * rim, capDepth: pole - rim };
}

/** Check one posed model against its source and read each terminal's footprint and lowest world Y. */
function observeAttachment(
  source: Pick<AutoMovieArchetype, "parts" | "affordances">,
  current: Pick<AutoMovieArchetype, "parts" | "affordances">,
  placement: IAutoMovieTransform,
  label: string,
  handContacts: readonly string[],
): ReadonlyMap<AutoMovieArchetypeQuadrupedBody.Limb, { point: IAutoMovieVector3; soleY: number }> {
  const original: Map<string, IAutoMovieModelPart> = new Map(source.parts.map((part) => [part.id, part]));
  const posed: Map<string, IAutoMovieModelPart> = new Map(current.parts.map((part) => [part.id, part]));
  const need = (parts: ReadonlyMap<string, IAutoMovieModelPart>, id: string): IAutoMovieModelPart => {
    const part: IAutoMovieModelPart | undefined = parts.get(id);
    assert.ok(part !== undefined, `${label}: lacks ${id}`);
    return part;
  };
  const point = (id: string, a: IAutoMovieVector3, b: IAutoMovieVector3): void =>
    assert.ok(nclose(a.x, b.x, ROUNDING) && nclose(a.y, b.y, ROUNDING) && nclose(a.z, b.z, ROUNDING), `${label}: ${id}: ${JSON.stringify(a)} expected ${JSON.stringify(b)}`);
  const attached = (child: string, parent: string, solid: string = parent): void => {
    point(
      `${child} stays attached to ${parent}`,
      local(frame(need(posed, parent)), endpoint(need(posed, child), -1)),
      local(frame(need(original, parent)), endpoint(need(original, child), -1)),
    );
    if (!(child.endsWith("Humerus") || child.endsWith("Femur"))) return;
    inside(`${child} rest joint`, local(frame(need(original, solid)), endpoint(need(original, child), -1)), need(original, solid));
    // A turned blade carries the shoulder out of the trunk on its arc, so only a parent that is itself the solid is read posed.
    if (solid === parent) inside(`${child} posed joint`, local(frame(need(posed, solid)), endpoint(need(posed, child), -1)), need(posed, solid));
  };
  const inside = (id: string, value: IAutoMovieVector3, parent: IAutoMovieModelPart): void => {
    const barrel: IQuadrupedBarrel | null = quadrupedBarrel(parent);
    if (barrel !== null) {
      const cap: number = Math.max(0, Math.abs(value.y) - barrel.length / 2);
      assert.ok(Math.hypot(value.x / barrel.halfWidth, value.z / barrel.halfDepth, cap / barrel.capDepth) <= 1 + ROUNDING, `${label}: ${id} lies in ${parent.id}`);
      return;
    }
    const bar = dimensions(parent);
    const cap: number = Math.max(0, Math.abs(value.y) - bar.height / 2);
    const outside: number = bar.capsule ? Math.hypot(value.x, value.z, cap) - bar.radius : Math.max(Math.hypot(value.x, value.z) - bar.radius, cap);
    assert.ok(outside <= ROUNDING, `${label}: ${id} lies in ${parent.id}`);
  };

  rigid(placement, `${label}: placement`);
  assert.equal(posed.size, original.size, `${label}: part count`);
  for (const part of current.parts) {
    assert.ok(original.has(part.id), `${label}: ${part.id} exists in the source`);
    rigid(frame(part), `${label}: ${part.id}`);
  }
  const feet: Map<AutoMovieArchetypeQuadrupedBody.Limb, { point: IAutoMovieVector3; soleY: number }> = new Map();
  for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
    const fore: boolean = limb.endsWith("Fore");
    const ids: readonly string[] = fore ? [`${limb}Humerus`, `${limb}Radius`, `${limb}Cannon`, `${limb}Pastern`] : [`${limb}Femur`, `${limb}Tibia`, `${limb}Cannon`, `${limb}Pastern`];
    // A fore limb hangs from its shoulder blade, which hangs from the trunk; its joint lies inside the trunk's solid.
    const parent: string = fore ? `${limb}Scapula` : "hindquarters";
    if (fore) attached(parent, "trunk");
    attached(ids[0]!, parent, fore ? "trunk" : parent);
    let previous: IAutoMovieVector3 | undefined;
    for (const id of ids) {
      const rest = dimensions(need(original, id));
      const now = dimensions(need(posed, id));
      assert.deepEqual(now, rest, `${label}: ${id} keeps its primitive`);
      const proximal: IAutoMovieVector3 = endpoint(need(posed, id), -1);
      const distal: IAutoMovieVector3 = endpoint(need(posed, id), 1);
      assert.ok(
        nclose(AutoMovieEngineVector3.distance(proximal, distal), AutoMovieEngineVector3.distance(endpoint(need(original, id), -1), endpoint(need(original, id), 1)), ROUNDING),
        `${label}: ${id} keeps its length`,
      );
      if (previous !== undefined) point(`${id} joins the bar above`, proximal, previous);
      previous = distal;
    }
    const terminal: IAutoMovieModelPart = need(posed, ids[3]!);
    feet.set(limb, { point: world(placement, endpoint(terminal, 1)), soleY: sole(terminal, placement) });
  }
  for (const [child, parent] of [
    ["neck", "trunk"],
    ["head", "neck"],
    ["tail", "hindquarters"],
    ["tailMiddle", "tail"],
    ["tailTip", "tailMiddle"],
    ["hindquarters", "trunk"],
  ] as const)
    attached(child, parent);

  const contacts: Map<string, IAutoMovieAffordance> = new Map(current.affordances.map((contact) => [contact.id, contact]));
  assert.equal(current.affordances.length, source.affordances.length, `${label}: contact count`);
  for (const contact of source.affordances) {
    const now: IAutoMovieAffordance | undefined = contacts.get(contact.id);
    assert.ok(now !== undefined, `${label}: keeps ${contact.id}`);
    rigid(now.frame, `${label}: contact ${contact.id}`);
    assert.equal(JSON.stringify({ ...now, frame: null }), JSON.stringify({ ...contact, frame: null }), `${label}: ${contact.id} semantics`);
    if (contact.kind === "rein") {
      const rod: string | undefined = ({ lead: "lead", leftRein: "rein-left", rightRein: "rein-right" } as Readonly<Record<string, string>>)[contact.id];
      // A pack saddle's tie is a rein fastening with no laid rod: it rides on the trunk with the saddle.
      assert.ok(rod !== undefined || contact.id === "tie", `${label}: unsupported rein ${contact.id}`);
      if (rod !== undefined) {
        observeRein(need(posed, rod), now, `${label}/${contact.id}`);
        if (handContacts.includes(contact.id)) {
          point(`${contact.id} hand stays on the trunk`, local(frame(need(posed, "trunk")), now.frame.translation), local(frame(need(original, "trunk")), contact.frame.translation));
          point(
            `${contact.id} far end stays on the head`,
            local(frame(need(posed, "head")), endpoint(need(posed, rod), 1)),
            local(frame(need(original, "head")), endpoint(need(original, rod), 1)),
          );
          continue;
        }
      }
    }
    const carrier: string | undefined =
      contact.kind === "hook"
        ? ({ hitch: original.has("yoke-hitch-base") ? "yoke-hitch-base" : "trunk", leftLoad: "pack-left-hook-base", rightLoad: "pack-right-hook-base" } as Readonly<Record<string, string>>)[contact.id]
        : (
            {
              lead: "lead",
              seat: "saddle",
              pommel: "pommel",
              cantle: "cantle",
              leftStirrup: "stirrup-left",
              rightStirrup: "stirrup-right",
              leftLoad: "trunk",
              rightLoad: "trunk",
              tie: "trunk",
            } as Readonly<Record<string, string>>
          )[contact.id];
    if (carrier === undefined) continue;
    const before: IAutoMovieTransform = frame(need(original, carrier));
    const after: IAutoMovieTransform = frame(need(posed, carrier));
    point(`${contact.id} keeps its place on ${carrier}`, local(after, now.frame.translation), local(before, contact.frame.translation));
    assert.ok(
      nclose(
        Math.abs(
          dot(
            AutoMovieEngineQuaternion.multiply(AutoMovieEngineQuaternion.inverse(before.rotation), contact.frame.rotation),
            AutoMovieEngineQuaternion.multiply(AutoMovieEngineQuaternion.inverse(after.rotation), now.frame.rotation),
          ),
        ),
        1,
        ROUNDING,
      ),
      `${label}: ${contact.id} keeps its turn on ${carrier}`,
    );
  }
  return feet;
}

/** A held rein grips its rod: the run fits the rod, the aperture is its diameter and both ends lie on its axis. */
function observeRein(part: IAutoMovieModelPart, contact: IAutoMovieAffordance, label: string): void {
  const { height, radius } = dimensions(part);
  const held: number = contact.length ?? NaN;
  const aperture: number = contact.aperture ?? NaN;
  assert.ok([height, radius, held, aperture].every((value) => value > 0), `${label}: positive rod and run`);
  assert.ok(held <= height + ROUNDING, `${label}: the held run fits the rod`);
  assert.ok(nclose(aperture, 2 * radius, ROUNDING), `${label}: grips the rod's diameter`);
  const rod: IAutoMovieTransform = frame(part);
  const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(contact.frame.rotation, { x: 1, y: 0, z: 0 });
  assert.ok(nclose(Math.abs(AutoMovieEngineVector3.dot(AutoMovieEngineQuaternion.rotateVector(rod.rotation, { x: 0, y: 1, z: 0 }), along)), 1, ROUNDING), `${label}: runs along the rod`);
  const middle: IAutoMovieVector3 = local(rod, contact.frame.translation);
  assert.ok(nclose(middle.x, 0, ROUNDING) && nclose(middle.z, 0, ROUNDING) && nclose(middle.y, (held - height) / 2, ROUNDING), `${label}: the run starts at the rod's near end`);
  for (const side of [-1, 1] as const) {
    const end: IAutoMovieVector3 = local(rod, AutoMovieEngineVector3.add(contact.frame.translation, AutoMovieEngineVector3.scale(along, (side * held) / 2)));
    assert.ok(nclose(end.x, 0, ROUNDING) && nclose(end.z, 0, ROUNDING) && Math.abs(end.y) <= height / 2 + ROUNDING, `${label}: run end ${side} lies on the rod`);
  }
}

/** The lowest world Y of a whole cylinder or capsule. */
function sole(part: IAutoMovieModelPart, placement: IAutoMovieTransform): number {
  const { height, radius, capsule } = dimensions(part);
  const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(AutoMovieEngineQuaternion.multiply(placement.rotation, frame(part).rotation), { x: 0, y: 1, z: 0 });
  const centre: number = world(placement, frame(part).translation).y;
  return centre - ((Math.abs(axis.y) * height) / 2 + radius * (capsule ? 1 : Math.hypot(axis.x, axis.z)));
}

function dimensions(part: IAutoMovieModelPart): { height: number; radius: number; capsule: boolean } {
  assert.ok(part.geometry.type === "primitive" && (part.geometry.shape.type === "cylinder" || part.geometry.shape.type === "capsule"), `${part.id} is a bar`);
  return { height: part.geometry.shape.height, radius: part.geometry.shape.radius, capsule: part.geometry.shape.type === "capsule" };
}

function frame(part: IAutoMovieModelPart): IAutoMovieTransform {
  assert.ok(part.transform !== null && part.transform !== undefined, `${part.id} has a transform`);
  return part.transform;
}

/** A bar's end is its signed rotated half-height; a barrel's is half its measured axis. */
function endpoint(part: IAutoMovieModelPart, side: -1 | 1): IAutoMovieVector3 {
  const barrel: IQuadrupedBarrel | null = quadrupedBarrel(part);
  const half: number = (barrel === null ? dimensions(part).height : barrel.length) / 2;
  return AutoMovieEngineVector3.add(frame(part).translation, AutoMovieEngineQuaternion.rotateVector(frame(part).rotation, { x: 0, y: side * half, z: 0 }));
}

function rigid(value: IAutoMovieTransform, label: string): void {
  assert.deepEqual(value.scale, { x: 1, y: 1, z: 1 }, `${label} has unit scale`);
  assert.ok(nclose(Math.hypot(value.rotation.x, value.rotation.y, value.rotation.z, value.rotation.w), 1, 1e-10), `${label} has a unit rotation`);
}

function local(parent: IAutoMovieTransform, value: IAutoMovieVector3): IAutoMovieVector3 {
  return AutoMovieEngineQuaternion.rotateVector(AutoMovieEngineQuaternion.inverse(parent.rotation), AutoMovieEngineVector3.subtract(value, parent.translation));
}

function world(placement: IAutoMovieTransform, value: IAutoMovieVector3): IAutoMovieVector3 {
  return AutoMovieEngineVector3.add(placement.translation, AutoMovieEngineQuaternion.rotateVector(placement.rotation, value));
}

function dot(a: IAutoMovieTransform["rotation"], b: IAutoMovieTransform["rotation"]): number {
  return a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
}
