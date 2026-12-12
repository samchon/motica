import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieAcousticMaterial,
  IAutoMovieCompiledShotSource,
  IAutoMovieLowerFilmSoundEvents,
  IAutoMovieMixFilmSound,
  IAutoMovieModel,
  IAutoMoviePlaybackEntry,
  IAutoMovieProductionSoundEvent,
  IAutoMovieProductionSoundPlan,
  IAutoMovieRenderedProductionSound,
  IAutoMovieShotContract,
  IAutoMovieShotEventContract,
} from "@automovie/interface";

import { requireProductionSoundMix as renderProductionSound } from "../test/engine/audio/requireProductionSoundMix";
import { namedFacts } from "../test/archetypes/namedFacts";
import { createSoundPropagationTestInputs } from "../test/engine/audio/createSoundPropagationTestInputs";
import { contactFoleyFixture } from "../test/engine/contactFoleyFixture";
import { productionSoundCompiled } from "../test/engine/productionSoundCompiled";
import { productionSoundContract } from "../test/engine/productionSoundContract";
import { shotContractFixture } from "../test/engine/shotContractFixture";
import { test12ValuesClose } from "../test/engine/test12ValuesClose";
import { lowerFilmSoundEvents as prepareFilmSoundEvents } from "./lowerFilmSoundEvents";

const SAMPLE_RATE: IAutoMovieProductionSoundPlan["sampleRate"] = 48_000;

function lowerFilmSoundEvents(
  input: IAutoMovieLowerFilmSoundEvents.IProps,
): IAutoMovieMixFilmSound.IEvents {
  const prepared: ReturnType<typeof prepareFilmSoundEvents> = prepareFilmSoundEvents(input);
  assert.ok(prepared.success);
  return prepared.value;
}

function refusesLowering(read: () => ReturnType<typeof prepareFilmSoundEvents>, reason: string): boolean {
  const prepared: ReturnType<typeof prepareFilmSoundEvents> = read();
  return !prepared.success && prepared.errors.some((finding): boolean => finding.reason.includes(reason));
}

/** The 20 fps, three-second film the sound shot plays in. */
const CLOCK: Pick<IAutoMovieLowerFilmSoundEvents.IProps, "fps" | "totalFrames"> =
  { fps: 20, totalFrames: 60 };

/**
 * The film playing the sound shot through the given entries, by default one
 * entry of its first two seconds.
 */
function soundFilm(
  shot: IAutoMovieLowerFilmSoundEvents.IShot = {
    contract: productionSoundContract(),
    compiled: productionSoundCompiled(),
  },
  entries: IAutoMoviePlaybackEntry[] = [
    { entry: 0, shot: "sound-shot", start: 0, played: 2, offset: 0 },
  ],
): IAutoMovieLowerFilmSoundEvents.IProps {
  return {
    ...CLOCK,
    film: "film",
    entries,
    shots: new Map([["sound-shot", shot]]),
  };
}

/** The first lowered event of a shot event or footfall id. */
function eventOf(
  lowered: IAutoMovieMixFilmSound.IEvents,
  event: string,
): IAutoMovieProductionSoundEvent {
  return lowered.events.find(
    (candidate: IAutoMovieProductionSoundEvent): boolean =>
      candidate.event === event,
  )!;
}

function model(
  id: string,
  box: { width: number; height: number; depth: number },
  acoustic: AutoMovieAcousticMaterial | undefined,
): IAutoMovieModel {
  return {
    id: `${id}-model`,
    name: null,
    origin: "generated",
    parts: [
      {
        id: "body",
        name: null,
        geometry: { type: "primitive", shape: { type: "box", ...box } },
        material: "surface",
        attachedBone: null,
        transform: null,
      },
    ],
    skeleton: null,
    body: null,
    materials: [],
    asset: null,
    ...(acoustic === undefined ? {} : { acoustic }),
  };
}

function participant(
  material: AutoMovieAcousticMaterial,
  sizeMeters: number,
): IAutoMovieProductionSoundEvent.IContactParticipant {
  return { subject: material, material, sizeMeters };
}

