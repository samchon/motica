import type {
  IAutoMovieCompiledShotSource,
  IAutoMovieLowerFilmSoundEvents,
  IAutoMovieMixFilmSound,
  IAutoMovieProductionSoundPlan,
  IAutoMovieShotContract,
  IAutoMovieSoundPropagationProfile,
  IAutoMovieTransform,
} from "@automovie/interface";

import { shotContractFixture } from "../shotContractFixture";

/**
 * Supply the existing propagation and sound-planning inputs without rendering a
 * predicted answer.
 *
 * Consumers run actual propagation, planning and PCM mixing; the returned
 * functions only construct their existing mutable arrangements or observe
 * resulting PCM.
 *
 * Authored speed=100 m/s, gain coefficient=0.01, loss=1 dB/m and the
 * frame/sample clocks support independent arithmetic in the units. The
 * nonzero-frame search and adjacent-sample sum are observation carriers with no
 * perceptual or full spectral guarantee.
 *
 * Optional propagation and caller edits preserve zero-distance, carried/trimmed
 * arrival, spectral twins, profile snapshots, moving endpoints, short dialogue
 * and malformed-input cases. The asserted minimal film/contract/compiled
 * shapes exercise lowering fields rather than certify complete production
 * records.
 *
 * Each call returns fresh mutable inputs and closures for portable units, with
 * no retained cache, filesystem access, audio device, decoder or new host.
 */
