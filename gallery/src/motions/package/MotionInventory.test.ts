import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { IAutoMovieMotionHumanRest } from "@automovie/interface";

import { MotionInventory } from "./MotionInventory";

/**
 * The type check fails here when the package exports a public action template
 * `PUBLIC_NAMES` does not name, so binding it is part of the change that
 * exports it, as CI's test build checks this file.
 */
const complete: MotionInventory.IPublicNamesComplete =
  MotionInventory.PUBLIC_NAMES;

describe("MotionInventory.templates", () => {
  /**
   * Every public action template plays under its own gallery name.
   *
   * `PUBLIC_NAMES` is typed from the package's exports, so the type check
   * fails on a public template it does not name. This case fails when an
   * internal motion or another public template takes that name instead, so
   * the name a scene writes plays the public template with its own
   * parameters.
   */
  test("binds each public template under its own name", () => {
    const wrong: string[] = [];
    for (const [owner, members] of Object.entries(complete))
      for (const [member, name] of Object.entries(
        members as Record<string, string>,
      )) {
        const expression: string = `${owner}.${member}`;
        const source: MotionInventory.ISource | undefined =
          MotionInventory.templates.get(name)?.source;
        if (source?.expression !== expression || source.public !== true)
          wrong.push(`${name}: ${source?.expression ?? "unbound"}, not ${expression}`);
      }
    assert.deepEqual(wrong, []);
  });

  /**
   * A public template's gallery name is its member name, and only a member
   * several public owners declare takes its owner as a prefix, on every one of
   * those owners, so no owner's template is hidden behind another's.
   */
  test("prefixes a member name only where several owners declare it", () => {
    const owners: Map<string, string[]> = new Map();
    for (const [owner, members] of Object.entries(MotionInventory.PUBLIC_NAMES))
      for (const member of Object.keys(members))
        owners.set(member, [...(owners.get(member) ?? []), owner]);
    const wrong: string[] = [];
    for (const [owner, members] of Object.entries(MotionInventory.PUBLIC_NAMES))
      for (const [member, name] of Object.entries(
        members as Record<string, string>,
      )) {
        const bare: string = owner.slice("AutoMovieMotionHuman".length);
        const expected: string =
          owners.get(member)!.length === 1
            ? member
            : `${bare[0]!.toLowerCase()}${bare.slice(1)}${member[0]!.toUpperCase()}${member.slice(1)}`;
        if (name !== expected) wrong.push(`${owner}.${member}: ${name}, not ${expected}`);
      }
    assert.deepEqual(wrong, []);
  });

  /**
   * A gallery stance binds a public template with its own fixed parameters
   * over the author's, and leaves the author's record unchanged.
   */
  test("binds thinking as the rest template with an authored hold and fixed hand placements", () => {
    const thinking = MotionInventory.templates.get("thinking");
    const rest = MotionInventory.templates.get("rest");
    assert.ok(thinking);
    assert.ok(rest);

    const authored = { hold: 1.5 } satisfies Pick<
      IAutoMovieMotionHumanRest.IParams,
      "hold"
    >;
    const bound = thinking.bind(authored, "thought");
    const resting = rest.bind(authored);
    assert(bound.success && resting.success);
    const playing = bound.value;

    assert.equal(playing.name, "thinking");
    assert.equal(playing.anchor, "thought");
    assert.equal(playing.template, resting.value.template);
    assert.deepEqual(playing.params, {
      hold: 1.5,
      left: "elbowSupport",
      right: "chinRest",
    } satisfies IAutoMovieMotionHumanRest.IParams);
    assert.deepEqual(authored, { hold: 1.5 });
  });
});
