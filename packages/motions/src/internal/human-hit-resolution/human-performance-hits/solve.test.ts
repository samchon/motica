import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieInteractionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBlast,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieMotionHumanSegment,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanPhases,
} from "../../../index";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { indexHumanPerformanceView } from "../../test/motions/indexHumanPerformanceView";
import { HumanPerformanceState } from "../../performance-state/HumanPerformanceState";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { solve } from "./solve";

const IDENTITY: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

describe("humanPerformanceHits.solve", () => {
  test("binds zero target bone projections on a no-event take with many performers", async () => {
    const { state, prepared } = await crowdFixture(8);
    assert.deepEqual(solve(state), []);
    assert.equal(prepared.length, 0);
  });

  test("binds only the struck target's region projection on a flight hit among many performers", async () => {
    const { state, prepared } = await crowdFixture(8, {
      flights: [
        {
          entry: 0,
          launch: 0.25,
          end: 0.5,
          contact: {
            point: { x: 2, y: 1.2, z: 0 },
            normal: { x: -1, y: 0, z: 0 },
            velocity: { x: 4, y: 0, z: 0 },
            offset: IDENTITY,
            outcome: "stick",
            struck: { kind: "person", subject: "actor-2", bone: "chest" },
          },
        },
        {
          entry: 1,
          launch: 0.75,
          end: 1.0,
          contact: {
            point: { x: 2, y: 1.1, z: 0 },
            normal: { x: -1, y: 0, z: 0 },
            velocity: { x: 3, y: 0, z: 0 },
            offset: IDENTITY,
            outcome: "stick",
            struck: { kind: "person", subject: "actor-2", bone: "chest" },
          },
        },
      ],
    });
    const events: readonly IAutoMovieInteractionEvent[] = solve(state);
    assert.equal(events.length, 2);
    assert.deepEqual(
      events.map(({ id, target, time }) => [id, target, time]),
      [
        ["flight:ball:0.250000", "actor-2", 0.5],
        ["flight:ball:0.750000", "actor-2", 1.0],
      ],
    );
    assert.equal(prepared.length, 1);
    assert.equal(prepared[0]!.subject, "actor-2");
    assert.equal(prepared[0]!.kind, "regions");
  });

  test("binds only the melee strike's against target once and keeps bystanders unbound", async () => {
    const { state, prepared } = await crowdFixture(8);
    const striker: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
    const target: IAutoMovieMotionHumanSegment.IPerson = state.people[5]!;
    const placed: IAutoMovieMotionHumanSegment = striker.segments[0]!;
    const weapon = {
      id: "fist",
      bone: "rightHand" as const,
      tip: { x: 0, y: 0, z: 0 },
      tail: { x: 0, y: 0, z: 0 },
      radius: 0.05,
      start: 0,
      end: 1,
      speed: 2,
    };
    const withStrike: IHumanPerformanceState = {
      ...state,
      strikes: [
        {
          subject: striker.performer.subject,
          against: target.performer.subject,
          weapon,
          segment: placed,
          time: 0.5,
          velocity: { x: 2, y: 0, z: 0 },
        },
      ],
    };
    const events: readonly IAutoMovieInteractionEvent[] = solve(withStrike);
    assert.equal(events.length, 1);
    assert.equal(events[0]!.actor, "actor-0");
    assert.equal(events[0]!.target, "actor-5");
    assert.equal(events[0]!.source, "collisionSolver");
    // Striker weapon read binds only striker's weapon bone (`rightHand`), and
    // target binds only `actor-5`'s contact projection. The 6 bystanders bind nothing.
    const targetBinds = prepared.filter(({ subject }) => subject !== "actor-0");
    assert.equal(targetBinds.length, 1);
    assert.equal(targetBinds[0]!.subject, "actor-5");
    assert.equal(targetBinds[0]!.kind, "contact");
  });

  test("binds every performer once as a wide control on a blast take and preserves event tie order", async () => {
    const blasts: readonly IAutoMovieMotionHumanBlast.IBlast[] = [
      {
        id: "b-burst",
        time: 0.5,
        point: { x: 0, y: 1, z: 0 },
        radius: 10,
        impulse: 20,
      },
      {
        id: "a-burst",
        time: 0.5,
        point: { x: 0, y: 1, z: 0 },
        radius: 10,
        impulse: 15,
      },
    ];
    const { state, prepared } = await crowdFixture(4, { blasts });
    const events: readonly IAutoMovieInteractionEvent[] = solve(state);
    assert.equal(events.length, 8);
    // Two blasts at the same instant still bind each performer only once.
    assert.equal(prepared.length, 4);
    assert.deepEqual(
      prepared.map(({ subject, kind }) => [subject, kind]),
      [
        ["actor-0", "contact"],
        ["actor-1", "contact"],
        ["actor-2", "contact"],
        ["actor-3", "contact"],
      ],
    );
    assert.deepEqual(
      events.map(({ id }) => id),
      [
        "blast:a-burst:actor-0",
        "blast:a-burst:actor-1",
        "blast:a-burst:actor-2",
        "blast:a-burst:actor-3",
        "blast:b-burst:actor-0",
        "blast:b-burst:actor-1",
        "blast:b-burst:actor-2",
        "blast:b-burst:actor-3",
      ],
    );
  });
});

