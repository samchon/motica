import assert from "node:assert/strict";
import { qclose, vclose } from "@automovie/config";
import type { IAutoMovieAffordance, IAutoMovieArticulatedRig, IAutoMovieEntity, IAutoMovieJoint, IAutoMovieModel, IAutoMovieModelPart, IAutoMovieMotionCycle, IAutoMovieMotionEntityPlan, IAutoMovieMotionEntityReader, IAutoMovieMotionFrameSample, IAutoMovieMotionPose, IAutoMovieMotionSlot, IAutoMoviePhysicalShapeBox, IAutoMovieQuaternion, IAutoMovieRigidTransform, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { createModel } from "../internal/test/engine/createModel";
import { AutoMovieEngineQuaternion } from "../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineMotionFrame } from "../motion/AutoMovieEngineMotionFrame";
import { AutoMovieEngineEntity } from "./AutoMovieEngineEntity";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

describe("AutoMovieEngineEntity.prepare", () => {
  test("indexes each authored name in one pass and keeps later poses off the authored sheet", () => {
    const count = 32;
    let namesRead = 0;
    const bones = Array.from({ length: count }, (_, index) => ({
      ...bone(`link-${index}`, index === 0 ? null : "link-0", index),
      get bone(): string {
        ++namesRead;
        return `link-${index}`;
      },
    })).reverse();
    const authored = entity(bones);
    const prepared = AutoMovieEngineEntity.prepare(authored);
    const admissionReads: number = namesRead;
    assert.equal(admissionReads, count, "read " + admissionReads + " names");
    authored.rig.bones.length = 0;
    for (const x of [10, 0, -1, 10]) {
      const displayed = prepared.pose(pose(x));
      assert.deepEqual(displayed.links["link-31"]!.position, {
        x: x + 31,
        y: 0,
        z: 0,
      });
    }
    assert.equal(namesRead, admissionReads);
  });

  test("resolves prototype-like names in parent-first slots and preserves absent-name refusals", () => {
    const slide: IAutoMovieJoint = {
      type: "prismatic",
      axis: { x: 1, y: 0, z: 0 },
      limit: { type: "range", min: 0, max: 4 },
    };
    const pivot: IAutoMovieJoint = {
      type: "spherical",
      axes: {
        flexion: { x: 1, y: 0, z: 0 },
        abduction: { x: 0, y: 0, z: 1 },
        twist: { x: 0, y: 1, z: 0 },
      },
      limit: { type: "free" },
    };
    const child = bone("toString", "constructor", 1, slide);
    const parent = bone("constructor", null, 0, pivot);
    const shuffled = AutoMovieEngineEntity.prepare(entity([child, parent]));
    const ordered = AutoMovieEngineEntity.prepare(entity([parent, child]));
    const posed: IAutoMovieMotionPose = {
      ...pose(10),
      links: { constructor: IDENTITY },
      travels: { toString: 2 },
    };
    const displayed = shuffled.pose(posed);
    assert.deepEqual(displayed, ordered.pose(posed));
    assert.deepEqual(Object.keys(displayed.links), ["constructor", "toString"]);
    assert.deepEqual(displayed.links[child.bone]!.position, { x: 13, y: 0, z: 0 });
    assert.throws(
      () =>
        shuffled.pose({
          ...posed,
          links: { hasOwnProperty: IDENTITY },
          travels: { missing: 1 },
        }),
      { name: "RangeError", message: "No spherical link hasOwnProperty to rotate" },
    );
    assert.throws(
      () => shuffled.pose({ ...posed, travels: { hasOwnProperty: 1 } }),
      { name: "RangeError", message: "No one-axis articulated bone hasOwnProperty" },
    );
    assert.throws(
      () => AutoMovieEngineEntity.prepare(entity([child, parent, { ...child }])),
      { name: "RangeError", message: "Articulated bone names must be unique" },
    );
  });

  test("reports an unknown link before a repeat and a repeat before another defect", () => {
    const root = bone("constructor", null, 0);
    const authored = entity([root]);
    const body = {
      link: root.bone,
      body: { mass: 1, centerOfMass: null },
      shapes: [],
      parts: ["toString"],
    };
    const site = {
      id: "toString",
      link: root.bone,
      affordance: { id: "toString", kind: "handle", frame: root.rest, extent: null },
    } as const;
    authored.bodies = [body, { ...body }];
    authored.sites = [{ ...site, link: "missing" }];
    assert.throws(() => AutoMovieEngineEntity.prepare(authored), {
      name: "RangeError",
      message: "Link constructor has two bodies",
    });

    authored.bodies.pop();
    authored.sites.unshift(site);
    assert.throws(() => AutoMovieEngineEntity.prepare(authored), {
      name: "RangeError",
      message: "Site toString names no link missing",
    });

    authored.sites[1] = {
      ...site,
      affordance: { ...site.affordance, id: "different" },
    };
    assert.throws(() => AutoMovieEngineEntity.prepare(authored), {
      name: "RangeError",
      message: "Site toString repeats",
    });
  });

  test("checks an effector chain against the admitted rig, not a row replaced after admission", () => {
    const root = bone("root", null, 0);
    const tip = bone("tip", root.bone, 1);
    const side = bone("side", root.bone, 2);
    const foot = (
      link: string,
      chain: string[],
    ): IAutoMovieEntity["effectors"][number] => ({
      id: "foot",
      kind: "foot",
      link,
      contact: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
      chain,
    });
    for (const replacement of [
      { ...tip, bone: "renamed" },
      { ...tip, parent: null },
    ]) {
      const authored: IAutoMovieEntity = {
        ...entity([root, tip]),
        get effectors(): IAutoMovieEntity["effectors"] {
          this.rig.bones[1] = replacement;
          return [foot(tip.bone, [root.bone, tip.bone])];
        },
      };
      const prepared = AutoMovieEngineEntity.prepare(authored);
      assert.deepEqual(prepared.pose(pose(10)).links[tip.bone]!.position, {
        x: 11,
        y: 0,
        z: 0,
      });
    }
    for (const [effector, message] of [
      [foot("missing", []), "Effector foot names no link missing"],
      [foot(tip.bone, [side.bone, tip.bone]), "Effector foot's chain breaks at tip"],
    ] as const) {
      assert.throws(
        () =>
          AutoMovieEngineEntity.prepare({
            ...entity([root, tip, side]),
            effectors: [effector],
          }),
        { name: "RangeError", message },
      );
    }
  });
});

function entity(bones: IAutoMovieArticulatedRig.IBone[]): IAutoMovieEntity {
  return {
    id: "entity",
    profile: null,
    rig: { id: "rig", bones },
    bodies: [],
    sites: [],
    slots: [],
    effectors: [],
  };
}

function bone(
  name: string,
  parent: string | null,
  x: number,
  joint: IAutoMovieJoint = { type: "fixed" },
): IAutoMovieArticulatedRig.IBone {
  return {
    bone: name,
    parent,
    joint,
    rest: {
      translation: { x, y: 0, z: 0 },
      rotation: IDENTITY,
      scale: { x: 1, y: 1, z: 1 },
    },
  };
}

function pose(x: number): IAutoMovieMotionPose {
  return {
    root: { position: { x, y: 0, z: 0 }, rotation: IDENTITY },
    links: {},
    travels: {},
  };
}

describe("AutoMovieEngineEntity.draw", (): void => {
  type Link = "frame" | "leaf";

  function at(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  /**
   * `AutoMovieEngineEntity.draw` moves each part a link body names rigidly with
   * its link and leaves every other part where the model has it.
   *
   * Scenarios:
   *
   * 1. At rest every part keeps the model's own transform.
   * 2. A door leaf hinged at (1, 0, 0) about `+Y`, turned 90°, carries its panel
   *    from (1.8, 1, 0) to (1, 1, -0.8) and turns it by the same quarter turn;
   *    the frame's part stays put.
   * 3. A part with no transform rides as from the identity: turned 90°, the
   *    leaf's latch at the model's origin goes to (1, 0, 1).
   * 4. The pose's root is not applied: a root moved 5 m draws the same model.
   * 5. The input model is unchanged, and drawing twice gives the same model.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the rest identity, the rigid quarter turn about the hinge, the absent transform, the ignored root and the unchanged input checked.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares a real two-link entity and draws a model through the engine's public call at real poses.
   * @evidence contracts/development/testing.md#independent-expectations A rotation by 90° about `+Y` through (1, 0, 0) sends (1.8, 1, 0) to (1, 1, -0.8) and the origin to (1, 0, 1) (`x' = x cos + z sin`, `z' = -x sin + z cos` about the hinge); a rigid motion turns a part's attitude by the link's turn.
   */
  test("AutoMovieEngineEntity.draw moves each part a link body names rigidly with its link and leaves every other part where the model has it", (): void => {
    const base: IAutoMovieModel = createModel(null);
    const box: IAutoMovieModelPart = base.parts[0]!;
    const model: IAutoMovieModel = {
      ...base,
      parts: [
        { ...box, id: "post", transform: at(0, 1, 0) },
        { ...box, id: "panel", transform: at(1.8, 1, 0) },
        { ...box, id: "latch", transform: null },
      ],
    };
    const entity: IAutoMovieEntity<Link> = {
      id: "door",
      profile: null,
      rig: {
        id: "door",
        bones: [
          {
            bone: "frame",
            parent: null,
            rest: at(0, 0, 0),
            joint: { type: "fixed" },
          },
          {
            bone: "leaf",
            parent: "frame",
            rest: at(1, 0, 0),
            joint: {
              type: "revolute",
              axis: { x: 0, y: 1, z: 0 },
              limit: { type: "range", min: -180, max: 180 },
            },
          },
        ],
      },
      bodies: [
        {
          link: "leaf",
          body: { mass: 20, centerOfMass: { x: 0.8, y: 1, z: 0 } },
          shapes: [],
          parts: ["panel", "latch"],
        },
      ],
      sites: [],
      slots: [],
      effectors: [],
    };
    const prepared: IAutoMovieEntity.IPrepared<Link, string> =
      AutoMovieEngineEntity.prepare(entity);
    const draw = AutoMovieEngineEntity.prepareDraw(model, prepared);
    const pose: (leaf: number) => IAutoMovieMotionPose<Link> = (
      leaf: number,
    ): IAutoMovieMotionPose<Link> => ({
      root: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      links: {},
      travels: { leaf },
    });
    const part: (drawn: IAutoMovieModel, id: string) => IAutoMovieTransform = (
      drawn: IAutoMovieModel,
      id: string,
    ): IAutoMovieTransform =>
      drawn.parts.find((p: IAutoMovieModelPart): boolean => p.id === id)!
        .transform!;

    // 1. Rest.
    const rest: IAutoMovieModel = draw(pose(0));
    assert.ok(vclose(part(rest, "panel").translation, { x: 1.8, y: 1, z: 0 }, 1e-12) &&
        qclose(part(rest, "panel").rotation, { x: 0, y: 0, z: 0, w: 1 }, 1e-12), "at rest the panel keeps its transform");
    assert.deepEqual(part(rest, "post"), model.parts[0]!.transform!, "at rest the frame's part is the model's own");

    // 2. A quarter turn about the hinge.
    const open: IAutoMovieModel = draw(pose(90));
    const quarter: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
      90,
    );
    assert.ok(vclose(part(open, "panel").translation, { x: 1, y: 1, z: -0.8 }, 1e-12), "the panel turns about the hinge");
    assert.ok(qclose(part(open, "panel").rotation, quarter, 1e-12), "the panel turns by the leaf's quarter turn");
    assert.deepEqual(part(open, "post"), model.parts[0]!.transform!, "the frame's part stays put");

    // 3. A part without a transform.
    assert.ok(vclose(part(open, "latch").translation, { x: 1, y: 0, z: 1 }, 1e-12), "the latch rides from the identity");

    // 4. The root is not applied.
    assert.deepEqual(JSON.stringify(
        draw({
          ...pose(90),
          root: { position: { x: 5, y: 0, z: 0 }, rotation: quarter },
        }),
      ), JSON.stringify(open), "a moved root draws the same model");

    // 5. The input is unchanged and drawing is repeatable.
    assert.deepEqual(model.parts[2]!.transform, null, "the input model is unchanged");
    assert.deepEqual(JSON.stringify(draw(pose(90))), JSON.stringify(open), "drawing twice gives the same model");
    const restLinks = prepared.pose(pose(0)).links;
    const posed = prepared.pose(pose(90));
    const drawResolved = AutoMovieEngineEntity.prepareDrawFromLinks(model, prepared.entity, restLinks);
    assert.deepEqual(drawResolved(posed.links), open, "drawing resolved links keeps the same rigid part placements");
  });
});

describe("AutoMovieEngineEntity.fromModel", (): void => {
  function frame(
    x: number,
    y: number,
    z: number,
    turn: number = 0,
  ): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
        turn,
      ),
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  /*
   * A door leaf hinged at (0.5, 0, 0) with its handle 0.8 m along, a crank at
   * (0, 0.5, 0) turned so its axle runs along +X, a pedal on the crank's arm,
   * and a drawer sliding 0.01 m per degree the door opens.
   */
  function doorModel(): IAutoMovieModel {
    const base: IAutoMovieModel = createModel(null);
    const affordances: IAutoMovieAffordance[] = [
      {
        id: "door",
        kind: "hinge",
        frame: frame(0.5, 0, 0),
        extent: null,
        travel: 90,
        parts: ["leaf"],
      },
      {
        id: "handle",
        kind: "handle",
        frame: frame(1.3, 1, 0),
        extent: null,
        rides: "door",
        symmetry: "round",
      },
      {
        id: "crank",
        kind: "crank",
        frame: frame(0, 0.5, 0, -90),
        extent: null,
        radius: 0.17,
      },
      {
        id: "pedal",
        kind: "pedal",
        frame: frame(0, 0.5, 0.17, -90),
        extent: null,
        rides: "crank",
        travel: 0.01,
      },
      {
        id: "drawer",
        kind: "slider",
        frame: frame(0, 0.2, 0.3),
        extent: null,
        travel: 0.9,
        follows: { type: "ratio", id: "door", ratio: 0.01 },
      },
    ];
    return {
      ...base,
      id: "door",
      parts: [
        { ...base.parts[0]!, id: "body" },
        { ...base.parts[0]!, id: "leaf" },
      ],
      affordances,
    };
  }

  /**
   * `AutoMovieEngineEntity.fromModel` lowers a model's articulation affordances
   * into typed joints that carry every contact.
   *
   * Scenarios:
   *
   * 1. A door's hinge (revolute about +Y, 0 to 90°) carrying a handle, a crank
   *    without travel (continuous) carrying a pedal, and a drawer slider
   *    following the hinge by a ratio: at several states the handle turns about
   *    the hinge by the door angle, the drawer slides 0.01 m per degree, and the
   *    pedal stays on the crank's 0.17 m arm while keeping its orientation
   *    through its `#level` link.
   * 2. Joint types and ranges follow the kinds: the hinge revolute [0, 90], the
   *    crank continuous, the slider prismatic along +X, the pedal prismatic along
   *    -Y; the hinge's parts ride its link.
   * 3. Slots follow the contact kinds: the handle and the crank take one grip, the
   *    pedal one foot; the hinge offers none.
   * 4. A model that declares its own entity is returned as declared.
   */
  test("lowers articulation affordances into typed joints that carry every contact", (): void => {
    const model: IAutoMovieModel = doorModel();
    const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(model);
    const prepared: IAutoMovieEntity.IPrepared =
      AutoMovieEngineEntity.prepare(entity);

    // 1. Contacts follow their joints in closed form.
    for (const state of [
      { door: 0, crank: 0 },
      { door: 60, crank: 90 },
      { door: 90, crank: 400 },
    ]) {
      const posed: IAutoMovieEntity.IPosed = prepared.pose({
        root: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        links: {},
        travels: state,
      });
      const sites = posed.sites as Record<
        string,
        IAutoMovieRigidTransform | undefined
      >;
      const label: string = `door ${state.door}, crank ${state.crank}`;
      // The handle sits 0.8 m along and 1 m up from the hinge at (0.5, 0, 0);
      // a turn by theta about +Y carries it to (0.8 cos, 1, -0.8 sin).
      const theta: number = (state.door * Math.PI) / 180;
      const handle: IAutoMovieRigidTransform | undefined = sites.handle;
      assert.ok(
        handle !== undefined &&
          vclose(
            handle.position,
            { x: 0.5 + 0.8 * Math.cos(theta), y: 1, z: -0.8 * Math.sin(theta) },
            1e-9,
          ) &&
          qclose(
            handle.rotation,
            { x: 0, y: Math.sin(theta / 2), z: 0, w: Math.cos(theta / 2) },
            1e-9,
          ),
        `handle at ${label}`,
      );
      // The drawer follows the hinge by 0.01 m per degree along +X.
      const drawer: IAutoMovieRigidTransform | undefined = sites.drawer;
      assert.ok(
        drawer !== undefined &&
          vclose(drawer.position, { x: 0.01 * state.door, y: 0.2, z: 0.3 }, 1e-9),
        `drawer at ${label}`,
      );
      // The pedal stays on the crank's 0.17 m arm about the +X axle through
      // (0, 0.5, 0) and keeps its rest orientation through its level link.
      const pedal: IAutoMovieRigidTransform | undefined = sites.pedal;
      const rest: IAutoMovieTransform = model.affordances!.find(
        (affordance: IAutoMovieAffordance): boolean => affordance.id === "pedal",
      )!.frame;
      assert.ok(
        pedal !== undefined &&
          Math.abs(pedal.position.x) < 1e-9 &&
          Math.abs(Math.hypot(pedal.position.y - 0.5, pedal.position.z) - 0.17) <
            1e-9 &&
          qclose(pedal.rotation, rest.rotation, 1e-9),
        `pedal at ${label}`,
      );
    }

    // 2. Joint types.
    const joints: Record<string, string> = Object.fromEntries(
      entity.rig.bones.map(
        (bone: IAutoMovieEntity["rig"]["bones"][number]): [string, string] => [
          bone.bone,
          bone.joint.type,
        ],
      ),
    );
    assert.deepEqual(joints, {
      root: "fixed",
      door: "revolute",
      crank: "continuous",
      "pedal#level": "continuous",
      pedal: "prismatic",
      drawer: "prismatic",
    }, "lowered joint types");
    assert.ok(entity.bodies.some(
        (body: IAutoMovieEntity["bodies"][number]): boolean =>
          body.link === "door" && body.parts.includes("leaf"),
      ), "the hinge's parts ride its link");

    // 3. Slots.
    assert.deepEqual(entity.slots.map(
        (slot: IAutoMovieMotionSlot.ISlot): string =>
          `${slot.site}:${slot.roles[0]}x${slot.capacity}`,
      ), ["handle:gripx1", "crank:gripx1", "pedal:footx1", "drawer:gripx1"], "lowered slots");

    // 4. A declared entity.
    assert.ok(AutoMovieEngineEntity.fromModel({ ...model, entity }) === entity, "a declared entity is kept");
  });
});