function render(
  participants:
    | IAutoMovieProductionSoundEvent.IContactParticipant[]
    | undefined,
  impactSpeed: number,
): Float32Array {
  return renderProductionSound({
    plan: {
      version: 1,
      inputFingerprint: createSoundPropagationTestInputs().digest,
      fps: 10,
      totalFrames: 30,
      sampleRate: SAMPLE_RATE,
      channels: 2,
      events: [
        {
          id: "0:shot:hit",
          shot: "shot",
          event: "hit",
          kind: "contact",
          frame: 0,
          timeSeconds: 0,
          emitter: { x: 0, y: 0, z: -1 },
          listener: { x: 0, y: 0, z: 0 },
          distanceMeters: 1,
          memberCount: 1,
          spreadRadiusMeters: 0,
          densityGain: 1,
          pan: 0,
          attenuation: 1,
          ...(participants === undefined
            ? {}
            : { contact: { participants, impactSpeed } }),
          seed: 1,
        },
      ],
      cues: [],
      dialogue: [],
    },
  }).pcm;
}

function left(pcm: Float32Array): Float32Array {
  return pcm.filter(
    (_value: number, index: number): boolean => index % 2 === 0,
  );
}

function glassFundamental(sizeMeters: number): number {
  return (
    (4.730041 * 4.730041 * Math.sqrt(70e9 / 2500) * 0.05) /
    (2 * Math.PI * Math.sqrt(12) * sizeMeters)
  );
}

function magnitude(samples: Float32Array, hz: number): number {
  let real: number = 0;
  let imaginary: number = 0;
  for (let index: number = 0; index < SAMPLE_RATE * 0.05; ++index) {
    const phase: number = (2 * Math.PI * hz * index) / SAMPLE_RATE;
    real += samples[index]! * Math.cos(phase);
    imaginary -= samples[index]! * Math.sin(phase);
  }
  return Math.hypot(real, imaginary);
}

function tailEnergy(samples: Float32Array): number {
  let total: number = 0;
  for (
    let index: number = SAMPLE_RATE * 0.25;
    index < SAMPLE_RATE * 0.5;
    ++index
  )
    total += samples[index]! * samples[index]!;
  return total;
}