export function createSoundPropagationTestInputs(): ISoundPropagationTestInputs {
  const digest: string =
    "sha256:0000000000000000000000000000000000000000000000000000000000000000";

  function profile(): IAutoMovieSoundPropagationProfile {
    return {
      id: "declared-air",
      speedOfSoundMetersPerSecond: 100,
      distanceGain: { kind: "softened-inverse-square-v1", coefficient: 0.01 },
      spectral: {
        kind: "broadband-high-frequency-v1",
        absorptionDbPerMeter: 1,
      },
      segmentBoundary: "carry-across-cut",
      assumptions: ["caller supplied the effective path length"],
    };
  }

  function eventPlan(
    propagation?: IAutoMovieProductionSoundPlan["events"][number]["propagation"],
  ): IAutoMovieProductionSoundPlan {
    return {
      version: 1,
      inputFingerprint: digest,
      fps: 10,
      totalFrames: 7,
      sampleRate: 48_000,
      channels: 2,
      events: [
        {
          id: "0:shot:hit",
          shot: "shot",
          event: "hit",
          kind: "contact",
          frame: 2,
          timeSeconds: 0.2,
          emitter: { x: 4, y: 0, z: 0 },
          listener: { x: 0, y: 0, z: 0 },
          distanceMeters: 4,
          memberCount: 1,
          spreadRadiusMeters: 0,
          densityGain: 1,
          pan: 0,
          attenuation: 1,
          ...(propagation === undefined ? {} : { propagation }),
          seed: 1,
        },
      ],
      cues: [],
      dialogue: [],
    };
  }

  function firstAudibleFrame(pcm: Float32Array): number {
    const sample: number = pcm.findIndex(
      (value: number): boolean => value !== 0,
    );
    return sample < 0 ? -1 : Math.floor(sample / 2);
  }

  function adjacentEnergy(pcm: Float32Array): number {
    let total: number = 0;
    for (let index: number = 2; index < pcm.length; index += 2)
      total += Math.abs(pcm[index]! - pcm[index - 2]!);
    return total;
  }

  function transform(x: number): IAutoMovieTransform {
    return {
      translation: { x, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  function minimalFilm(
    shot: IAutoMovieLowerFilmSoundEvents.IShot = {
      contract: minimalContract(),
      compiled: minimalCompiled(),
    },
  ): IAutoMovieLowerFilmSoundEvents.IProps {
    return {
      film: "film",
      fps: 10,
      totalFrames: 20,
      entries: [{ entry: 0, shot: "shot", start: 0, played: 1, offset: 0 }],
      shots: new Map([["shot", shot]]),
    };
  }

  function planOf(
    film: Pick<IAutoMovieLowerFilmSoundEvents.IProps, "fps" | "totalFrames">,
    lowered: IAutoMovieMixFilmSound.IEvents,
  ): IAutoMovieProductionSoundPlan {
    return {
      version: 1,
      inputFingerprint: digest,
      fps: film.fps,
      totalFrames: film.totalFrames,
      sampleRate: 48_000,
      channels: 2,
      ...lowered,
      cues: [],
      dialogue: [],
    };
  }

  function minimalContract(): IAutoMovieShotContract {
    return shotContractFixture("shot", [
      {
        id: "hit",
        kind: "contact",
        window: { from: 0, to: 1 },
        subjects: ["actor"],
        predicates: [],
      },
    ]);
  }

  function minimalCompiled(): IAutoMovieCompiledShotSource {
    return {
      eventSamples: [{ id: "hit", time: 0.2 }],
      scene: {
        id: "scene",
        name: null,
        nodes: [
          {
            id: "actor",
            model: "actor-model",
            transform: transform(4),
            motion: null,
            pose: null,
          },
        ],
        cameras: [
          {
            id: "camera",
            transform: transform(0),
            fovY: 50,
            near: 0.1,
            far: 100,
            depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
          },
        ],
        lights: [],
      },
      motions: [],
      formationMotions: [],
      formationSlotMotions: [],
      effectCues: [],
      shot: {
        id: "shot",
        name: null,
        scene: "scene",
        duration: 1,
        camera: "camera",
        cameraMotion: null,
        performances: [],
        objectMotions: [],
      },
      models: [],
      formations: [],
      instanceSets: [],
      effects: [],
    };
  }

  return {
    digest,
    profile,
    eventPlan,
    firstAudibleFrame,
    adjacentEnergy,
    transform,
    minimalFilm,
    planOf,
    minimalContract,
    minimalCompiled,
  };
}

/**
 * Existing propagation inputs and partial planning carriers borrowed by
 * portable sound units.
 */
interface ISoundPropagationTestInputs {
  /** Declared identity string; this helper computes no content provenance. */
  digest: string;

  /** Fresh direct-path profile with authored speed, gain and segment choices. */
  profile: () => IAutoMovieSoundPropagationProfile;

  /** Existing 10 fps plan with one contact event at frame two. */
  eventPlan: (
    propagation?: IAutoMovieProductionSoundPlan["events"][number]["propagation"],
  ) => IAutoMovieProductionSoundPlan;

  /**
   * First stereo sample frame with a nonzero sample, or -1; no perceptual
   * hearing threshold is modeled.
   */
  firstAudibleFrame: (pcm: Float32Array) => number;

  /**
   * Sum of adjacent left-channel sample differences, a comparison proxy rather
   * than a spectral analysis.
   */
  adjacentEnergy: (pcm: Float32Array) => number;

  /** Fresh identity rotation/unit scale translated along the x axis in metres. */
  transform: (x: number) => IAutoMovieTransform;

  /**
   * A 10 fps, 20-frame film whose one entry plays the given shot, by default
   * the minimal contract and compiled shot, from second zero for one second.
   */
  minimalFilm: (
    shot?: IAutoMovieLowerFilmSoundEvents.IShot,
  ) => IAutoMovieLowerFilmSoundEvents.IProps;

  /**
   * A plan on the film's clock holding only the lowered events and their
   * propagation profile.
   */
  planOf: (
    film: Pick<IAutoMovieLowerFilmSoundEvents.IProps, "fps" | "totalFrames">,
    lowered: IAutoMovieMixFilmSound.IEvents,
  ) => IAutoMovieProductionSoundPlan;

  /** Partial shot carrier exposing the existing contact event. */
  minimalContract: () => IAutoMovieShotContract;

  /**
   * Partial compiled carrier; returning it does not prove full compiled-source
   * admission.
   */
  minimalCompiled: () => IAutoMovieCompiledShotSource;
}
