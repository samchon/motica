import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { AutoMovieEngineModelValidation, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";

import { archetypeSpanObservation } from "../test/archetypes/archetypeSpanObservation";
import { siegeStructureControls } from "../test/archetypes/siegeStructureControls";
import { siegeStructureFloor } from "../test/archetypes/siegeStructureFloor";
import { siegeStructureMass } from "../test/archetypes/siegeStructureMass";
import { createSiegeEngineArchetype } from "./createSiegeEngineArchetype";
import { launchSiegeEngineArchetype } from "./launchSiegeEngineArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

test("lets the arm rise past level as far as it was cocked beyond its quarter-turn rest, energy kept", (): void => {
  for (const kind of ["trebuchet", "mangonel"] satisfies ("trebuchet" | "mangonel")[])
    for (const seed of [0, 6]) {
      const engine = requireArchetypeFixture(createSiegeEngineArchetype({ kind }, seed));
      const { reach, cocked } = engine.dimensions;
      assert.ok(reach !== undefined && cocked !== undefined, kind);
      assert.equal(reach, 180 + cocked);
    }
});

test("weighs the engine at its drawn mass", (): void => {
  for (const kind of ["trebuchet", "mangonel"] satisfies ("trebuchet" | "mangonel")[]) {
    const engine = requireArchetypeFixture(createSiegeEngineArchetype({ kind }, 2));
    const mass: number | undefined = engine.dimensions.mass;
    assert.ok(mass !== undefined, kind);
    const sum: number = Object.values(engine.masses).reduce((total: number, part: number): number => total + part, 0);
    assert.ok(Math.abs(sum - mass) <= 1e-9 * mass, kind);
  }
});

test("refuses an arm far outside its band and draws the same engine for the same seed", (): void => {
  assertArchetypeRefused(createSiegeEngineArchetype({ kind: "mangonel", armLength: 1000 }));
  assert.deepEqual(requireArchetypeFixture(createSiegeEngineArchetype({ kind: "trebuchet" }, 4)).parts, requireArchetypeFixture(createSiegeEngineArchetype({ kind: "trebuchet" }, 4)).parts);
});


describe("createSiegeEngineArchetype fittings", (): void => {
  type Engine = Extract<ReturnType<typeof createSiegeEngineArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];
  type Kind = "trebuchet" | "mangonel";
  const CASES = (["trebuchet", "mangonel"] as const).flatMap((kind) => [0, 3, 7, 12].map((seed) => ({ kind, seed, label: `${kind}/${seed}` })));

  /** The primary figures: the trebuchet's 5.85 and 1.2 m arm on a 3.15 m axle, the mangonel's 16 ft arm split 6 to 1 on a 12 ft axle. */
  function figures(kind: Kind): { long: number; short: number; height: number } {
    return kind === "trebuchet" ? { long: 5.85, short: 1.2, height: 3.15 } : { long: (16 * 0.3048 * 6) / 7, short: (16 * 0.3048) / 7, height: 12 * 0.3048 };
  }

  function part(engine: Engine, id: string): IAutoMovieModelPart {
    const found: IAutoMovieModelPart | undefined = engine.parts.find((candidate) => candidate.id === id);
    assert.ok(found !== undefined, `missing part ${id}`);
    return found;
  }

  /** A placed box part's shape and frame. */
  function box(engine: Engine, id: string) {
    const found = part(engine, id);
    assert.ok(found.geometry.type === "primitive" && found.geometry.shape.type === "box" && found.transform, `${id} is a placed box`);
    return { shape: found.geometry.shape, transform: found.transform };
  }

  /** A box face's centre along its local Y. */
  function face(engine: Engine, id: string, side: 1 | -1): IAutoMovieVector3 {
    const { shape, transform } = box(engine, id);
    return AutoMovieEngineVector3.add(transform.translation, AutoMovieEngineQuaternion.rotateVector(transform.rotation, { x: 0, y: (side * shape.height) / 2, z: 0 }));
  }

  function radius(engine: Engine, id: string): number {
    const found = part(engine, id);
    assert.ok(found.geometry.type === "primitive" && found.geometry.shape.type === "cylinder", `${id} is a cylinder`);
    return found.geometry.shape.radius;
  }

  /** Bar endpoints read from the placed primitive, never span state. */
  const ends = (engine: Engine, id: string) => archetypeSpanObservation.ends(part(engine, id));

  function near(actual: number, expected: number, label: string): void {
    assert.ok(nclose(actual, expected, 1e-9), `${label}: ${actual} expected ${expected}`);
  }

  function point(actual: IAutoMovieVector3, expected: IAutoMovieVector3, label: string): void {
    for (const axis of ["x", "y", "z"] as const) near(actual[axis], expected[axis], `${label}.${axis}`);
  }

  /** The arm's actual section: the trebuchet's bounded so its cradle corner clears the floor at its 32 degree cock. */
  function section(kind: Kind): number {
    const { long, height } = figures(kind);
    const edge: number = (32 * Math.PI) / 180;
    return kind === "trebuchet" ? Math.min(0.15, (height - long * Math.sin(edge)) / (2 * Math.cos(edge) + Math.sin(edge))) : 0.15;
  }

  test("keeps the primary arm and axle figures, the stated mass over its solids and every solid above the floor", (): void => {
    for (const { kind, seed, label } of CASES) {
      const engine = requireArchetypeFixture(createSiegeEngineArchetype({ kind }, seed));
      const { long, short, height } = figures(kind);
      near(engine.dimensions.armLength!, long, `${label} long arm`);
      near(engine.dimensions.shortArm!, short, `${label} short arm`);
      near(engine.dimensions.axleHeight!, height, `${label} axle height`);
      near(engine.body.mass, engine.dimensions.mass!, `${label} mass`);
      near(radius(engine, "arm"), section(kind), `${label} arm section`);
      const findings: string[] = [];
      siegeStructureMass(engine, label, findings);
      siegeStructureFloor(engine, label, findings);
      assert.deepEqual(findings, []);
    }
  });

  test("swings the rigid arm about the shaft between its posts, carrying both folded slings and the open cradle", (): void => {
    for (const { kind, seed, label } of CASES) {
      const engine = requireArchetypeFixture(createSiegeEngineArchetype({ kind }, seed));
      const { long, short, height } = figures(kind);
      const r: number = section(kind);
      const d = engine.dimensions;
      for (const angle of [-d.cocked!, 0, 90, d.release!, d.reach!]) {
        const posed = requireArchetypeFixture(engine.articulate({ arm: angle }));
        const at: string = `${label}/${angle}`;
        assert.ok(AutoMovieEngineModelValidation.validateModel({ model: posed }).success, `${at} admitted`);
        const turn: number = (angle * Math.PI) / 180;
        const tip: IAutoMovieVector3 = { x: 0, y: height + long * Math.sin(turn), z: long * Math.cos(turn) };
        const butt: IAutoMovieVector3 = { x: 0, y: height - short * Math.sin(turn), z: -short * Math.cos(turn) };
        const socket: IAutoMovieVector3 = { x: 0, y: tip.y + r * Math.cos(turn), z: tip.z - r * Math.sin(turn) };
        const [from, to] = ends(posed, "arm");
        point(from, butt, `${at} arm short end`);
        point(to, tip, `${at} arm long end`);
        const shaft = ends(posed, "axle");
        point(AutoMovieEngineVector3.scale(AutoMovieEngineVector3.add(shaft[0], shaft[1]), 0.5), { x: 0, y: height, z: 0 }, `${at} shaft pivot`);
        near(AutoMovieEngineVector3.distance(shaft[0], shaft[1]), d.frameWidth! + 0.25, `${at} shaft spans the posts`);
        for (const [side, sign] of [
          ["left", 1],
          ["right", -1],
        ] as const) {
          const post = box(posed, `post-${side}`);
          near(post.transform.translation.y + post.shape.height / 2, height, `${at} ${side} post height`);
          near(sign * shaft[side === "left" ? 1 : 0].x, sign * post.transform.translation.x + post.shape.width / 2, `${at} ${side} shaft on the post face`);
          const sling = ends(posed, `sling-${side}`);
          point(sling[0], { ...tip, x: sign * r }, `${at} ${side} sling on the arm`);
          point(sling[1], { ...socket, x: sign * r }, `${at} ${side} sling on the cradle`);
          near(AutoMovieEngineVector3.distance(sling[0], sling[1]), r, `${at} ${side} folded sling`);
          // Tarver's 5/8 in cord.
          near(radius(posed, `sling-${side}`), ((5 / 8) * 0.0254) / 2, `${at} ${side} rope`);
          point(face(posed, `pouch-${side}`, -1), { ...socket, x: (sign * (2 * r - box(posed, `pouch-${side}`).shape.width)) / 2 }, `${at} ${side} wall on the floor`);
        }
        point(posed.affordance("pouch").frame.translation, socket, `${at} pouch socket`);
        point(face(posed, "pouch", 1), socket, `${at} socket on the inner floor`);
        const floor = box(posed, "pouch");
        const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(floor.transform.rotation, { x: 0, y: 1, z: 0 });
        near(AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(face(posed, "pouch-back", -1), socket), normal), 0, `${at} back on the floor plane`);
        const back: number = box(posed, "pouch-back").shape.width;
        assert.ok(back > 0 && back < floor.shape.width, `${at} open cradle`);
        for (const { id, transform } of posed.parts) {
          for (const axis of ["x", "y", "z"] as const) near(transform!.scale[axis], 1, `${at} ${id} unit scale`);
          const { x, y, z, w } = transform!.rotation;
          near(Math.hypot(x, y, z, w), 1, `${at} ${id} unit quaternion`);
        }
      }
    }
  });

  test("hangs the trebuchet's counterweight plumb from the pin on the arm's short end, its pin and windlass on their controls", (): void => {
    for (const { kind, seed, label } of CASES) {
      const engine = requireArchetypeFixture(createSiegeEngineArchetype({ kind }, seed));
      const { short, height } = figures(kind);
      const d = engine.dimensions;
      for (const angle of [-d.cocked!, 0, 90, d.release!, d.reach!]) {
        const posed = requireArchetypeFixture(engine.articulate({ arm: angle }));
        const at: string = `${label}/${angle}`;
        if (kind === "trebuchet") {
          const turn: number = (angle * Math.PI) / 180;
          const butt: IAutoMovieVector3 = { x: 0, y: height - short * Math.sin(turn), z: -short * Math.cos(turn) };
          const pin = ends(posed, "counterweight-axle");
          point(AutoMovieEngineVector3.scale(AutoMovieEngineVector3.add(pin[0], pin[1]), 0.5), butt, `${at} pin on the short end`);
          const weight = box(posed, "counterweight");
          point(AutoMovieEngineVector3.add(weight.transform.translation, { x: 0, y: 0.5, z: 0 }), butt, `${at} box on its pin`);
          point(AutoMovieEngineQuaternion.rotateVector(weight.transform.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 1, z: 0 }, `${at} box plumb`);
        }
        const findings: string[] = [];
        siegeStructureControls(engine, posed, angle, at, findings);
        assert.deepEqual(findings, []);
      }
    }
  });

  test("replays every pose in any order without its outputs rewriting the source", (): void => {
    for (const { kind, seed, label } of CASES) {
      const engine = requireArchetypeFixture(createSiegeEngineArchetype({ kind }, seed));
      const original: string = JSON.stringify(engine);
      const d = engine.dimensions;
      const angles: number[] = [-d.cocked!, 0, 90, d.release!, d.reach!];
      const snapshots: string[] = angles.map((angle) => JSON.stringify(requireArchetypeFixture(engine.articulate({ arm: angle }))));
      [...angles].reverse().forEach((angle, k) => assert.equal(JSON.stringify(requireArchetypeFixture(engine.articulate({ arm: angle }))), snapshots[angles.length - 1 - k], `${label}/${angle}`));
      const state: NonNullable<ReturnType<typeof engine.span>["value"]> = requireArchetypeFixture(engine.span("sling-left"));
      const bytes: string = JSON.stringify(state);
      state.from.x += 100;
      state.length += 100;
      assert.equal(JSON.stringify(requireArchetypeFixture(engine.span("sling-left"))), bytes, `${label} span state`);
      const mutable = requireArchetypeFixture(engine.articulate({ arm: 30 }));
      const replay: string = JSON.stringify(mutable);
      part(mutable, "pouch").transform!.translation.y += 100;
      assert.equal(JSON.stringify(requireArchetypeFixture(engine.articulate({ arm: 30 }))), replay, `${label} posed output`);
      assert.equal(JSON.stringify(engine), original, `${label} source`);
    }
  });

  test("launches from the cradle at release with the long arm's tip speed, and refuses pin and arm travel past their range", (): void => {
    for (const { kind, seed, label } of CASES) {
      const engine = requireArchetypeFixture(createSiegeEngineArchetype({ kind }, seed));
      const release: number = engine.dimensions.release!;
      // An arm turning 120 degrees per second through its release.
      const shot = launchSiegeEngineArchetype(engine, 120);
      const rate: number = ((120 * Math.PI) / 180) * figures(kind).long;
      const turn: number = (release * Math.PI) / 180;
      point(shot.velocity, { x: 0, y: rate * Math.cos(turn), z: -rate * Math.sin(turn) }, `${label} velocity`);
      point(shot.origin, requireArchetypeFixture(engine.articulate({ arm: release })).affordance("pouch").frame.translation, `${label} origin`);
      assertArchetypeRefused(engine.articulate({ pin: 0.3 + 1e-6 }), {}, `${label} pin`);
      assertArchetypeRefused(engine.articulate({ arm: engine.dimensions.reach! + 1e-6 }), {}, `${label} arm`);
    }
  });
});