describe("lowerFilmSoundEvents", (): void => {
  test("semantic events deterministically become spatial events on the film's frames and mix event aligned", (): void => {
    const lowered: IAutoMovieMixFilmSound.IEvents = lowerFilmSoundEvents(
      soundFilm(),
    );
    assert.ok(lowered.events.length === 6 &&
        lowered.events.every(
          (event: IAutoMovieProductionSoundEvent): boolean =>
            event.frame === Math.round(event.timeSeconds * CLOCK.fps),
        ) &&
        lowered.events.every(
          (event: IAutoMovieProductionSoundEvent): boolean =>
            event.attenuation > 0,
        ) &&
        lowered.events.every(
          (event: IAutoMovieProductionSoundEvent): boolean =>
            event.attenuation <= 1,
        ), "the event past the entry's end is omitted while every audible event stays frame-bound");
    assert.ok(lowered.events.some(
        (event: IAutoMovieProductionSoundEvent): boolean => event.pan > 0,
      ) &&
        lowered.events.some(
          (event: IAutoMovieProductionSoundEvent): boolean => event.pan < 0,
        ) &&
        lowered.events.some((event: IAutoMovieProductionSoundEvent): boolean =>
          nclose(event.pan, 0, 0),
        ), "camera-relative emitters cover nodes, formations and instance sets");
    const formationEvents: IAutoMovieProductionSoundEvent[] = lowered.events.filter(
      (event: IAutoMovieProductionSoundEvent): boolean =>
        event.event === "arrival" || event.event === "reveal",
    );
    assert.ok(formationEvents[0] !== undefined &&
        nclose(formationEvents[0].emitter.x, -1.75, 0) &&
        formationEvents[1] !== undefined &&
        nclose(formationEvents[1].emitter.x, 2, 0), "formation emitters sample compact motion at each event time");
    assert.deepEqual(lowerFilmSoundEvents(soundFilm()), lowered, "lowering the same film again gives the same events");

    const plan: IAutoMovieProductionSoundPlan =
      createSoundPropagationTestInputs().planOf(CLOCK, lowered);
    const first: IAutoMovieRenderedProductionSound = renderProductionSound({
      plan,
    });
    assert.ok(first.analysis.sampleFrames === 144_000 &&
        first.analysis.samplePeak > 0 &&
        first.analysis.samplePeak <= 0.95 &&
        first.analysis.clippingSamples === 0 &&
        first.analysis.eventAlignment.length === lowered.events.length &&
        first.analysis.eventAlignment.every(
          (event: {
            id: string;
            expectedSeconds: number;
            peakSeconds: number;
            errorFrames: number;
            passed: boolean;
          }): boolean => event.passed,
        ), "mixed events are exact-runtime, audible, unclipped and event aligned");
    assert.ok(nclose(first.analysis.runtimeSeconds, 3, 0), "the mixed runtime is exactly three seconds");
    const silence: IAutoMovieRenderedProductionSound = renderProductionSound({
      plan: { ...plan, events: [] },
    });
    assert.ok(silence.analysis.integratedLoudness === null &&
        nclose(silence.analysis.samplePeak, 0, 0) &&
        nclose(silence.analysis.longestSilenceSeconds, 3, 0), "an empty plan remains exact-runtime measurable silence");
  });

  test("every entry that plays an occurrence's frame places its own copy, and a trim omits it", (): void => {
    // Twenty frames per second. The first entry plays shot frames 0 to 4, the
    // second 4 to 14 from film frame 4, and the third shot frames 2 to 48 from
    // film frame 14. The contact at shot second 0.2 (frame 4) is trimmed from
    // the first and plays at film frames 4 and 16.
    const entries: IAutoMoviePlaybackEntry[] = [
      { entry: 0, shot: "sound-shot", start: 0, played: 0.2, offset: 0 },
      { entry: 1, shot: "sound-shot", start: 0.2, played: 0.5, offset: 0.2 },
      { entry: 2, shot: "sound-shot", start: 0.7, played: 2.3, offset: 0.1 },
    ];
    const lowered: IAutoMovieMixFilmSound.IEvents = lowerFilmSoundEvents(
      soundFilm(undefined, entries),
    );
    const contacts: IAutoMovieProductionSoundEvent[] = lowered.events.filter(
      (event: IAutoMovieProductionSoundEvent): boolean =>
        event.event === "contact",
    );
    assert.deepEqual(contacts.map(
        (event: IAutoMovieProductionSoundEvent): [string, number] => [
          event.id,
          event.frame,
        ],
      ), [
        ["1:sound-shot:contact", 4],
        ["2:sound-shot:contact", 16],
      ], "the contact plays once in each entry that plays its frame");
    const [second, third] = contacts as [
      IAutoMovieProductionSoundEvent,
      IAutoMovieProductionSoundEvent,
    ];
    assert.ok(second.seed !== third.seed &&
        second.emitter !== third.emitter, "each placement has its own seed and records");
    assert.deepEqual({ ...third, id: second.id, frame: second.frame, timeSeconds: second.timeSeconds, seed: second.seed }, second, "both placements share the occurrence's shot-local sample");
    assert.ok(lowered.events.every(
        (event: IAutoMovieProductionSoundEvent): boolean =>
          event.event !== "trimmed",
      ), "an occurrence past every entry's frames is omitted");
  });

  test("a trim offset and half-speed playback place each event at its output frame", (): void => {
    // The entry starts at film second 0.5 and plays shot second 0.4 onward at
    // half speed for one film second, so shot second t sounds at film second
    // 0.5 + 2 (t - 0.4), on frames 10 to 30.
    const lowered: IAutoMovieMixFilmSound.IEvents = lowerFilmSoundEvents(
      soundFilm(undefined, [
        {
          entry: 0,
          shot: "sound-shot",
          start: 0.5,
          played: 1,
          offset: 0.4,
          playbackRate: 0.5,
        },
      ]),
    );
    assert.deepEqual(lowered.events.map(
        (event: IAutoMovieProductionSoundEvent): [string, number] => [
          event.event,
          event.frame,
        ],
      ), [
        ["arrival", 12],
        ["impact", 22],
      ], "shot seconds 0.45 and 0.7 sound at film frames 12 and 22, and the others fall outside the entry");
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Checks an out-of-film entry and an entry that outlasts the film.
   * @evidence contracts/development/testing.md#behavioral-verification Uses the normal sound lowering route with an actual shot and a finite film clock.
   * @evidence contracts/development/testing.md#independent-expectations Both entries extend past the last frame. Only the entry already sounding at frame zero contributes, and its placements equal those of an entry ending at the film boundary.
   */
  test("clips oversized playback spans at the film boundary before finding frame indices", (): void => {
    const throughEnd: IAutoMoviePlaybackEntry = {
      entry: 0,
      shot: "sound-shot",
      start: 0,
      played: CLOCK.totalFrames / CLOCK.fps,
      offset: 0,
    };
    const bounded: IAutoMovieMixFilmSound.IEvents = lowerFilmSoundEvents(
      soundFilm(undefined, [throughEnd]),
    );
    assert.ok(bounded.events.length > 0);
    const oversized: IAutoMovieMixFilmSound.IEvents = lowerFilmSoundEvents(
      soundFilm(undefined, [
        { ...throughEnd, played: Number.MAX_VALUE },
        { ...throughEnd, entry: 1, start: Number.MAX_VALUE },
      ]),
    );
    assert.deepEqual(oversized, bounded);
  });

  test("lowering refuses an undeclared shot, a malformed clock and missing or inconsistent compiled evidence", (): void => {
    const source: IAutoMovieCompiledShotSource = productionSoundCompiled();
    assert.deepEqual(namedFacts([
        [
          "refusedUndeclaredShot",
          (): boolean =>
            refusesLowering(
              () =>
                prepareFilmSoundEvents({ ...soundFilm(), shots: new Map() }),
              'plays shot "sound-shot", which its sound lowering does not declare',
            ),
        ],
        [
          "refusedFps",
          (): boolean =>
            refusesLowering(
              () => prepareFilmSoundEvents({ ...soundFilm(), fps: 0 }),
              "positive fps",
            ),
        ],
        [
          "refusedFrameCount",
          (): boolean =>
            refusesLowering(
              () => prepareFilmSoundEvents({ ...soundFilm(), totalFrames: 1.5 }),
              "whole frame count",
            ),
        ],
        [
          "refusedCamera",
          (): boolean =>
            refusesLowering(
              () =>
                prepareFilmSoundEvents(
                  soundFilm({
                    contract: productionSoundContract(),
                    compiled: {
                      ...source,
                      scene: { ...source.scene, cameras: [] },
                    },
                  }),
                ),
              "cannot find",
            ),
        ],
        [
          "refusedUndeclaredEvent",
          (): boolean =>
            refusesLowering(
              () =>
                prepareFilmSoundEvents(
                  soundFilm({
                    contract: { ...productionSoundContract(), events: [] },
                    compiled: source,
                  }),
                ),
              "sampled undeclared",
            ),
        ],
        [
          "refusedSubject",
          (): boolean =>
            refusesLowering(
              () =>
                prepareFilmSoundEvents(
                  soundFilm({
                    contract: {
                      ...productionSoundContract(),
                      events: productionSoundContract().events.map(
                        (
                          event: IAutoMovieShotEventContract,
                        ): IAutoMovieShotEventContract => ({
                          ...event,
                          subjects: ["missing"],
                        }),
                      ),
                    },
                    compiled: source,
                  }),
                ),
              "no spatially resolved subject",
            ),
        ],
      ]), {
        refusedUndeclaredShot: true,
        refusedFps: true,
        refusedFrameCount: true,
        refusedCamera: true,
        refusedUndeclaredEvent: true,
        refusedSubject: true,
      }, "sound lowering refuses missing and inconsistent inputs");
  });

  test("retains a played shot's realized sounds and locates an independently missing shot", (): void => {
    const input: IAutoMovieLowerFilmSoundEvents.IProps = soundFilm();
    const prepared: ReturnType<typeof prepareFilmSoundEvents> = prepareFilmSoundEvents({
      ...input,
      entries: [...input.entries, { entry: 1, shot: "missing", start: 2, played: 1, offset: 0 }],
    });
    assert.equal(prepared.success, false);
    assert.equal(prepared.errors[0]?.path, '$input.shots["missing"]');
    assert.deepEqual(prepared.value, lowerFilmSoundEvents(input));
  });

  test("a contact's foley follows from what touched what, how large each body is and how fast they met", (): void => {
    const { landing, node } = contactFoleyFixture;
    const base: IAutoMovieCompiledShotSource = productionSoundCompiled();
    const compiled: IAutoMovieCompiledShotSource = {
      ...base,
      eventSamples: [
        { id: "set-down", time: 0.5 },
        { id: "bump", time: 0.75 },
        { id: "arrive", time: 1 },
      ],
      scene: {
        ...base.scene,
        nodes: [
          node("cup", { x: 0, y: 1, z: -3 }, 1),
          node("table", { x: 0, y: 0, z: -3 }, 1),
          node("crate", { x: 1, y: 0, z: -3 }, 2),
        ],
      },
      models: [
        model("cup", { width: 0.06, height: 0.1, depth: 0.06 }, "glass"),
        model("table", { width: 1.2, height: 0.75, depth: 0.6 }, "wood"),
        model("crate", { width: 0.5, height: 0.4, depth: 0.3 }, undefined),
      ],
      shot: {
        ...base.shot,
        objectMotions: [
          {
            id: "cup-down",
            name: null,
            duration: 1,
            loop: "none",
            tracks: [
              {
                channel: { kind: "node", node: "cup", path: "translation" },
                times: [0, 0.5],
                values: [0, 1, -3, 0, 0, -3],
                interpolation: "linear",
              },
            ],
          },
        ],
      },
    };
    const contract: IAutoMovieShotContract = shotContractFixture("sound-shot", [
      {
        id: "set-down",
        kind: "contact",
        window: { from: 0.4, to: 0.6 },
        subjects: ["cup", "table"],
        predicates: [],
      },
      {
        id: "bump",
        kind: "contact",
        window: { from: 0.7, to: 0.8 },
        subjects: ["crate"],
        predicates: [],
      },
      {
        id: "arrive",
        kind: "arrival",
        window: { from: 0.9, to: 1.1 },
        subjects: ["table"],
        predicates: [],
      },
    ]);
    const lowered: IAutoMovieMixFilmSound.IEvents = lowerFilmSoundEvents(
      soundFilm({ contract, compiled }),
    );
    const setDown: IAutoMovieProductionSoundEvent.IContact | undefined = eventOf(
      lowered,
      "set-down",
    ).contact;
    assert.ok(setDown !== undefined &&
        setDown.participants.length === 2 &&
        setDown.participants[0]!.subject === "cup" &&
        setDown.participants[0]!.material === "glass" &&
        nclose(setDown.participants[0]!.sizeMeters, 0.1, 1e-9) &&
        setDown.participants[1]!.subject === "table" &&
        setDown.participants[1]!.material === "wood" &&
        nclose(setDown.participants[1]!.sizeMeters, 1.2, 1e-9) &&
        nclose(setDown.impactSpeed, 2, 1e-6), "the struck pair keeps its classes, sizes and approach speed");
    const bump: IAutoMovieProductionSoundEvent.IContact | undefined = eventOf(
      lowered,
      "bump",
    ).contact;
    assert.ok(bump !== undefined &&
        bump.participants.length === 1 &&
        bump.participants[0]!.material === "soft" &&
        nclose(bump.participants[0]!.sizeMeters, 1, 1e-9) &&
        bump.impactSpeed === 1 &&
        eventOf(lowered, "arrive").contact === undefined, "an unclassed still body is soft at its scaled size and the unit speed");

    const slow: Float32Array = left(
      render([participant("glass", 0.1), participant("wood", 1.2)], 1),
    );
    const fast: Float32Array = left(
      render([participant("glass", 0.1), participant("wood", 1.2)], 2),
    );
    assert.ok(slow.some((value: number): boolean => value !== 0) &&
        slow.every((value: number, index: number): boolean =>
          nclose(fast[index]!, 2 * value, 1e-6),
        ), "amplitude is linear in impact speed");

    const whole: Float32Array = left(render([participant("glass", 0.1)], 1));
    const half: Float32Array = left(render([participant("glass", 0.05)], 1));
    const low: number = glassFundamental(0.1);
    const high: number = glassFundamental(0.05);
    assert.ok(nclose(high, 2 * low, 1e-9) &&
        magnitude(whole, low) > magnitude(whole, high) &&
        magnitude(half, high) > magnitude(half, low), "half the size rings an octave higher");

    const metal: Float32Array = left(render([participant("metal", 0.3)], 1));
    const wood: Float32Array = left(render([participant("wood", 0.3)], 1));
    assert.ok(tailEnergy(metal) > 100 * tailEnergy(wood), "metal rings on after wood of the same size has died away");

    const bare: Float32Array = left(render(undefined, 1));
    const replay: Float32Array = left(render(undefined, 1));
    const explicit: Float32Array = left(render([participant("soft", 0.3)], 1));
    assert.ok(bare.some((value: number): boolean => value !== 0) &&
        bare.every(
          (value: number, index: number): boolean =>
            value === replay[index] && value === explicit[index],
        ), "a contact stored without quantities plays the defined soft default");

    const recorded: IAutoMovieMixFilmSound.IEvents = lowerFilmSoundEvents(
      soundFilm({
        contract,
        compiled: {
          ...compiled,
          shot: {
            ...compiled.shot,
            events: [
              landing("early", 0.2, { x: 0, y: -9, z: 0 }),
              landing("landing", 0.5, { x: 0, y: -4, z: 3 }),
            ],
          },
        },
      }),
    );
    assert.ok(nclose(eventOf(recorded, "set-down").contact!.impactSpeed, 5, 1e-12), "a recorded landing velocity outranks the baked path");
  });

  // deriveProductionSoundContact.test.ts counts the earlier-pose samples on
  // the sampler itself; this case checks the lowered speeds.
  test("a recorded impact reads the earlier pose only when a participant needs it", (): void => {
    const { landing, node } = contactFoleyFixture;
    const base: IAutoMovieCompiledShotSource = productionSoundCompiled();
    const compiled: IAutoMovieCompiledShotSource = {
      ...base,
      eventSamples: [{ id: "set-down", time: 0.5 }],
      scene: {
        ...base.scene,
        nodes: [
          node("cup", { x: 0.5, y: 0, z: -3 }, 1),
          node("table", { x: 0, y: 0, z: -3 }, 1),
        ],
      },
      shot: {
        ...base.shot,
        objectMotions: [
          {
            id: "contact-placement",
            name: null,
            duration: 1,
            loop: "none",
            tracks: [
              {
                channel: { kind: "node", node: "cup", path: "translation" },
                times: [0],
                values: [0.5, 0, -3],
                interpolation: "step",
              },
              {
                channel: { kind: "node", node: "table", path: "translation" },
                times: [0, 1],
                values: [0, 0, -3, 1, 0, -3],
                interpolation: "linear",
              },
            ],
          },
        ],
        events: [landing("recorded", 0.5, { x: 5, y: 0, z: 0 })],
      },
    };
    function lowerContact(
      subjects: string[],
    ): IAutoMovieProductionSoundEvent.IContact {
      return eventOf(
        lowerFilmSoundEvents(
          soundFilm({
            contract: shotContractFixture(compiled.shot.id, [
              {
                id: "set-down",
                kind: "contact",
                window: { from: 0.4, to: 0.6 },
                subjects,
                predicates: [],
              },
            ]),
            compiled,
          }),
        ),
        "set-down",
      ).contact!;
    }

    const lone: IAutoMovieProductionSoundEvent.IContact = lowerContact(["cup"]);
    assert.ok(nclose(lone.impactSpeed, 5, 1e-9), "recorded speed against the world");

    const pair: IAutoMovieProductionSoundEvent.IContact = lowerContact([
      "cup",
      "table",
    ]);
    assert.ok(nclose(pair.impactSpeed, 4, 1e-9), "relative speed against the moving table");
  });

  test("lowering retains equal sort keys and resolves a static formation aggregate without inventing a motion list", (): void => {
    const {
      minimalFilm,
      minimalContract,
      minimalCompiled,
    }: ReturnType<typeof createSoundPropagationTestInputs> =
      createSoundPropagationTestInputs();

    const duplicatedSampleCompiled: ReturnType<typeof minimalCompiled> =
      minimalCompiled();

    duplicatedSampleCompiled.eventSamples = [
      duplicatedSampleCompiled.eventSamples[0]!,
      { ...duplicatedSampleCompiled.eventSamples[0]! },
    ];

    assert.deepEqual({
        equalSortKeysRetained: lowerFilmSoundEvents(
          minimalFilm({
            contract: minimalContract(),
            compiled: duplicatedSampleCompiled,
          }),
        ).events.length,
      }, {
        equalSortKeysRetained: 2,
      }, "equal sort keys retain both authored event samples");

    const crowdCompiled: ReturnType<typeof minimalCompiled> = minimalCompiled();

    crowdCompiled.scene.nodes = [];

    crowdCompiled.formations = [
      {
        id: "crowd",
        centroid: { x: 2, y: 0, z: 0 },
        anchor: { x: 2, y: 0, z: 0 },
        count: 2,
        facingDeg: 0,
        bounds: {
          min: { x: 1, y: 0, z: 0 },
          max: { x: 3, y: 0, z: 0 },
        },
      },
    ] as IAutoMovieCompiledShotSource["formations"];

    delete (crowdCompiled as { formationMotions?: unknown }).formationMotions;

    const crowdContract: ReturnType<typeof minimalContract> = minimalContract();

    crowdContract.events[0]!.subjects = ["crowd"];

    assert.deepEqual(lowerFilmSoundEvents(
        minimalFilm({ contract: crowdContract, compiled: crowdCompiled }),
      ).events[0]!.memberCount, 2, "a static formation remains a resolved aggregate when no motion list exists");
  });

  test("lowering snapshots the selected profile and samples both emitter and listener at the event's actual story time", (): void => {
    const {
      profile,
      minimalFilm,
      minimalContract,
      minimalCompiled,
    }: ReturnType<typeof createSoundPropagationTestInputs> =
      createSoundPropagationTestInputs();

    const selectedProfile: ReturnType<typeof profile> = profile();

    const moving: ReturnType<typeof minimalCompiled> = minimalCompiled();

    moving.shot.objectMotions = [
      {
        id: "actor-motion",
        name: null,
        duration: 1,
        loop: "none",
        tracks: [
          {
            channel: { kind: "node", node: "actor", path: "translation" },
            times: [0, 1],
            values: [4, 0, 0, 14, 0, 0],
            interpolation: "linear",
          },
        ],
      },
    ];

    moving.shot.cameraMotion = {
      id: "camera-motion",
      name: null,
      duration: 1,
      loop: "none",
      tracks: [
        {
          channel: { kind: "node", node: "camera", path: "translation" },
          times: [0, 1],
          values: [0, 0, 0, 5, 0, 0],
          interpolation: "linear",
        },
      ],
    };

    const lowered: IAutoMovieMixFilmSound.IEvents = lowerFilmSoundEvents({
      ...minimalFilm({ contract: minimalContract(), compiled: moving }),
      propagationProfile: selectedProfile,
    });

    selectedProfile.assumptions[0] = "mutated";

    assert.deepEqual({
        event: lowered.events[0]!.propagation?.profile,
        assumption: lowered.propagationProfile?.assumptions[0],
      }, {
        event: "declared-air",
        assumption: "caller supplied the effective path length",
      }, "lowering derives the event receipt and snapshots the selected profile");

    const movingEvent = lowered.events[0]!;
    assert.ok(test12ValuesClose(
        {
          emitterX: movingEvent.emitter.x,
          listenerX: movingEvent.listener.x,
          distance: movingEvent.distanceMeters,
          arrival: movingEvent.propagation?.arrivalFrame,
        },
        { emitterX: 6, listenerX: 1, distance: 5, arrival: 3 },
      ), "event-time motion samples both the emitter and listener before propagation");
  });
});
