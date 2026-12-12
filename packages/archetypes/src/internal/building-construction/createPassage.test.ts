import { nclose } from "@automovie/config";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineTransform, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieEnvironmentContribution,
  IAutoMovieEnvironmentModule,
  IAutoMovieSurface,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeStairs } from "../../architecture/AutoMovieArchetypeStairs";
import { createPassage } from "./createPassage";

function at(x: number, y: number, z: number): IAutoMovieTransform {
  return { ...AutoMovieEngineTransform.identity(), translation: AutoMovieEngineVector3.create(x, y, z) };
}

function context(anchors: Record<string, IAutoMovieTransform>): IAutoMovieEnvironmentModule.IContext {
  return {
    id: "site/span",
    seed: undefined,
    frame: AutoMovieEngineTransform.identity(),
    anchor: (name: string) => {
      const anchor: IAutoMovieTransform | undefined = anchors[name];
      if (anchor === undefined) throw new Error(`no anchor ${name}`);
      return { success: true, value: anchor };
    },
  };
}

function surfaces(contribution: IAutoMovieEnvironmentContribution): IAutoMovieSurface[] {
  return (contribution.spaces ?? []).flatMap((space): IAutoMovieSurface[] => space.surfaces);
}

function near(actual: IAutoMovieVector3 | null | undefined, x: number, y: number, z: number): void {
  assert.ok(
    actual !== undefined && actual !== null && nclose(actual.x, x, 1e-12) && nclose(actual.y, y, 1e-12) && nclose(actual.z, z, 1e-12),
    `${JSON.stringify(actual)} != ${JSON.stringify({ x, y, z })}`,
  );
}

describe("stairs", (): void => {
  const LANDINGS = { low: at(0, 0, 0), high: at(0, 1, 2) };

  test("cuts the rise and run into equal flat treads, top tread at the upper landing", (): void => {
    const span = requireArchetypeFixture(createPassage({ kind: "stairs", from: "low", to: "high", width: 1, steps: 4 })(context(LANDINGS)));
    assert.deepEqual(
      span.models?.map((model): string => model.id),
      ["site/span/step1", "site/span/step2", "site/span/step3", "site/span/step4"],
    );
    const treads: IAutoMovieSurface[] = surfaces(span);
    assert.deepEqual(
      treads.map((surface): string => surface.kind),
      ["platform", "platform", "platform", "platform"],
    );
    treads.forEach((tread: IAutoMovieSurface, i: number): void => {
      const y: number = (i + 1) / 4;
      near(tread.polygon[0], -0.5, y, 0.5 * i);
      near(tread.polygon[2], 0.5, y, 0.5 * (i + 1));
      assert.equal(tread.rampTo, undefined);
    });
    assert.deepEqual(span.spaces?.[0]?.walkable, treads.map((surface): string => surface.id));
  });

  test("climbs from the lower landing when declared top-down", (): void => {
    const span = requireArchetypeFixture(createPassage({ kind: "stairs", from: "high", to: "low", width: 1, steps: 2 })(context(LANDINGS)));
    const treads: IAutoMovieSurface[] = surfaces(span);
    near(treads[0]?.polygon[0], -0.5, 0.5, 0);
    near(treads[1]?.polygon[2], 0.5, 1, 2);
    assert.deepEqual(span.anchors, { from: LANDINGS.high, to: LANDINGS.low });
  });

  test("routes between the declared landings with the deck width", (): void => {
    const span = requireArchetypeFixture(createPassage({ kind: "stairs", from: "low", to: "high", width: 1.2, steps: 3 })(context(LANDINGS)));
    assert.deepEqual(span.routes, [
      { id: "site/span", waypoints: [{ x: 0, z: 0 }, { x: 0, z: 2 }], allowedFormationWidth: 1.2 },
    ]);
  });

  test("refuses fewer than two steps, more than the stair producer's limit, and level landings", (): void => {
    assert.match(reason(createPassage({ kind: "stairs", from: "low", to: "high", width: 1, steps: 1 })(context({}))), /stair flight needs 2 to/);
    assert.match(
      reason(createPassage({ kind: "stairs", from: "low", to: "high", width: 1, steps: AutoMovieArchetypeStairs.STEPS + 1 })(context({}))),
      /stair flight needs 2 to/,
    );
    const flat = createPassage({ kind: "stairs", from: "a", to: "b", width: 1, steps: 3 });
    assert.match(reason(flat(context({ a: at(0, 0, 0), b: at(0, 0, 3) }))), /requires different landing heights/);
  });
});

