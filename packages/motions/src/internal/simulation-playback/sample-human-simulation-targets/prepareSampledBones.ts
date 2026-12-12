import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineText,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanPerformance,
  IAutoMoviePhysicalProfile,
  IAutoMovieResolvedBones,
} from "@automovie/interface";


/**
 * Bind the bones the simulation consumes before sampling the grid.
 *
 * Target admission consumes the profile's bones on every step, and impulse
 * admission adds its site bones on its event steps only. The sampler binds
 * the profile's bones, and the profile with every event site on the event
 * steps that add one, as ozz's `LocalToModelJob::Run`
 * (ozz-animation src/animation/runtime/local_to_model_job.cc) bounds its
 * update to the `from`..`to` part of the hierarchy a consumer reads. A
 * profile naming a bone the humanoid rig lacks, or a demand covering the
 * whole body, binds the whole body.
 */
export function prepareSampledBones(
  displayed: IAutoMovieMotionHumanPerformance.IDisplayedPerformer,
  profile: IAutoMoviePhysicalProfile,
  demands: ReadonlyMap<number, ReadonlySet<AutoMovieHumanoidBone>>,
  start: number,
  rate: number,
): (step: number) => IAutoMovieResolvedBones {
  const names: Set<string> = new Set(
    profile.segments.map(({ bone }): string => bone),
  );
  for (const { parent, child } of profile.joints) {
    names.add(parent);
    names.add(child);
  }
  const whole: number = displayed.body.bones.length;
  const required: AutoMovieHumanoidBone[] = [...names].filter(
    (bone: string): bone is AutoMovieHumanoidBone =>
      Object.hasOwn(AutoMovieEngineBoneIndex, bone),
  );
  if (required.length !== names.size || names.size >= whole) {
    const allAt: ReturnType<typeof displayed.prepareBones> = displayed.prepareBones();
    return (step: number): IAutoMovieResolvedBones => allAt(
      start + step / rate,
    );
  }
  const ordinary: ReturnType<typeof displayed.prepareBones> = displayed.prepareBones(required);
  const extras: Set<AutoMovieHumanoidBone> = new Set();
  const extended: boolean[] = [];
  for (const [step, sites] of demands)
    for (const bone of sites)
      if (!names.has(bone)) {
        extras.add(bone);
        extended[step] = true;
      }
  if (extras.size === 0)
    return (step: number): IAutoMovieResolvedBones => ordinary(start + step / rate);
  const demanded: ReturnType<typeof displayed.prepareBones> =
    names.size + extras.size >= whole
      ? displayed.prepareBones()
      : displayed.prepareBones([
          ...required,
          ...[...extras].sort(AutoMovieEngineText.compareCodeUnits),
        ]);
  return (step: number): IAutoMovieResolvedBones =>
    (extended[step] === true ? demanded : ordinary)(start + step / rate);
}
