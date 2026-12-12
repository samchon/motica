import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintViolation,
  IAutoMovieValidateProfileCapabilities,
} from "@automovie/interface";

import { validateProfileCapabilities } from "./validateProfileCapabilities";

const trait = (over: object = {}): object => ({
  kind: "destructible",
  durability: 10,
  impactBody: { mass: 2, restitution: 0.3, hardness: 0.5, penetrability: 1 },
  ...over,
});

const paths = (profiles: object[]): string[] => {
  const result = validateProfileCapabilities({
    profiles,
  } as unknown as IAutoMovieValidateProfileCapabilities.IProps);
  return result.success
    ? []
    : result.errors.map((v: IAutoMovieConstraintViolation): string => v.path);
};

describe("validateProfileCapabilities", (): void => {
  test("admits named, uniquely identified profiles with bounded traits", (): void => {
    assert.deepEqual(
      paths([
        { id: "vase", name: "Vase", traits: [trait()] },
        { id: "crate", name: "Crate" },
      ]),
      [],
    );
  });

  test("refuses a blank name and a repeated profile id", (): void => {
    assert.deepEqual(
      paths([
        { id: "vase", name: "Vase" },
        { id: "vase", name: "   " },
      ]),
      ["$input.profiles[1].name", "$input.profiles[1].id"],
    );
  });

  test("refuses a repeated trait kind within one profile", (): void => {
    assert.deepEqual(paths([{ id: "vase", name: "Vase", traits: [trait(), trait()] }]), [
      "$input.profiles[0].traits[1].kind",
    ]);
  });

  test("refuses each out-of-range trait scalar at its own path", (): void => {
    const bad = trait({
      durability: 0,
      impactBody: { mass: -1, restitution: 1.5, hardness: 0, penetrability: 1.5 },
    });
    assert.deepEqual(paths([{ id: "vase", name: "Vase", traits: [bad] }]), [
      "$input.profiles[0].traits[0].durability",
      "$input.profiles[0].traits[0].impactBody.mass",
      "$input.profiles[0].traits[0].impactBody.restitution",
      "$input.profiles[0].traits[0].impactBody.hardness",
      "$input.profiles[0].traits[0].impactBody.penetrability",
    ]);
  });
});
