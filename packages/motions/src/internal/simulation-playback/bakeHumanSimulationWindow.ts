import {
  AutoMovieEngineGravity,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysicalSimulation,
  AutoMovieEnginePhysicsCache,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanSimulationWindow,
  IAutoMoviePerformanceMode,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPerformanceInstant } from "../performance-layers/readHumanPerformanceInstant";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { IHumanSimulatedPerformer } from "./IHumanSimulatedPerformer";
import type { IHumanSimulationMember } from "./IHumanSimulationMember";
import type { IHumanSimulationReading } from "./IHumanSimulationReading";
import { FLOOR } from "./bake-human-simulation-window/FLOOR";
import type { IBoundPerformer } from "./bake-human-simulation-window/IBoundPerformer";
import { RATE } from "./bake-human-simulation-window/RATE";
import { falls } from "./bake-human-simulation-window/falls";
import { refusal } from "./bake-human-simulation-window/refusal";
import type { IClock as IBindHumanSimulationGripsClock } from "./bind-human-simulation-grips/IClock";
import type { IGrip as IBindHumanSimulationGripsGrip } from "./bind-human-simulation-grips/IGrip";
import { bindHumanSimulationGrips } from "./bindHumanSimulationGrips";
import type { IResult as IPlaceHumanSimulationCollidersResult } from "./place-human-simulation-colliders/IResult";
import { prepareSites as prepareHumanSimulationImpulseSites } from "./place-human-simulation-impulses/prepareSites";
import { placeHumanSimulationColliders } from "./placeHumanSimulationColliders";
import { placeHumanSimulationImpulses } from "./placeHumanSimulationImpulses";
import { HANDOFF as PLAN_HUMAN_SIMULATION_BODY_HANDOFF } from "./plan-human-simulation-body/HANDOFF";
import { planHumanSimulationBody } from "./planHumanSimulationBody";
import { prepareHumanSimulationGripGroups } from "./prepareHumanSimulationGripGroups";
import { prepareReadHumanSimulatedPose } from "./prepareReadHumanSimulatedPose";
import type { IBox as IReachHumanSimulationBox } from "./reach-human-simulation/IBox";
import { reachHumanSimulation } from "./reachHumanSimulation";
import { sampleHumanSimulationTargets } from "./sampleHumanSimulationTargets";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Admit a film window before sampling targets and preparing its physical solve. */
export async function bakeHumanSimulationWindow(
  performance: IAutoMovieMotionHumanPerformance.IView,
  state: IHumanPerformanceState,
  window: IAutoMovieMotionHumanSimulationWindow,
  mode: IAutoMoviePerformanceMode,
): Promise<IAutoMovieResult<IHumanSimulationReading, IAutoMovieMotionError | IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError, IHumanSimulationReading | null>> {
  const count: number = Math.round((window.end - window.start) * RATE);
  const duration: number = count / RATE;
  const windowEnd: number = window.start + duration;
  if (
    window.start < 0 ||
    count < 1 ||
    windowEnd > performance.end + 1e-9 ||
    duration * RATE !== count
  )
    return {
      success: false,
      value: null,
      errors: [refusal(
        "window",
        window,
        `a window must lie within the film's ${performance.end} s and last at least one ${RATE} Hz interval`,
      )],
    };
  const available: readonly string[] = performance.performers.map(
    ({ subject }: IAutoMovieMotionHumanPerformer): string => subject,
  );
  const subjects: readonly string[] = window.subjects ?? available;
  const errors: IAutoMovieMotionError[] = [];
  if (window.subjects !== undefined) {
    const known: ReadonlySet<string> = new Set(available);
    for (const subject of subjects)
      if (!known.has(subject))
        errors.push(toHumanMotionError({
          kind: "parameter",
          axis: "window.subjects",
          value: subject,
          feasible: { kind: "alternatives", values: available },
          reason: `the simulation window names an unknown performer ${subject}`,
          fix: "choose a performer from the performance for this window",
        }, window.start));
  }
  for (const subject of window.released ?? [])
    if (!subjects.includes(subject))
      errors.push(refusal("window.released", subject, "release a performer selected by the simulation window"));
  if (mode.kind !== "kinematic" && state.groupContacts !== undefined)
    for (const [segment, span] of state.groupContacts)
      if (
        window.start <= span.end &&
        span.start <= windowEnd &&
        subjects.includes(segment.context.subject)
      )
        errors.push(toHumanMotionError({
          kind: "affordance",
          axis: "window",
          value: segment.context.subject,
          reason: "simulation would replace a certified group contact trajectory",
          fix: "place the physical bake outside the group contact span",
        }, Math.max(window.start, span.start), segment.context.entry.posture.root));
  if (mode.kind !== "kinematic")
    for (const { prop: { subject, soft, frame } } of state.props) {
      const handoff = soft !== undefined && !("lattice" in soft)
        ? soft.cuffHandoff
        : undefined;
      if (handoff?.motion !== "constant-velocity" || !subjects.includes(handoff.wearer)) continue;
      const start = readHumanPerformanceInstant(state, handoff.at);
      if (!start.success) {
        errors.push(...start.errors);
        continue;
      }
      if (windowEnd > start.value)
        errors.push(toHumanMotionError({
          kind: "affordance",
          axis: "window",
          value: handoff.wearer,
          reason: `simulation would replace the certified wearer trajectory carrying ${subject}`,
          fix: "place the physical bake before the cuff handoff or keep the receiver kinematic",
        }, Math.max(window.start, start.value), frame.position));
    }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const performers: readonly IBoundPerformer[] = subjects.map(
    (subject: string): IBoundPerformer => ({
      subject,
      displayed: performance.preparePerformer(subject),
    }),
  );
  const clock: IBindHumanSimulationGripsClock = {
    start: window.start,
    count,
    rate: RATE,
  };

  const {
    sites,
    demands,
  }: ReturnType<typeof prepareHumanSimulationImpulseSites> =
    prepareHumanSimulationImpulseSites(state.forces, performers, clock);
  const members: readonly IHumanSimulationMember[] = performers.map(
    (
      { subject, displayed }: IBoundPerformer,
      place: number,
    ): IHumanSimulationMember => ({
      subject,
      body: displayed.body,
      ...sampleHumanSimulationTargets(displayed, demands[place]!, clock),
    }),
  );
  const impulses: IAutoMoviePhysicalSimulationInput.IInput["impulses"] =
    placeHumanSimulationImpulses(sites, members);

  // A performer is released from its first impulse when the performance
  // lays it down inside the window (fall), or from the window's
  // start when the window releases it.
  const releases: readonly number[] = subjects.map(
    (subject: string): number => {
      if (window.released?.includes(subject) === true) return 1;
      if (
        !falls(
          performance.segments(subject),
          window.start,
          windowEnd,
        )
      )
        return count + 1;
      const first: number = Math.min(
        ...impulses
          .filter(
            (
              impulse: IAutoMoviePhysicalSimulationInput.IInput["impulses"][number],
            ): boolean => impulse.body === subject,
          )
          .map(
            (
              impulse: IAutoMoviePhysicalSimulationInput.IInput["impulses"][number],
            ): number => impulse.step,
          ),
      );
      return first === Infinity ? 1 : first;
    },
  );

  // Kinematic motion follows a window that ends before the film does, so
  // the solver hands every segment back over the last handoff interval.
  const last: boolean = windowEnd >= performance.end - 1e-9;
  const end: number = last
    ? count + 1
    : count + 1 - Math.ceil(PLAN_HUMAN_SIMULATION_BODY_HANDOFF * RATE);
  // Kinematic mode shows the authored motion, whose grips already close,
  // so it asks the solver for no binding fit.
  const binding = mode.kind === "kinematic"
    ? undefined
    : bindHumanSimulationGrips(performance, members, clock);
  if (binding?.success === false) return binding;
  const grips: IBindHumanSimulationGripsGrip[] = binding?.value ?? [];
  const groups: ReturnType<typeof prepareHumanSimulationGripGroups> =
    prepareHumanSimulationGripGroups(grips, releases, members);
  const humans: IAutoMoviePhysicalSimulationInput.IBody[] = members.map(
    (
      member: IHumanSimulationMember,
      place: number,
    ): IAutoMoviePhysicalSimulationInput.IBody =>
      planHumanSimulationBody({
        members,
        place,
        profile: member.profile,
        mode,
        targets: member.targets,
        impulses,
        grips,
        groups,
        releases,
        end,
      }),
  );

  const reach: IReachHumanSimulationBox = reachHumanSimulation(
    members,
    impulses,
    RATE,
    FLOOR,
  );
  const stature: number = Math.max(
    ...members.map(
      ({ body }: IHumanSimulationMember): number => body.measure.stature,
    ),
  );
  const obstacles =
    placeHumanSimulationColliders(
      state,
      subjects,
      clock,
      reach,
      humans[0]!.profile.materials[0]!,
    );
  if (!obstacles.success) return obstacles;
  const solids: IPlaceHumanSimulationCollidersResult = obstacles.value;
  const input: IAutoMoviePhysicalSimulationInput.IInput = {
    duration,
    rate: RATE,
    gravity: { x: 0, y: -AutoMovieEngineGravity.STANDARD, z: 0 },
    floor: FLOOR,
    floorBounds: {
      min: { x: solids.box.minimum.x, z: solids.box.minimum.z },
      max: { x: solids.box.maximum.x, z: solids.box.maximum.z },
      // The floor's solid depth only keeps a shape from tunnelling
      // through it; a stature is deeper than any body reaches in a step.
      thickness: stature,
    },
    bodies: [...humans, ...solids.bodies],
    impulses,
    checkpointEvery: count,
    yieldEvery: count,
    maximumSteps: count,
    maximumSegments: [...humans, ...solids.bodies].reduce(
      (sum: number, body: IAutoMoviePhysicalSimulationInput.IBody): number =>
        sum + body.profile.segments.length,
      0,
    ),
  };
  const baked = await AutoMovieEnginePhysicalSimulation.compute(input);
  if (!baked.success) {
    const prefix = baked.value;
    const errors = baked.errors.map((error) => {
      const filmTime: number | undefined = error.location?.filmTime;
      return filmTime === undefined
        ? error
        : { ...error, location: { ...error.location, filmTime: window.start + filmTime } };
    });
    if (prefix === null || prefix.frames.length === 0) return { ...baked, value: null, errors };
    const after = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      prefix.frames.length,
      (index: number): number => prefix.frames[index]!.time,
    );
    return {
      ...baked,
      value: {
        record: null,
        start: window.start,
        end: window.start + prefix.end,
        last: false,
        performers: performersFor((subject) => (time: number) =>
          prefix.frames[Math.max(0, after(time) - 1)]!.bodies[subject]!),
      },
      errors,
    };
  }
  const simulation = baked.value;
  const cache = simulation.cache;
  const native = cache instanceof AutoMovieEnginePhysicsCache ? cache : null;
  return {
    ...baked,
    value: {
      record: { window: structuredClone(window), mode: structuredClone(mode), simulation },
      owned: native === null
        ? (subject, bone) => (t) => cache.ownershipAt(subject, bone, t)
        : native.prepareCompletedOwnership(),
      start: window.start,
      end: windowEnd,
      last,
      performers: performersFor((subject) => native === null
        ? (time: number) => cache.at(time).bodies[subject]!
        : native.prepareCompletedBodyAt(subject)),
    },
  };

  function performersFor(
    prepareFrame: (subject: string) => (time: number) => IAutoMoviePhysicalFrame["bodies"][string],
  ): readonly IHumanSimulatedPerformer[] {
    return members.map(({ subject, body, profile }): IHumanSimulatedPerformer => ({
      subject,
      profile,
      read: prepareReadHumanSimulatedPose(
        body,
        AutoMovieEngineKinematics.preparePoseJointCodec({
          skeleton: body.skeleton,
          jointAxes: AutoMovieEngineHumanoidJointAxes,
          restFrames: AutoMovieEngineHumanoidRestFrame,
        }),
        profile,
      ),
      frame: prepareFrame(subject),
    }));
  }
}
