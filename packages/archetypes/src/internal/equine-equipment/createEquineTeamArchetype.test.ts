import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { createEquineTeamArchetype } from "./createEquineTeamArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function arcLength(points: readonly IAutoMovieVector3[]): number {
  let sum: number = 0;
  for (let k: number = 1; k < points.length; ++k)
    sum += AutoMovieEngineVector3.distance(points[k - 1]!, points[k]!);
  return sum;
}

function sag(points: readonly IAutoMovieVector3[]): number {
  const from: IAutoMovieVector3 = points[0]!;
  const to: IAutoMovieVector3 = points.at(-1)!;
  const line: (ratio: number) => IAutoMovieVector3 =
    AutoMovieEngineVector3.prepareLerp(from, to);
  let most: number = 0;
  for (const [k, point] of points.entries()) {
    const chord: IAutoMovieVector3 = line(k / (points.length - 1));
    most = Math.max(most, chord.y - point.y);
  }
  return most;
}

describe("createEquineTeamArchetype", (): void => {
  const left = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "harness" }, 31));
  const right = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "harness" }, 32));
  const carriage = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "carriage" }, 33));

  test("reports each horse's undeclared gait before laying the turn", (): void => {
    const team: ReturnType<typeof createEquineTeamArchetype> = createEquineTeamArchetype([left, right], carriage, {
      hitch: "pair",
      spacing: 1.2,
      length: 3,
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 14 }],
      cruise: 1.5,
      rate: 0.8,
      gait: "pasoCorto",
      trace: 1.8,
      stop: true,
    });
    assert.ok(!team.success);
    assert.equal(team.value, null);
    assert.equal(team.errors.length, 2);
    for (const finding of team.errors) {
      assert.equal(finding.path, "$input.gait");
      assert.equal(finding.value, "pasoCorto");
      assert.equal(finding.kind, "parameter");
      assert.equal(finding.feasible?.kind, "alternatives");
    }
  });

  test("arranges a pair on opposite sides of the pole and shifts from pull to brake when stopping", (): void => {
    const team = requireArchetypeFixture(createEquineTeamArchetype([left, right], carriage, {
      hitch: "pair",
      spacing: 1.2,
      length: 3.0,
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 14 }],
      cruise: 1.5,
      rate: 0.8,
      gait: "walk",
      trace: 1.8,
      stop: true,
    }));
    assert.equal(team.places.length, 2);
    assert.ok(team.places[0]!.lateral > 0 && team.places[1]!.lateral < 0);
    assert.ok(team.brake < team.duration);
    const pulling = requireArchetypeFixture(team.at(0.5));
    assert.equal(pulling.stage, "pull");
    assert.equal(pulling.horses.length, 2);
    assert.deepEqual(pulling.breeching, [false, false]);
    const braking = requireArchetypeFixture(team.at(team.duration - 0.1));
    assert.equal(braking.stage, "brake");
    assert.deepEqual(braking.breeching, [true, true]);

    // A trace conserves its length: straight while taut during the pull, then
    // hanging on its catenary as the vehicle closes in behind the braking
    // horse — with no jump at the brake instant.
    const traces = (seconds: number): AutoMovieArchetypeRide.ILineState[] =>
      requireArchetypeFixture(team.at(seconds)).lines.filter((line) => line.id.startsWith("trace-"));
    const taut: Map<string, number> = new Map(
      traces(0.5).map((line) => {
        const chord: number = AutoMovieEngineVector3.distance(
          line.points[0]!,
          line.points.at(-1)!,
        );
        const arc: number = arcLength(line.points);
        assert.ok(
          Math.abs(arc - chord) < 1e-12,
          `trace ${line.id} not straight under draught`,
        );
        return [line.id, arc];
      }),
    );
    for (const seconds of [
      team.brake - 0.05,
      team.brake + 0.05,
      team.duration - 0.1,
    ])
      for (const line of traces(seconds)) {
        const chord: number = AutoMovieEngineVector3.distance(
          line.points[0]!,
          line.points.at(-1)!,
        );
        const arc: number = arcLength(line.points);
        assert.ok(
          arc >= chord - 1e-9,
          `trace ${line.id} shorter than its chord at ${seconds}`,
        );
        const declared: number | undefined = taut.get(line.id);
        if (declared === undefined)
          return assert.fail(`trace ${line.id} unseen under draught`);
        assert.ok(
          Math.abs(arc - declared) < 2e-3,
          `trace ${line.id} arc ${arc} off its length ${declared} at ${seconds}`,
        );
      }
    for (let sample: number = 0; sample <= 30; sample++) {
      const seconds: number = team.duration * (sample / 30);
      const posed = requireArchetypeFixture(team.at(seconds));
      for (const line of posed.lines.filter((member) => member.id.startsWith("trace-"))) {
        const declared: number | undefined = taut.get(line.id);
        assert.ok(declared !== undefined, line.id);
        assert.ok(Math.abs(arcLength(line.points) - declared) < 2e-3, `${line.id} at ${seconds}`);
        const guide = posed.lines.find((member) =>
          member.id === `draft-link-${line.id.slice("trace-".length)}`,
        );
        assert.ok(guide !== undefined, line.id);
        assert.ok(AutoMovieEngineVector3.distance(line.points.at(-1)!, guide.points.at(-1)!) <= 1e-12);
      }
    }
    let most: number = 0;
    for (let step: number = 1; step <= 10; ++step)
      for (const line of traces(team.brake + step * 0.05)) {
        const excess: number =
          arcLength(line.points) -
          AutoMovieEngineVector3.distance(
            line.points[0]!,
            line.points.at(-1)!,
          );
        most = Math.max(most, excess);
      }
    assert.ok(most > 1e-6, "no trace hangs slack behind the braking team");
    const before: AutoMovieArchetypeRide.ILineState[] = traces(
      team.brake - 0.005,
    );
    const after: AutoMovieArchetypeRide.ILineState[] = traces(
      team.brake + 0.005,
    );
    for (const [k, line] of before.entries()) {
      const other: AutoMovieArchetypeRide.ILineState | undefined = after[k];
      if (other === undefined) return assert.fail(`no trace ${k} after brake`);
      const jump: number = Math.abs(sag(line.points) - sag(other.points));
      assert.ok(
        jump < 0.03,
        `trace ${line.id}'s sag jumps ${jump} m at the brake instant`,
      );
    }
  });

  test("refuses mismatched horse count or an unharnessed horse", (): void => {
    const missingHorse = createEquineTeamArchetype([left], carriage, {
          hitch: "pair",
          spacing: 1.2,
          length: 3.0,
          start: { x: 0, z: 0, heading: 0 },
          legs: [{ kind: "straight", length: 14 }],
          cruise: 1.5,
          rate: 0.8,
          gait: "walk",
          trace: 1.8,
          stop: false,
    });
    assert.equal(missingHorse.success, false);
    assert.equal(missingHorse.value, null);
    assert.equal(missingHorse.errors[0]?.axis, "horses");
    assert.equal(missingHorse.errors[0]?.path, "$input.horses");
    const bare = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 34));
    const unharnessed = createEquineTeamArchetype([left, bare], carriage, {
          hitch: "pair",
          spacing: 1.2,
          length: 3.0,
          start: { x: 0, z: 0, heading: 0 },
          legs: [{ kind: "straight", length: 14 }],
          cruise: 1.5,
          rate: 0.8,
          gait: "walk",
          trace: 1.8,
          stop: false,
    });
    assert.equal(unharnessed.success, false);
    assert.equal(unharnessed.value, null);
    assert.equal(unharnessed.errors[0]?.axis, "horses[1]");
    assert.equal(unharnessed.errors[0]?.path, "$input.horses[1]");
  });
});