interface IBindingRecord {
  readonly subject: string;
  readonly kind: "contact" | "regions" | "other";
}

interface IFlightSeed {
  readonly entry: number;
  readonly launch: number;
  readonly end: number;
  readonly contact: IAutoMovieMotionHumanPropFlight.IContact;
}

async function crowdFixture(
  count: number,
  options?: {
    readonly blasts?: readonly IAutoMovieMotionHumanBlast.IBlast[];
    readonly flights?: readonly IFlightSeed[];
  },
): Promise<{
  readonly state: IHumanPerformanceState;
  readonly prepared: IBindingRecord[];
}> {
  const body = await humanFixtureBody("m-average");
  const colliderBones: ReadonlySet<AutoMovieHumanoidBone> = new Set(
    body.colliders.bones,
  );
  const props: IAutoMovieMotionHumanProp[] =
    options?.flights === undefined
      ? []
      : [
          {
            subject: "ball",
            fixed: false,
            frame: {
              position: { x: 0, y: 1, z: 0 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            },
            points: {},
            body: { mass: 0.5, centerOfMass: null },
          },
        ];
  const stand: IAutoMovieMotionHumanPlaying = {
    name: "stand",
    params: {},
    template(context: IAutoMovieMotionHumanActionContext) {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "held", length: 1, fixed: true, event: false }],
      }));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [],
      }));
    },
  };
  const initial = new HumanPerformanceState({
    seed: "hits-solve-guard",
    performers: Array.from(
      { length: count },
      (_, index): IAutoMovieMotionHumanPerformer => ({
        subject: `actor-${index}`,
        body,
        at: { x: index * 1, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }),
    ),
    props,
    ...(options?.blasts === undefined ? {} : { blasts: options.blasts }),
    composition: AutoMovieMotionHumanChain.subject("actor-0").play(stand).node,
  });
  const prepared: IBindingRecord[] = [];
  const original = body.poseResolution;
  const people: IAutoMovieMotionHumanSegment.IPerson[] = initial.people.map(
    (person) => {
      const subject: string = person.performer.subject;
      const reading = {
        ...original,
        prepareBones(requested: readonly AutoMovieHumanoidBone[]) {
          const requestedSet = new Set(requested);
          const hasCollider = [...colliderBones].every((bone) =>
            requestedSet.has(bone),
          );
          prepared.push({
            subject,
            kind:
              requested.length === 1
                ? "other"
                : hasCollider
                  ? "contact"
                  : "regions",
          });
          return original.prepareBones(requested);
        },
      };
      return {
        ...person,
        performer: {
          ...person.performer,
          body: {
            ...body,
            get poseResolution() {
              return reading;
            },
          },
        },
      };
    },
  );
  const templateSegment: IAutoMovieMotionHumanSegment =
    initial.people[0]!.segments[0]!;
  const builtFlights: readonly IAutoMovieMotionHumanPropFlight.IFlight[] =
    options?.flights?.map(
      (seed): IAutoMovieMotionHumanPropFlight.IFlight => ({
        prop: "ball",
        launch: seed.launch,
        end: seed.end,
        source: {
          ...templateSegment,
          entry: seed.entry,
          subject: "actor-0",
        },
        published: {
          prop: "ball",
          time: seed.launch,
          point: { x: 0, y: 1.2, z: 0 },
          velocity: seed.contact.velocity,
        },
        projectile: {
          origin: { x: 0, y: 1.2, z: 0 },
          velocity: seed.contact.velocity,
          gravity: { x: 0, y: -9.81, z: 0 },
        },
        at: () => ({
          position: seed.contact.point,
          velocity: seed.contact.velocity,
        }),
        frame: () => IDENTITY,
        contact: seed.contact,
      }),
    ) ?? [];
  const patchedProps = initial.props.map((propState) =>
    options?.flights === undefined
      ? propState
      : {
          ...propState,
          flights: () => builtFlights,
        },
  );
  const state: IHumanPerformanceState = indexHumanPerformanceView({
    ...initial,
    people,
    props: patchedProps,
    hits: undefined,
  });
  return { state, prepared };
}
