import { nclose, qclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeDog, AutoMovieArchetypeQuadruped, AutoMovieArchetypeQuadrupedEntity } from "@automovie/archetypes";
import { AutoMovieEngineEntity, AutoMovieEngineFilmTolerance, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { AutoMovieQuadrupedLink, IAutoMovieEntity, IAutoMovieMotionEntityPlan, IAutoMovieMotionEntityReader, IAutoMovieMotionLegged, IAutoMovieQuaternion, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";
import { sit as quadrupedSit } from "./sit";
import { stand as quadrupedStand } from "./stand";
import { shake as quadrupedShake } from "./shake";
import { attend as quadrupedAttend } from "./attend";
import { requireArchetypeFixture } from "../../test/requireArchetypeFixture";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * A stock dog's sit, rise and standing shake through their public plans.
 *
 * Scenarios:
 *
 * 1. The three plans publish their authored endpoint seconds and posture keys.
 * 2. All four paws stay within 5 mm of their standing footprints at the
 *    sampled seconds. The haunches meet the floor within 2 mm at the seated
 *    endpoints and across the hold between sit and rise. The seated keys
 *    retain the authored tail turn.
 * 3. The displayed head turns inside the shake and returns to rest at the
 *    edges. Shuffled reads of the head reproduce the active frame without
 *    rereading fixed window inputs.
 * 4. Removing the pelvis, giving coincident endpoints or setting a zero
 *    shake rate exposes the primitive's refusal.
 * 5. The dog holds a neutral head through the attention cue, reaches the
 *    focus in place and either stays standing or settles on its haunches.
 *    A sit scheduled at the focus second preserves the time refusal.
 */
describe("legged quadruped actions", () => {
  test("a stock dog's sit, rise and standing shake through their public plans", () => {
    const dog: Extract<ReturnType<typeof AutoMovieArchetypeDog.create>, { success: true }>["value"] =
      requireArchetypeFixture(AutoMovieArchetypeDog.create({ cohort: "pet", mass: 22 }, 43));
    const entity: IAutoMovieEntity<AutoMovieQuadrupedLink> =
      AutoMovieArchetypeQuadrupedEntity.of(dog, { pelvis: true });
    const display: IAutoMovieEntity.IPrepared<AutoMovieQuadrupedLink, string> =
      AutoMovieEngineEntity.prepare(entity);
    const rest: IAutoMovieEntity.IPosed<AutoMovieQuadrupedLink, string> =
      display.pose({
        root: {
          position: { x: 0, y: 0, z: 0 },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
        links: {},
        travels: {},
      });
    const context = {
      entity,
      table: AutoMovieArchetypeQuadruped.species(dog).table,
      body: {
        withers: dog.dimensions.withersHeight!,
        hip: rest.links.leftHindFemur.position.y,
        mass: dog.properties.mass,
      },
    };
    // The seated tail tucks by 65 degrees, curled in equal shares over its
    // three caudal links.
    const CAUDAL = ["tail", "tailMiddle", "tailTip"] as const;
    const tuck: number = 65 / CAUDAL.length;
    const seatedTurns: IAutoMovieMotionLegged.IPoseKey<
      string,
      AutoMovieQuadrupedLink
    >["turns"] = { tail: [tuck, 0, 0], tailMiddle: [tuck, 0, 0], tailTip: [tuck, 0, 0] };
    const sit: IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink> = expectPlan(
      quadrupedSit({
        ...context,
        start: 0.75,
        end: 3.75,
        seatedTurns,
      }),
      { name: "stand1", time: 0.75 },
      { name: "sit2", time: 3.75 },
    );
    const stand: IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink> = expectPlan(
      quadrupedStand({
        ...context,
        start: 5.25,
        end: 8.25,
        seatedTurns,
      }),
      { name: "sit1", time: 5.25 },
      { name: "stand2", time: 8.25 },
    );
    let rateReads: number = 0;
    const window: IAutoMovieMotionLegged.IPoseShake<AutoMovieQuadrupedLink> = {
      start: 9.25,
      end: 10.25,
      links: ["head"],
      get rate(): number {
        ++rateReads;
        return 1;
      },
      amplitude: 20,
    };
    const shake: IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink> = expectPlan(
      quadrupedShake({ ...context, window }),
      { name: "stand1", time: 9.25 },
      { name: "stand2", time: 10.25 },
    );
    const preparedRateReads: number = rateReads;

    for (const [plan, times] of [
      [sit, [3.75, 0.25, 4.5, 2.25, 0.75]],
      [stand, [8.75, 6.75, 5.25, 8.25, 4.5]],
      [shake, [10.25, 9.25, 9.5]],
    ] as const) {
      for (const time of times) {
        const frame: IAutoMovieEntity.IPosed<AutoMovieQuadrupedLink, string> =
          display.pose(plan.pose(time));
        for (const paw of ["leftFore", "rightFore", "leftHind", "rightHind"] as const)
          predicate(
            `${paw} holds at ${time} in the plan starting at ${plan.start}`,
            AutoMovieEngineVector3.distance(
              frame.effectors[paw]!.position,
              rest.effectors[paw]!.position,
            ) <= AutoMovieEngineFilmTolerance.SLIP,
          );
      }
    }
    // Canid Ethogram A1 places the rear on the ground in a sit.
    const seated: IAutoMovieVector3 = haunches(sit, 3.75);
    const held: IAutoMovieVector3[] = [
      seated,
      haunches(sit, 4.5),
      haunches(stand, 4.5),
      haunches(stand, 5.25),
    ];
    predicate(
      "the seated haunches meet the floor throughout the hold",
      held.every((point: IAutoMovieVector3): boolean =>
        nclose(point.y, 0, AutoMovieEngineFilmTolerance.RIGID),
      ),
    );
    predicate(
      "the sit holds and the rise starts at the same seat",
      held.every(
        (point: IAutoMovieVector3): boolean =>
          AutoMovieEngineVector3.distance(point, seated) <=
          AutoMovieEngineFilmTolerance.SITE,
      ),
    );
    const seatedTail: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(tuck);
    for (const link of CAUDAL)
      predicate(
        `both seated keys carry the authored tail turn at ${link}`,
        qclose(sit.pose(3.75).links[link]!, seatedTail) &&
          qclose(stand.pose(5.25).links[link]!, seatedTail),
      );
    predicate(
      "the initial and final square stands lift the haunches clear of the floor",
      haunches(sit, 0.25).y > AutoMovieEngineFilmTolerance.SITE &&
        nclose(
          haunches(stand, 8.75).y,
          rest.effectors.haunches!.position.y,
          AutoMovieEngineFilmTolerance.SITE,
        ),
    );

    const reader: IAutoMovieMotionEntityReader =
      AutoMovieEngineEntity.prepareReader(shake);
    const head: (time: number) => IAutoMovieRigidTransform = reader.link("head");
    const neutral: IAutoMovieQuaternion = rest.links.head.rotation;
    const active: IAutoMovieQuaternion = head(9.5).rotation;
    predicate(
      "the head turns during the shake",
      !qclose(active, neutral),
    );
    predicate(
      "the head rests at and beyond both window edges",
      [10.75, 10.25, 8.75, 9.25].every((time: number): boolean =>
        qclose(head(time).rotation, neutral),
      ),
    );
    predicate(
      "the shuffled active read agrees",
      qclose(head(9.5).rotation, active),
    );
    equals(
      "playback keeps the fixed rate read count",
      rateReads,
      preparedRateReads,
    );

    const missingPelvis = quadrupedSit({
      ...context,
      entity: AutoMovieArchetypeQuadrupedEntity.of(dog),
      start: 0.75,
      end: 3.75,
      seatedTurns,
    });
    predicate(
      "sitting requires a pelvis effector",
      !missingPelvis.success &&
        missingPelvis.errors[0]!.axis === "entity.effectors" &&
        missingPelvis.errors[0]!.value === "pelvis",
    );
    const coincident = quadrupedStand({
      ...context,
      start: 5.25,
      end: 5.25,
      seatedTurns,
    });
    predicate(
      "the second stand key must follow the first",
      !coincident.success &&
        coincident.errors[0]!.axis === "keys[1].time" &&
        coincident.errors[0]!.value === 5.25,
    );
    const still: IAutoMovieMotionLegged.IPoseShake<AutoMovieQuadrupedLink> = {
      ...window,
      rate: 0,
    };
    const zeroRate = quadrupedShake({
      ...context,
      window: still,
    });
    predicate(
      "a shake requires a positive rate",
      !zeroRate.success && zeroRate.errors[0]!.axis === "shakes[0]" && zeroRate.errors[0]!.value === still,
    );

    const attention = {
      ...context,
      start: 12,
      cue: 13,
      focused: 14,
      turns: { head: [0, 20, 0] as const },
    };
    const rows: readonly (readonly [number | undefined, readonly string[]])[] = [
      [undefined, ["stand1", "stand2", "stand3"]],
      [17, ["stand1", "stand2", "stand3", "sit4"]],
    ];
    const aim: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 0,
      y: 1,
      z: 0,
    })(20);
    for (const [seated, cues] of rows) {
      const result: IAutoMovieMotionLegged.IPoseResult<AutoMovieQuadrupedLink> =
        quadrupedAttend({ ...attention, seated });
      if (!result.success) throw new Error(`${result.errors[0]!.axis} ${result.errors[0]!.reason}`);
      const plan: IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink> = result.value;
      equals<readonly string[]>(
        "the authored response selects the posture cues",
        plan.instants.map(({ name }): string => name),
        cues,
      );
      const end: number = seated ?? attention.focused;
      predicate(
        "the head holds through the cue and retains its turn after focus",
        plan.entity === entity &&
          nclose(plan.start, 12) &&
          nclose(plan.instants[1]!.time, 13) &&
          nclose(plan.instants[2]!.time, 14) &&
          nclose(plan.end, end) &&
          qclose(plan.pose(end + 1).links.head!, aim) &&
          qclose(plan.pose(12.5).links.head!, AutoMovieEngineQuaternion.identity()) &&
          qclose(plan.pose(13).links.head!, AutoMovieEngineQuaternion.identity()) &&
          qclose(plan.pose(14).links.head!, aim),
      );
      predicate(
        "only the seated response transfers the haunches onto ground support",
        nclose(
          haunches(plan, end).y,
          seated === undefined ? rest.effectors.haunches!.position.y : 0,
          AutoMovieEngineFilmTolerance.RIGID,
        ),
      );
    }
    const badSeat = quadrupedAttend({
      ...attention,
      seated: attention.focused,
    });
    predicate(
      "the optional seat must follow focus",
      !badSeat.success && badSeat.errors[0]!.axis === "keys[3].time" && badSeat.errors[0]!.value === 14,
    );

    function haunches(
      plan: IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink>,
      time: number,
    ): IAutoMovieVector3 {
      return display.pose(plan.pose(time)).effectors.haunches!.position;
    }
  });


  function expectPlan(
    result: IAutoMovieMotionLegged.IPoseResult<AutoMovieQuadrupedLink>,
    first: IAutoMovieMotionEntityPlan.IInstant,
    last: IAutoMovieMotionEntityPlan.IInstant,
  ): IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink> {
    if (!result.success) throw new Error(`${result.errors[0]!.axis} ${result.errors[0]!.reason}`);
    const plan: IAutoMovieMotionEntityPlan<AutoMovieQuadrupedLink> = result.value;
    equals(
      `${first.name} to ${last.name} instants`,
      plan.instants,
      [first, last],
    );
    equals(
      `${first.name} to ${last.name} bounds`,
      [plan.start, plan.end],
      [first.time, last.time],
    );
    return plan;
  }
});