describe("bridge and ramp", (): void => {
  test("turns a bridge deck toward its far landing", (): void => {
    const span = requireArchetypeFixture(createPassage({ kind: "bridge", from: "a", to: "b", width: 1 })(context({ a: at(0, 1, 0), b: at(3, 1, 0) })));
    const [deck] = surfaces(span);
    assert.equal(deck?.kind, "platform");
    near(deck?.polygon[0], 0, 1, 0.5);
    near(deck?.polygon[1], 3, 1, 0.5);
    near(deck?.polygon[2], 3, 1, -0.5);
    const piece = span.set?.[0];
    near(
      piece?.rotation && AutoMovieEngineQuaternion.rotateVector(piece.rotation, { x: 0, y: 0, z: 1 }),
      1,
      0,
      0,
    );
  });

  test("slopes a ramp deck from the lower to the upper landing", (): void => {
    const span = requireArchetypeFixture(createPassage({ kind: "ramp", from: "a", to: "b", width: 1, maximumSlope: 1 / 8 })(
      context({ a: at(0, 0, 0), b: at(0, 0.5, 4) }),
    ));
    const [deck] = surfaces(span);
    assert.equal(deck?.kind, "ramp");
    near(deck?.anchor, -0.5, 0, 0);
    near(deck?.rampTo, -0.5, 0.5, 4);
  });

  test("refuses an unlevel bridge and a ramp steeper than its maximum slope", (): void => {
    const landings = context({ a: at(0, 0, 0), b: at(0, 0.5, 3.9) });
    assert.match(reason(createPassage({ kind: "bridge", from: "a", to: "b", width: 1 })(landings)), /requires level landings/);
    assert.match(
      reason(createPassage({ kind: "ramp", from: "a", to: "b", width: 1, maximumSlope: 1 / 8 })(landings)),
      /is steeper than its maximumSlope/,
    );
  });
});

describe("admission", (): void => {
  test("refuses nonpositive width, thickness, slope and headroom before placement", (): void => {
    assert.match(reason(createPassage({ kind: "bridge", from: "a", to: "b", width: 0 })(context({}))), /width and thickness must be positive/);
    assert.match(reason(createPassage({ kind: "bridge", from: "a", to: "b", width: 1, thickness: 0 })(context({}))), /width and thickness must be positive/);
    assert.match(reason(createPassage({ kind: "ramp", from: "a", to: "b", width: 1, maximumSlope: 0 })(context({}))), /maximumSlope must be a positive/);
    assert.match(reason(createPassage({ kind: "bridge", from: "a", to: "b", width: 1, clearHeight: 0 })(context({}))), /clearHeight must be positive/);
  });

  test("refuses landings at the same plan position", (): void => {
    const span = createPassage({ kind: "ramp", from: "a", to: { type: "anchor", anchor: "b" }, width: 1 });
    assert.match(reason(span(context({ a: at(1, 0, 1), b: at(1, 0.4, 1) }))), /between "a" and "b" requires horizontally separated landings/);
  });

  test("admits a normal approach to an opening and refuses an oblique one", (): void => {
    const anchors: Record<string, IAutoMovieTransform> = {
      "hall/door/clear/left": at(-0.5, 0, 0),
      "hall/door/clear/right": at(0.5, 0, 0),
      "hall/door/clear/head": at(-0.5, 2.1, 0),
      ahead: at(0, 0, 3),
      aside: at(3, 0, 3),
    };
    const ahead = requireArchetypeFixture(createPassage({ kind: "bridge", from: { opening: "hall/door" }, to: "ahead", width: 0.9 })(context(anchors)));
    near(surfaces(ahead)[0]?.anchor, -0.45, 0, 0);
    assert.match(
      reason(createPassage({ kind: "bridge", from: { opening: "hall/door" }, to: "aside", width: 0.9 })(context(anchors))),
      /must approach opening "hall\/door" perpendicular to its clear section/,
    );
  });
});

function reason(result: IAutoMovieEnvironmentModule.IResult): string {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  return result.errors[0]!.reason;
}
