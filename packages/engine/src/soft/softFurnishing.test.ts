import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  IAutoMovieSoftBodyDomain,
  IAutoMovieSoftFurnishing,
  IAutoMovieSoftFurnishingFrame,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
} from "@automovie/interface";

import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { roomEnvironment } from "../internal/test/render/roomEnvironment";
import { softFurnishing } from "../internal/test/render/softFurnishing";
import { softPanel } from "../internal/test/engine/softPanel";
import { AutoMovieEngineSoftFurnishing } from "./AutoMovieEngineSoftFurnishing";

/** A 3 x 3 curtain hung from a hook, well inside the room's convex cell, with an "open" state. */
function panel(overrides: Partial<IAutoMovieSoftBodyDomain> = {}): IAutoMovieSoftBodyDomain {
  return softPanel({
    columns: 3,
    rows: 3,
    overrides: {
      anchors: [{ id: "hook", particle: 0, position: null }],
      states: [{ id: "open", anchors: [{ anchor: "hook", position: { x: 0.5, y: 0, z: 0 } }] }],
      ...overrides,
    },
  });
}

function check(props: {
  furnishings?: IAutoMovieSoftFurnishing[];
  domains?: IAutoMovieSoftBodyDomain[];
  semantic?: boolean;
}): IAutoMovieConstraintValidation {
  return AutoMovieEngineSoftFurnishing.validateSoftFurnishings({
    environment: roomEnvironment({ semantic: props.semantic }),
    furnishings: props.furnishings ?? [softFurnishing()],
    domains: props.domains ?? [panel()],
  });
}

/** Whether no violation lands on the furnishing's containment path. */
function notAccusedOfHanging(validation: IAutoMovieConstraintValidation): boolean {
  return validation.success === false && validation.errors.every((item) => !item.path.includes("furnishings[0].domain"));
}

describe("AutoMovieEngineSoftFurnishing.validateSoftFurnishings", () => {
  it("passes a complete binding", () => {
    assert.ok(check({}).success);
  });

  it("names every broken reference and accepts a declared state", () => {
    const cases: [string, IAutoMovieConstraintValidation, string][] = [
      ["environment", check({ furnishings: [softFurnishing({ environment: "other" })] }), "furnishings[0].environment"],
      ["space", check({ furnishings: [softFurnishing({ space: "attic" })] }), "furnishings[0].space"],
      ["support", check({ furnishings: [softFurnishing({ supports: ["rail"] })] }), "furnishings[0].supports[0]"],
      ["repeated support", check({ furnishings: [softFurnishing({ supports: ["track", "track"] })] }), "furnishings[0].supports[1]"],
      ["domain", check({ furnishings: [softFurnishing({ domain: "absent" })] }), "furnishings[0].domain"],
      ["repeated domain", check({ domains: [panel(), panel()] }), "domains[1].id"],
      ["repeated furnishing", check({ furnishings: [softFurnishing(), softFurnishing()] }), "furnishings[1].id"],
      ["state", check({ furnishings: [softFurnishing({ state: "shut" })] }), "furnishings[0].state"],
      ["domain's own refusal", check({ domains: [panel({ mass: [1] })] }), "domains[0].mass"],
    ];
    for (const [name, validation, path] of cases) assert.ok(hasViolation(validation, "type", path), name);
    assert.ok(check({ furnishings: [softFurnishing({ state: "open" })] }).success);
  });

  it("checks containment only where the space has a volume and never guesses at a malformed rest", () => {
    const outside = panel({ rest: softPanel({ columns: 3, rows: 3, origin: { x: 40, y: 0, z: 0 } }).rest });
    assert.ok(hasViolation(check({ domains: [outside] }), "type", "furnishings[0].domain"));
    assert.ok(check({ domains: [outside], semantic: true }).success);
    const malformed = check({ domains: [panel({ rest: [0, 0, 0] })] });
    assert.ok(hasViolation(malformed, "type", "domains[0].rest"));
    assert.ok(notAccusedOfHanging(malformed));
  });

  it("checks the panel where it is held, not where it was drawn", () => {
    const beyond: IAutoMovieVector3 = { x: 40, y: 0, z: 0 };
    const swung = panel({ states: [{ id: "swung", anchors: [{ anchor: "hook", position: beyond }] }] });
    assert.ok(
      hasViolation(
        check({ domains: [panel({ anchors: [{ id: "hook", particle: 0, position: beyond }], states: [] })] }),
        "type",
        "furnishings[0].domain",
      ),
      "anchor beyond the wall",
    );
    assert.ok(
      hasViolation(check({ furnishings: [softFurnishing({ state: "swung" })], domains: [swung] }), "type", "furnishings[0].domain"),
      "held state beyond the wall",
    );
    assert.ok(check({ domains: [swung] }).success, "an unheld state is not applied");
    assert.ok(notAccusedOfHanging(check({ furnishings: [softFurnishing({ state: "shut" })], domains: [swung] })), "nor an undeclared one");
  });

  it("lets one furnishing draw a panel, or skips that join once it is prevalidated", () => {
    const pair = [softFurnishing(), softFurnishing({ id: "second-curtain" })];
    assert.ok(hasViolation(check({ furnishings: pair }), "type", "furnishings[0].domain"));
    assert.ok(
      check({
        furnishings: [softFurnishing(), softFurnishing({ id: "second-curtain", domain: "twin" })],
        domains: [panel(), panel({ id: "twin" })],
      }).success,
    );
    assert.ok(
      AutoMovieEngineSoftFurnishing.validateSoftFurnishings({
        environment: roomEnvironment(),
        furnishings: pair,
        domains: [panel()],
        domainOwnership: "prevalidated",
      }).success,
    );
  });
});

