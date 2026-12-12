import type {
  IAutoMovieClip,
  IAutoMovieConstraintViolation,
  IAutoMovieLight,
  IAutoMovieModel,
  IAutoMoviePerformShotProps,
  IAutoMoviePracticalLightBinding,
  IAutoMovieSceneNode,
  IAutoMovieTransform,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineFlame } from "../../film/AutoMovieEngineFlame";
import { appendLightMotionsArtifact } from "../shot-artifacts/appendLightMotionsArtifact";
import type { IPracticalLightBake } from "./IPracticalLightBake";
import type { IPracticalLightPlan } from "./IPracticalLightPlan";
import type { IPracticalLightRefused } from "./IPracticalLightRefused";
import type { IPracticalPropGroup } from "./IPracticalPropGroup";
import { admitPracticalLightBinding } from "./admitPracticalLightBinding";
import { compilePracticalLightClip } from "./compilePracticalLightClip";
import { preparePracticalLightTimesOutcome } from "./preparePracticalLightTimes";
import { samplePracticalPropWorlds } from "./samplePracticalPropWorlds";
import { selectPracticalPropClips } from "./selectPracticalPropClips";
import { selectPracticalPropWorlds } from "./selectPracticalPropWorlds";

/**
 * Resolve practical bindings against the staged scene and models and bake them
 * after the shot's object clips are assembled. Generated clips are appended
 * after authored light clips in binding order. The ordinary light gate checks
 * the merged population, including collisions with authored channels, and
 * findings on generated clips carry their source binding path. A binding an
 * admitted flame cue names gets that flame's flicker on its intensity track,
 * keyed on the flame's grid within the binding's `on` interval.
 */
export function compilePerformShotPracticalLights(
  props: IAutoMoviePerformShotProps,
  objectMotions: readonly IAutoMovieClip[],
  lightMotions: IAutoMovieClip[] | undefined,
  out: IAutoMovieViolationCollector,
): IAutoMovieClip[] | undefined {
  if (props.practicalLights === undefined || props.practicalLights.length === 0)
    return lightMotions;

  const scene: typeof props.staged.scene = props.staged.scene;
  const lights: Map<string, IAutoMovieLight> = new Map(
    scene.lights.map((light: IAutoMovieLight): [string, IAutoMovieLight] => [
      light.id,
      light,
    ]),
  );
  const nodes: Map<string, IAutoMovieSceneNode> = new Map(
    scene.nodes.map(
      (node: IAutoMovieSceneNode): [string, IAutoMovieSceneNode] => [
        node.id,
        node,
      ],
    ),
  );
  const models: Map<string, IAutoMovieModel> = new Map(
    (props.models ?? []).map(
      (model: IAutoMovieModel): [string, IAutoMovieModel] => [model.id, model],
    ),
  );
  const clips: IAutoMovieClip[] = [...(lightMotions ?? [])];
  const sources: Map<number, string> = new Map();

  // 1. Admit every binding against the staged scene, in source order.
  const admissions: (IPracticalLightPlan | IPracticalLightRefused)[] =
    props.practicalLights.map(
      (
        binding: IAutoMoviePracticalLightBinding,
        index: number,
      ): IPracticalLightPlan | IPracticalLightRefused =>
        admitPracticalLightBinding(binding, index, {
          lights,
          nodes,
          models,
          flames: props.flames,
          duration: props.performance.duration,
        }),
    );

  // 2. Group the admitted bindings by prop and select each prop's clips once.
  const groups: Map<IAutoMovieSceneNode, IPracticalPropGroup> = new Map();
  for (const admission of admissions) {
    if (!admission.success) continue;
    const group: IPracticalPropGroup | undefined = groups.get(admission.prop);
    if (group !== undefined) group.plans.push(admission);
    else
      groups.set(admission.prop, {
        clips: selectPracticalPropClips(admission.prop, objectMotions),
        plans: [admission],
      });
  }

  // 3. Admit each binding's seconds, then sample each prop once at every
  // second of the union of its bindings' seconds.
  const bakes: (IPracticalLightBake | IPracticalLightRefused)[] = [];
  for (const [prop, group] of groups) {
    const timed: [IPracticalLightPlan, number[]][] = [];
    const seconds: number[] = [];
    for (const plan of group.plans) {
      const prepared = preparePracticalLightTimesOutcome(plan.input, group.clips.length !== 0);
      if (!prepared.success) {
        bakes[plan.index] = {
          ...prepared,
          errors: prepared.errors.map((finding) => {
            const path = finding.path === "$input.duration"
              ? "$input.performance.duration"
              : finding.path === "$input.light.intensity"
                ? `$input.staged.scene.lights[${scene.lights.indexOf(plan.input.light)}].intensity`
                : plan.path + finding.path.slice("$input".length);
            return { ...finding, path, fix: finding.fix.replace(finding.path, path) };
          }),
        };
        continue;
      }
      timed.push([plan, prepared.value]);
      seconds.push(...prepared.value);
    }
    if (timed.length === 0) continue;
    const union: number[] = [...new Set(seconds)].sort(
      (a: number, b: number): number => a - b,
    );
    const sampled: IAutoMovieTransform[] = samplePracticalPropWorlds(prop, group.clips, union);
    for (const [plan, own] of timed)
      bakes[plan.index] = {
        success: true,
        times: own,
        worlds: selectPracticalPropWorlds(union, sampled, own),
      };
  }

  // 4. File findings and bake clips in source order.
  for (const admission of admissions) {
    if (!admission.success) {
      out.items.push(...admission.errors);
      continue;
    }
    const bake: IPracticalLightBake | IPracticalLightRefused =
      bakes[admission.index]!;
    if (!bake.success) {
      out.items.push(...bake.errors);
      continue;
    }
    sources.set(clips.length, admission.path);
    const input = admission.flame === undefined
      ? admission.input
      : {
          ...admission.input,
          flicker: AutoMovieEngineFlame.compileAutoMovieFlameFlicker(
            { ...admission.flame, on: admission.input.on },
            admission.input.duration,
          ),
        };
    clips.push(
      compilePracticalLightClip(input, bake.times, bake.worlds),
    );
  }

  const findings: IAutoMovieConstraintViolation[] = [];
  appendLightMotionsArtifact(
    clips,
    "$input.lightMotions",
    new Map(
      scene.lights.map(
        (light: IAutoMovieLight): [string, IAutoMovieLight["type"]] => [
          light.id,
          light.type,
        ],
      ),
    ),
    findings,
  );
  for (const finding of findings) {
    const address: RegExpExecArray | null =
      /^\$input\.lightMotions\[(\d+)\]/.exec(finding.path);
    const source: string | undefined =
      address === null ? undefined : sources.get(Number(address[1]));
    out.items.push(
      source === undefined || address === null
        ? finding
        : { ...finding, path: source + finding.path.slice(address[0].length) },
    );
  }
  return clips;
}