describe("AutoMovieEngineEntity scoped link reads", (): void => {
  type Link = "trunk" | "shoulder" | "arm" | "hand" | "tail";

  function entity(): IAutoMovieEntity<Link, never> {
    const at = (x: number, y: number, z: number): IAutoMovieTransform => ({
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    });
    return {
      id: "scoped",
      profile: null,
      rig: {
        id: "scoped",
        bones: [
          {
            bone: "trunk",
            parent: null,
            rest: at(0, 0, 0),
            joint: { type: "fixed" },
          },
          {
            bone: "shoulder",
            parent: "trunk",
            rest: at(0, 1, 0),
            joint: {
              type: "spherical",
              axes: {
                flexion: { x: 0, y: 0, z: 1 },
                abduction: { x: 1, y: 0, z: 0 },
                twist: { x: 0, y: 1, z: 0 },
              },
              limit: { type: "free" },
            },
          },
          {
            bone: "arm",
            parent: "shoulder",
            rest: at(0, 0.5, 0),
            joint: {
              type: "revolute",
              axis: { x: 0, y: 0, z: 1 },
              limit: { type: "range", min: -180, max: 180 },
            },
          },
          {
            bone: "hand",
            parent: "arm",
            rest: at(0, 0.3, 0),
            joint: { type: "fixed" },
          },
          {
            bone: "tail",
            parent: "trunk",
            rest: at(0, 0, -0.4),
            joint: {
              type: "revolute",
              axis: { x: 1, y: 0, z: 0 },
              limit: { type: "range", min: 0, max: 90 },
            },
          },
        ],
      },
      bodies: [],
      sites: [],
      slots: [],
      effectors: [],
    };
  }

  /**
   * An entity's scoped read gives some links' frames, each the one its whole pose
   * gives, without composing the rest.
   *
   * Fixture: a fixed trunk; a spherical shoulder 1 m up the trunk; an arm turning
   * about +Z 0.5 m along the shoulder; a hand 0.3 m along the arm; and a tail
   * turning about +X 0.4 m behind the trunk, limited to 0-90 degrees.
   *
   * Scenarios:
   *
   * 1. With the shoulder turned 30 degrees and the arm and tail at 40 degrees,
   *    reading the hand composes the hand, the arm, the shoulder and the trunk,
   *    and not the tail; each frame equals the whole pose's, component for
   *    component.
   * 2. The hand's position is the closed-form chain: the trunk's 1 m, then the
   *    shoulder's 0.5 m and the arm's 0.3 m turned 30 + 40 degrees about +Z.
   * 3. The same prepared read at another pose gives that pose's frames, and
   *    preparing a read of a link the rig lacks is refused.
   * 4. A tail travel outside its limit is refused by a read that does not compose
   *    the tail, as by the whole pose: every travel is resolved before any
   *    frame.
   */
  test("an entity's scoped read gives some links' frames, each the one its whole pose gives, without composing the rest", (): void => {
    const prepared: IAutoMovieEntity.IPrepared<Link, never> =
      AutoMovieEngineEntity.prepare(entity());
    const scoped: ReturnType<NonNullable<typeof prepared.links>> =
      prepared.links!(["hand"]);

    // 1.
    const at: IAutoMovieMotionPose<Link> = pose(30, 40, 40);
    const whole: Readonly<Record<Link, IAutoMovieRigidTransform>> =
      prepared.pose(at).links;
    const read: Readonly<Partial<Record<Link, IAutoMovieRigidTransform>>> =
      scoped(at);
    assert.deepEqual(Object.keys(read).sort((a: string, b: string): number =>
        a.localeCompare(b),
      ), ["arm", "hand", "shoulder", "trunk"], "the hand's chain alone is composed");
    for (const link of ["trunk", "shoulder", "arm", "hand"] as const)
      assert.deepEqual(read[link], whole[link], `${link} is the whole pose's frame`);

    // 2.
    const turn: number = ((30 + 40) * Math.PI) / 180;
    const shoulder: number = (30 * Math.PI) / 180;
    assert.ok(vclose(
        read.hand!.position,
        {
          x: -0.5 * Math.sin(shoulder) - 0.3 * Math.sin(turn),
          y: 1 + 0.5 * Math.cos(shoulder) + 0.3 * Math.cos(turn),
          z: 0,
        },
        1e-12,
      ), "the hand lies on the closed-form chain");

    // 3.
    const other: IAutoMovieMotionPose<Link> = pose(-20, 10, 0);
    assert.deepEqual(scoped(other).hand, prepared.pose(other).links.hand, "the same reader at another pose reads that pose");
    assert.ok((() => {
        try {
          prepared.links!(["wing" as Link]);
          return false;
        } catch (error) {
          return error instanceof RangeError;
        }
      })(), "a link the rig lacks is refused");

    // 4.
    const bent: IAutoMovieMotionPose<Link> = pose(0, 0, 120);
    for (const [label, read4] of [
      ["the whole pose", (): unknown => prepared.pose(bent)],
      ["a read of the hand", (): unknown => scoped(bent)],
    ] as const)
      assert.ok((() => {
          try {
            read4();
            return false;
          } catch (error) {
            return error instanceof RangeError;
          }
        })(), `${label} refuses the tail past its limit`);

    /** The shoulder's flexion about +Z, the arm's turn and the tail's. */
    function pose(
      shoulderDeg: number,
      armDeg: number,
      tailDeg: number,
    ): IAutoMovieMotionPose<Link> {
      return {
        root: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        links: {
          shoulder: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
            shoulderDeg,
          ),
        },
        travels: { arm: armDeg, tail: tailDeg },
      };
    }
  });
});