describe("AutoMovieEngineSoftFurnishing.validateAutoMovieSoftFurnishingDomainOwnership", () => {
  function facts(furnishings: IAutoMovieSoftFurnishing[]): [unknown, string][] {
    const validation = AutoMovieEngineSoftFurnishing.validateAutoMovieSoftFurnishingDomainOwnership(furnishings);
    return validation.success ? [] : validation.errors.map((violation) => [violation.value, violation.expected]);
  }

  it("refuses a shared domain across environments and accepts distinct ones", () => {
    const own = AutoMovieEngineSoftFurnishing.validateAutoMovieSoftFurnishingDomainOwnership;
    assert.equal(own([softFurnishing(), softFurnishing({ id: "second-curtain" })]).success, false);
    assert.equal(own([softFurnishing(), softFurnishing({ id: "second-curtain", environment: "other" })]).success, false);
    assert.ok(own([softFurnishing(), softFurnishing({ id: "second-curtain", environment: "other", domain: "other-panel" })]).success);
  });

  it("orders its findings by domain and furnishing id whatever the authoring order", () => {
    const shared: IAutoMovieSoftFurnishing[] = [
      softFurnishing({ id: "zeta", domain: "z-domain" }),
      softFurnishing({ id: "alpha", environment: "other", domain: "z-domain" }),
      softFurnishing({ id: "omega", domain: "a-domain" }),
      softFurnishing({ id: "beta", environment: "other", domain: "a-domain" }),
    ];
    const expected: [unknown, string][] = [
      ["a-domain", 'soft body domain "a-domain" is already drawn by furnishing "beta"'],
      ["z-domain", 'soft body domain "z-domain" is already drawn by furnishing "alpha"'],
    ];
    assert.deepEqual(facts(shared), expected);
    assert.deepEqual(facts([...shared].reverse()), expected);
  });
});

describe("AutoMovieEngineSoftFurnishing.prepareLowerSoftFurnishing", () => {
  function frame(furnishing: IAutoMovieSoftFurnishing, domain: IAutoMovieSoftBodyDomain): IAutoMovieSoftFurnishingFrame {
    return AutoMovieEngineSoftFurnishing.prepareLowerSoftFurnishing({ furnishing, domain })(0.5);
  }

  it("reports what it could not compute instead of drawing it", () => {
    const invalid = frame(softFurnishing(), panel({ mass: [1] }));
    assert.deepEqual([invalid.analysis.status, invalid.state, invalid.surface], ["not-run", null, null]);
    assert.notEqual(invalid.analysis.reason, null);

    const unnamed = frame(softFurnishing({ state: "shut" }), panel());
    assert.deepEqual([unnamed.analysis.status, unnamed.state], ["not-run", null]);

    const mismatched = frame(softFurnishing({ domain: "other" }), panel());
    assert.deepEqual([mismatched.analysis.status, mismatched.state, mismatched.surface], ["not-run", null, null]);
    assert.ok((mismatched.analysis.reason ?? "").includes('soft body "other"'));
  });

  it("returns the rest configuration for unsupported self-contact and for rest mode", () => {
    const unsupported = frame(softFurnishing(), panel({ selfCollision: true }));
    assert.equal(unsupported.analysis.status, "unsupported");
    assert.ok(unsupported.analysis.unsupported.includes("self-collision"));
    assert.equal(unsupported.state?.step, 0);
    assert.notEqual(unsupported.surface, null);

    const resting = frame(softFurnishing({ mode: "rest" }), panel());
    assert.deepEqual([resting.analysis.status, resting.state?.step, resting.analysis.reason], ["rest", 0, null]);
  });

  it("solves an ordinary simulated furnishing to the step of its second", () => {
    const solved = frame(softFurnishing({ state: "open" }), panel());
    assert.deepEqual(
      [solved.analysis.kind, solved.analysis.status, solved.analysis.unsupported, solved.furnishing],
      ["soft-body", "solved", [], "window-curtain"],
    );
    // 0.5 s at 1/64 s.
    assert.deepEqual([solved.state?.step, solved.state?.state, solved.surface?.step], [32, "open", 32]);
  });

  it("reports a second past the declared step budget without throwing and holds negative time at rest", () => {
    // 1000 steps of 1/64 s reach 15.625 s and no further; 16 s is step 1024.
    const lowerAt = AutoMovieEngineSoftFurnishing.prepareLowerSoftFurnishing({ furnishing: softFurnishing(), domain: panel() });
    const late = lowerAt(16);
    assert.deepEqual([late.analysis.status, late.state, late.surface], ["not-run", null, null]);
    assert.ok((late.analysis.reason ?? "").includes("step 1024"));
    assert.equal(lowerAt(15.625).state?.step, 1_000);
    assert.equal(lowerAt(-4).state?.step, 0);
  });
});
