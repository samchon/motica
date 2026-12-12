import { describe, expectTypeOf, test } from "vitest";

import type { SceneBuildTypes } from "./SceneBuildTypes";

describe("SceneBuildTypes.ActionParams", () => {
  /**
   * A bound name takes its template's params alone.
   *
   * The public face template takes its named rows. The address reader
   * handles the earlier contact form before it reaches the template.
   */
  test("types a bound name by its template's params alone", () => {
    expectTypeOf<ISip>().toExtend<
      SceneBuildTypes.ActionParams<"handToFace">
    >();
    expectTypeOf<IUnknownLaw>().not.toExtend<
      SceneBuildTypes.ActionParams<"handToFace">
    >();
    expectTypeOf<ILegacyContact>().not.toExtend<
      SceneBuildTypes.ActionParams<"handToFace">
    >();
    expectTypeOf<IMissingAction>().toExtend<
      SceneBuildTypes.ActionParams<"strikeGuard">
    >();
  });

  /**
   * A variant that fixes some of its template's inputs leaves only those
   * optional.
   *
   * `kickRight` fixes `kickBall`'s foot. A kick that omits the authored
   * backswing, follow-through and return refuses at bake, so the test build
   * rejects it, and admits it once the three are given.
   */
  test("types a fixed variant by its template's other required params", () => {
    expectTypeOf<IBallOnly>().not.toExtend<
      SceneBuildTypes.ActionParams<"kickRight">
    >();
    expectTypeOf<IBallWithSwing>().toExtend<SceneBuildTypes.ActionParams<"kickRight">>();
  });
});

interface ISip {
  kind: "sip";
}

interface IUnknownLaw {
  kind: "teleport";
}

interface IMissingAction {
  duration: number;
  style: "boxing";
}

interface IBallOnly {
  ball: string;
}

interface IBallWithSwing {
  ball: string;
  backswing: number;
  followThrough: number;
  recovery: number;
}

interface ILegacyPhone {
  type: "phone";
}

interface ILegacyContact {
  contact: ILegacyPhone;
}