describe("AutoMovieEngineEntity.pose", (): void => {
  type Link =
    | "chassis"
    | "column"
    | "knuckle"
    | "wheel"
    | "door"
    | "doorTip"
    | "seatback";

  type Site = "rim" | "handle" | "seat";

  const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  const IDENTITY: IAutoMovieRigidTransform["rotation"] = {
    x: 0,
    y: 0,
    z: 0,
    w: 1,
  };

  function below(point: IAutoMovieVector3, depth: number): IAutoMovieVector3 {
    return { x: point.x, y: point.y - depth, z: point.z };
  }

  function pose(
    travels: Partial<Record<Link, number>>,
  ): IAutoMovieMotionPose<Link> {
    return {
      root: { position: ZERO, rotation: IDENTITY },
      links: {},
      travels,
    };
  }

  function affordance(
    id: Site,
    x: number,
    y: number,
  ): IAutoMovieAffordance<Site> {
    return {
      id,
      kind: id === "seat" ? "seat" : "handle",
      frame: {
        translation: { x, y, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      extent: null,
    };
  }

  /*
   * The column turns about +Z at the dashboard; the knuckle steers about +Y,
   * following the column by a table (180 degrees of column give 20 of knuckle);
   * the wheel spins about +X below the knuckle; the door's hinge is at the
   * chassis origin, 1 m up; the seatback's point sits 0.6 m up its link.
   */
  function entity(): IAutoMovieEntity<Link, Site> {
    const at = (x: number, y: number, z: number): IAutoMovieTransform => ({
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    });
    return {
      id: "car",
      profile: null,
      rig: {
        id: "car",
        bones: [
          {
            bone: "chassis",
            parent: null,
            rest: at(0, 0, 0),
            joint: { type: "fixed" },
          },
          {
            bone: "column",
            parent: "chassis",
            rest: at(0, 1, 1),
            joint: {
              type: "revolute",
              axis: { x: 0, y: 0, z: 1 },
              limit: { type: "range", min: -540, max: 540 },
            },
          },
          {
            bone: "knuckle",
            parent: "chassis",
            rest: at(1, 0.3, 2),
            joint: {
              type: "revolute",
              axis: { x: 0, y: 1, z: 0 },
              limit: { type: "range", min: -40, max: 40 },
              coupling: {
                type: "table",
                leader: "column",
                points: [
                  { leader: -540, follower: -40 },
                  { leader: 0, follower: 0 },
                  { leader: 180, follower: 20 },
                  { leader: 540, follower: 40 },
                ],
              },
            },
          },
          {
            bone: "wheel",
            parent: "knuckle",
            rest: at(0, 0, 0),
            joint: { type: "continuous", axis: { x: 1, y: 0, z: 0 } },
          },
          {
            bone: "door",
            parent: "chassis",
            rest: at(0, 1, 0),
            joint: {
              type: "revolute",
              axis: { x: 0, y: 1, z: 0 },
              limit: { type: "range", min: 0, max: 90 },
            },
          },
          {
            bone: "seatback",
            parent: "chassis",
            rest: at(0, 0, 0),
            joint: {
              type: "spherical",
              axes: {
                flexion: { x: 1, y: 0, z: 0 },
                abduction: { x: 0, y: 0, z: 1 },
                twist: { x: 0, y: 1, z: 0 },
              },
              limit: { type: "free" },
            },
          },
        ],
      },
      bodies: [
        {
          link: "chassis",
          body: { mass: 1200, centerOfMass: null },
          shapes: [],
          parts: ["body"],
        },
        {
          link: "door",
          body: { mass: 30, centerOfMass: null },
          shapes: [],
          parts: ["leaf"],
        },
      ],
      sites: [
        { id: "handle", link: "door", affordance: affordance("handle", 0.8, 0) },
        { id: "rim", link: "column", affordance: affordance("rim", 0, 0) },
        { id: "seat", link: "seatback", affordance: affordance("seat", 0, 0.6) },
      ],
      slots: [
        { site: "seat", roles: ["seat"], capacity: 1, load: Infinity },
        { site: "rim", roles: ["grip"], capacity: 2, load: Infinity },
      ],
      effectors: [
        {
          id: "frontLeft",
          kind: "wheel",
          link: "knuckle",
          contact: {
            position: { x: 0, y: -0.3, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
          chain: ["chassis", "knuckle"],
        },
      ],
    };
  }

  /**
   * `AutoMovieEngineEntity` admits an entity of any kind, poses its links, sites
   * and effectors by one typed-joint forward kinematics, and reads a planned
   * entity for every law.
   *
   * Scenarios:
   *
   * 1. A car-like entity: a steering column (revolute about +Z) leads a front
   *    knuckle through a table coupling, a wheel spins on the knuckle (continuous
   *    about +X), a door leaf swings on a hinge (revolute about +Y) and carries a
   *    handle site 0.8 m from the hinge. Turning the door 90° moves the handle
   *    from (0.8, 1, 0) to (0, 1, -0.8) in the chassis frame, and the root's
   *    placement carries everything.
   * 2. The column at 180° turns the knuckle to the table's 20°; the wheel's contact
   *    patch, an effector on the knuckle 0.3 m below the axle, stays below it
   *    whatever the wheel's spin.
   * 3. A spherical seatback rotated by a quaternion of 30° about its flexion axis
   *    (+X) carries its point 0.6 m up to (0, 0.6 cos 30°, 0.6 sin 30°).
   * 4. Admission refuses a site on a missing link, a site whose affordance id
   *    differs, two slots on one site, a zero capacity, a broken effector chain
   *    and a part riding two links. A pose rotating a revolute link is refused.
   * 5. The reader of a plan answers root, link and site frames at film seconds, the
   *    root's analytic rate (and null elsewhere, so the engine frame
   *    differentiates a site centrally: the handle moves at the plan's 1 m/s),
   *    its cycle by name, and proves rest only through the plan's start.
   * 6. A collider tilted 30 degrees about the door's long axis intersects the middle
   *    station's front ray at its depth divided by cos 30 degrees. The hit and
   *    its outward normal follow the animated door and the placed car. A valid
   *    station beyond the panel misses, and a reader keeps its original collider
   *    extent if the author's record is edited later.
   */
  test("AutoMovieEngineEntity admits an entity of any kind, poses its links, sites and effectors by one typed-joint forward kinematics, and reads a planned entity for every law", (): void => {
    // 1. Door and handle.
    const car: IAutoMovieEntity.IPrepared<Link, Site> =
      AutoMovieEngineEntity.prepare(entity());
    const rest: IAutoMovieEntity.IPosed<Link, Site> = car.pose(pose({}));
    assert.ok(vclose(rest.sites.handle.position, { x: 0.8, y: 1, z: 0 }, 1e-12), "handle at rest");
    const open: IAutoMovieEntity.IPosed<Link, Site> = car.pose(
      pose({ door: 90 }),
    );
    assert.ok(vclose(open.sites.handle.position, { x: 0, y: 1, z: -0.8 }, 1e-12), "handle with the door at 90");
    const moved: IAutoMovieEntity.IPosed<Link, Site> = car.pose({
      ...pose({ door: 90 }),
      root: { position: { x: 10, y: 0, z: 5 }, rotation: IDENTITY },
    });
    assert.ok(vclose(moved.sites.handle.position, { x: 10, y: 1, z: 4.2 }, 1e-12), "root placement carries the sites");

    // 2. Steering coupling and the wheel's contact patch.
    const steered: IAutoMovieEntity.IPosed<Link, Site> = car.pose(
      pose({ column: 180, wheel: 1234 }),
    );
    const knuckle: IAutoMovieRigidTransform = steered.links.knuckle;
    const expected: IAutoMovieRigidTransform["rotation"] =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(20);
    assert.ok(Math.abs(
        Math.abs(
          knuckle.rotation.x * expected.x +
            knuckle.rotation.y * expected.y +
            knuckle.rotation.z * expected.z +
            knuckle.rotation.w * expected.w,
        ) - 1,
      ) < 1e-12, "knuckle follows the column by the table");
    assert.ok(vclose(
        steered.effectors.frontLeft!.position,
        below(steered.links.wheel.position, 0.3),
        1e-12,
      ), "the contact patch stays under the axle");

    // 3. A spherical joint rotated by a quaternion.
    const leaned: IAutoMovieEntity.IPosed<Link, Site> = car.pose({
      ...pose({}),
      links: {
        seatback: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
          30,
        ),
      },
    });
    assert.ok(vclose(
        leaned.sites.seat.position,
        { x: 0, y: 0.6 * Math.cos(Math.PI / 6), z: 0.6 * Math.sin(Math.PI / 6) },
        1e-9,
      ), "spherical seatback carries its point");

    // 4. Admission.
    const findings: string[] = [];
    /** Record a finding unless the task throws this very range refusal. */
    function refuses(label: string, task: () => unknown, message: string): void {
      try {
        task();
        findings.push(`${label} was admitted`);
      } catch (error: unknown) {
        // Only the admission's own refusal counts; any other error is a crash.
        if (!(error instanceof RangeError && error.message === message))
          findings.push(`${label} was refused for another reason: ${String(error)}`);
      }
    }
    for (const [label, damage, message] of [
      [
        "site on a missing link",
        (e: IAutoMovieEntity<Link, Site>): void => {
          e.sites[0]!.link = "nowhere" as Link;
        },
        "Site handle names no link nowhere",
      ],
      [
        "site affordance id differs",
        (e: IAutoMovieEntity<Link, Site>): void => {
          e.sites[0]!.affordance.id = "seat";
        },
        "Site handle carries affordance seat",
      ],
      [
        "two slots on one site",
        (e: IAutoMovieEntity<Link, Site>): void => {
          e.slots.push({ ...e.slots[0]! });
        },
        "Site seat has two slots",
      ],
      [
        "zero capacity",
        (e: IAutoMovieEntity<Link, Site>): void => {
          e.slots[0]!.capacity = 0;
        },
        "Slot seat needs a positive whole capacity",
      ],
      [
        "broken effector chain",
        (e: IAutoMovieEntity<Link, Site>): void => {
          e.effectors[0]!.chain = ["chassis", "wheel"];
        },
        "Effector frontLeft's chain ends off its link",
      ],
      [
        "part on two links",
        (e: IAutoMovieEntity<Link, Site>): void => {
          e.bodies[1]!.parts = ["body"];
        },
        "Part body rides two links",
      ],
    ] as const) {
      const damaged: IAutoMovieEntity<Link, Site> = entity();
      damage(damaged);
      refuses(label, (): unknown => AutoMovieEngineEntity.prepare(damaged), message);
    }
    refuses(
      "a rotated revolute link",
      (): unknown => car.pose({ ...pose({}), links: { door: IDENTITY } }),
      "No spherical link door to rotate",
    );
    assert.deepEqual(findings, [], "admission refusals");

    // 5. The reader of a plan.
    const cycle: IAutoMovieMotionCycle = {
      name: "stride",
      phase: (seconds: number): number => seconds % 1,
      count: (seconds: number): number => Math.floor(seconds),
      period: (): number => 1,
      footfalls: (): readonly IAutoMovieMotionCycle.IFootfall[] => [],
    };
    const plan: IAutoMovieMotionEntityPlan<Link> = {
      entity: entity(),
      start: 1,
      end: 5,
      pose: (seconds: number): IAutoMovieMotionPose<Link> => ({
        ...pose({}),
        root: {
          position: { x: Math.max(0, seconds - 1), y: 0, z: 0 },
          rotation: IDENTITY,
        },
      }),
      rate: (seconds: number): IAutoMovieMotionFrameSample | null =>
        seconds > 1
          ? {
              transform: {
                position: { x: seconds - 1, y: 0, z: 0 },
                rotation: IDENTITY,
              },
              velocity: { x: 1, y: 0, z: 0 },
              angularVelocity: ZERO,
              acceleration: ZERO,
            }
          : null,
      cycles: [cycle],
      instants: [],
    };
    const reader: IAutoMovieMotionEntityReader =
      AutoMovieEngineEntity.prepareReader(plan);
    const scope: IAutoMovieMotionEntityReader.IScope = {
      actor: "car",
      reader: (): IAutoMovieMotionEntityReader => reader,
    };
    const handleTarget = { type: "site", site: "handle" } as const;
    const handle = AutoMovieEngineMotionFrame.prepareSample(scope, handleTarget)(
      handleTarget,
    )(3);
    assert.ok(vclose(reader.root(3).position, { x: 2, y: 0, z: 0 }) &&
        vclose(reader.link("door")(3).position, { x: 2, y: 1, z: 0 }) &&
        vclose(handle.transform.position, { x: 2.8, y: 1, z: 0 }) &&
        vclose(handle.velocity, { x: 1, y: 0, z: 0 }, 1e-9) &&
        reader.rate({ type: "root" })(3) !== null &&
        reader.rate({ type: "site", site: "handle" })(3) === null &&
        reader.cycle("stride") === cycle &&
        reader.cycle("crank") === undefined &&
        reader.restsThrough(0.5) &&
        !reader.restsThrough(2), "reader frames and rates");

    // A segment runs from a link toward its only child. Branching links and
    // faces without a collider are refused.
    const knuckle3: IAutoMovieRigidTransform = reader.link("knuckle")(3);
    const segmentTarget = {
      type: "segment",
      link: "knuckle",
      share: 0.5,
    } as const;
    const segment = AutoMovieEngineMotionFrame.prepareTransform(scope, segmentTarget)(
      segmentTarget,
    )(3);
    assert.ok(vclose(segment.position, knuckle3.position), "segment along a single child");
    assert.throws(
      (): unknown => reader.segment("chassis", 0.5, undefined)(3),
      (error: unknown): boolean =>
        error instanceof RangeError &&
        /^Entity car's link chassis has \d+ children, not one to run toward$/u.test(error.message),
      "a branching link is refused",
    );
    assert.throws(
      (): unknown => reader.segment("knuckle", 0.5, "front")(3),
      (error: unknown): boolean =>
        error instanceof RangeError &&
        error.message === "Entity car reads no front collider surface on knuckle at 0.5",
      "a face without a collider is refused",
    );

    // 6. The tilted face on a posed door.
    const door: IAutoMovieEntity<Link, Site> = entity();
    door.rig.bones.push({
      bone: "doorTip",
      parent: "door",
      rest: {
        translation: { x: 1, y: 0, z: 0 },
        rotation: IDENTITY,
        scale: { x: 1, y: 1, z: 1 },
      },
      joint: { type: "fixed" },
    });
    const panel: IAutoMoviePhysicalShapeBox = {
      id: "panel",
      material: "door",
      kind: "box",
      halfExtents: { x: 0.25, y: 0.4, z: 0.2 },
      transform: {
        position: { x: 0.5, y: 0, z: 0.1 },
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
          30,
        ),
      },
    };
    door.bodies[1]!.shapes.push(panel);
    const faced: IAutoMovieMotionEntityReader = AutoMovieEngineEntity.prepareReader(
      {
        ...plan,
        entity: door,
        pose: (seconds: number): IAutoMovieMotionPose<Link> => ({
          ...pose({ door: seconds <= 1 ? 0 : 90 }),
          root: {
            position: { x: 10, y: 0, z: 20 },
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
              90,
            ),
          },
        }),
      },
    );
    // The reader's collider frame and bounds must come from one owned snapshot.
    panel.halfExtents.z = 0.5;
    panel.transform.position.z = 0.3;
    const cosine: number = Math.sqrt(3) / 2;
    const depth: number = 0.1 + 0.2 / cosine;
    const faceTarget = {
      type: "segment",
      link: "door",
      share: 0.5,
      face: "front",
    } as const;
    const readFace = AutoMovieEngineMotionFrame.prepareTransform(
      { ...scope, reader: (): IAutoMovieMotionEntityReader => faced },
      faceTarget,
    )(faceTarget);
    for (const { seconds, point, normal, along } of [
      {
        seconds: 1,
        point: { x: 10 + depth, y: 1, z: 19.5 },
        normal: { x: cosine, y: -0.5, z: 0 },
        along: { x: 0, y: 0, z: -1 },
      },
      {
        seconds: 2,
        point: { x: 9.5, y: 1, z: 20 - depth },
        normal: { x: 0, y: -0.5, z: -cosine },
        along: { x: -1, y: 0, z: 0 },
      },
    ]) {
      const frame: IAutoMovieRigidTransform = readFace(seconds);
      assert.ok(vclose(frame.position, point, 2e-5) &&
          vclose(
            AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
              x: 0,
              y: 1,
              z: 0,
            }),
            normal,
            1e-6,
          ) &&
          vclose(
            AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
              x: 0,
              y: 0,
              z: 1,
            }),
            along,
            1e-6,
          ), `tilted door face at ${seconds} s`);
    }
    assert.throws(() =>
      faced.segment("door", 0.1, "front")(2), "a station beyond the collider has no face");
  });
});
