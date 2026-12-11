import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanFlights } from "./admitHumanFlights";

const NONE: ReturnType<typeof prepareHumanPart> = prepareHumanPart({});
const ONE: ReturnType<typeof prepareHumanPart> = prepareHumanPart({ flights: 1 });

test("admits one flight in the base or in one part", (): void => {
  assert.equal(admitHumanFlights(ONE, [NONE]), undefined);
  assert.equal(admitHumanFlights(NONE, [NONE, ONE]), undefined);
});

test("refuses a second flight, the base's counted", (): void => {
  for (const [base, parts] of [
    [NONE, [ONE, ONE]],
    [ONE, [ONE]],
  ] as const)
    assert.partialDeepStrictEqual(admitHumanFlights(base, parts)?.finding, {
      kind: "affordance",
      axis: "flight",
    });
});
