import type {
  IAutoMovieResult,
  IAutoMovieVector3 as Point,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion as Q } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineRigidTransform as R } from "../../math/AutoMovieEngineRigidTransform";
import { AutoMovieEngineVector3 as V } from "../../math/AutoMovieEngineVector3";
import { AutoMovieEngineMotionChain } from "../../motion/AutoMovieEngineMotionChain";
import type { IAutoMovieEngineMotionRetargetChains as Chains } from "../../motion/IAutoMovieEngineMotionRetargetChains";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { IDENTITY_FRAME } from "./IDENTITY_FRAME";
import type { IRetargetChainSample as Sample } from "./IRetargetChainSample";
import { refusal } from "./refusal";
import { topology } from "./topology";
import { worlds } from "./worlds";

export function prepareRetargetChains(
  props: Chains.IProps,
):
  | IAutoMovieResult.ISuccess<Chains.IPrepared, never>
  | IKernelRefusal<Chains.RefusalKind> {
  const sourceParents = topology(props.source);
  const targetParents = topology(props.target);
  for (const [side, parents] of [
    ["source", sourceParents],
    ["target", targetParents],
  ] as const) {
    const bad = parents.indexOf(-2);
    if (bad >= 0)
      return refusal(
        "bones",
        side + "[" + bad + "]",
        "Give unique bone ids with their parents first.",
      );
  }
  const rate = props.rate ?? 60;
  if (
    !props.operations.length ||
    props.duration <= 0 ||
    rate <= 0 ||
    // The sample count can overflow.
    props.duration * rate === Infinity
  )
    return refusal(
      "operations",
      "operations",
      "Give operations and a positive, countable sampling interval.",
    );
  const sourceInverse = props.source.map((b) => Q.inverse(b.rest.rotation));
  const targetInverse = props.target.map((b) => Q.inverse(b.rest.rotation));
  const targetRest = props.target.map((b) => b.rest);
  const chains = props.chains.map((chain) => {
    const source = chain.source.map((id) =>
      props.source.findIndex((b) => b.id === id),
    );
    const target = chain.target.map((id) =>
      props.target.findIndex((b) => b.id === id),
    );
    const length = (slots: number[], bones: readonly Chains.IBone[]) =>
      slots
        .slice(1)
        .reduce(
          (sum, i) => sum + (bones[i] ? V.length(bones[i]!.rest.position) : 0),
          0,
        );
    return {
      chain,
      source,
      target,
      sourceLength: length(source, props.source),
      targetLength: length(target, props.target),
    };
  });
  for (const [i, c] of chains.entries()) {
    const valid = (slots: number[], parents: number[]) =>
      slots.length > 0 &&
      slots.every(
        (slot, k) => slot >= 0 && (!k || parents[slot] === slots[k - 1]),
      );
    if (
      !valid(c.source, sourceParents) ||
      !valid(c.target, targetParents) ||
      chains.findIndex((other) => other.chain.name === c.chain.name) !== i
    )
      return refusal(
        "chains",
        "chains[" + i + "]",
        "Give unique chain names and contiguous root-to-tip bones.",
      );
  }
  const measured = props.operations.some(
    (op) => op.type === "ik" || op.type === "plant",
  );
  const sample = (time: number): Sample => {
    const source = props.pose(time).bones;
    return {
      time,
      source,
      world: measured ? worlds(source, sourceParents) : [],
      target: targetRest.slice(),
    };
  };

  const keys = measured
    ? Array.from({ length: Math.ceil(props.duration * rate) + 1 }, (_, i) =>
        sample(Math.min(i / rate, props.duration)),
      )
    : [];
  const actions: ((s: Sample) => void)[] = [];
  const plants: Chains.IPlanted[] = [];
  const residuals: (number | null)[] = chains.map(() => null);
  const append = (action: (s: Sample) => void) => {
    actions.push(action);
    keys.forEach(action);
  };
  const sourceLength = chains.reduce((sum, c) => sum + c.sourceLength, 0);
  const ratio = sourceLength
    ? chains.reduce((sum, c) => sum + c.targetLength, 0) / sourceLength
    : 1;
  const solvers: ReturnType<typeof AutoMovieEngineMotionChain.prepareReach>[] = [];
  for (const op of props.operations) {
    if (op.type === "pelvis") {
      const a = props.source.findIndex((b) => b.id === op.source);
      const b = props.target.findIndex((b) => b.id === op.target);
      if (a < 0 || b < 0)
        return refusal("bones", "operations", "Choose existing pelvis bones.");
      const h = op.horizontal ?? ratio,
        v = op.vertical ?? ratio;
      append((s) => {
        const d = V.subtract(
          s.source[a]!.position,
          props.source[a]!.rest.position,
        );
        s.target[b] = {
          ...s.target[b]!,
          position: V.add(targetRest[b]!.position, {
            x: d.x * h,
            y: d.y * v,
            z: d.z * h,
          }),
        };
      });
      continue;
    }
    for (const name of op.chains ?? chains.map((c) => c.chain.name)) {
      const index = chains.findIndex((c) => c.chain.name === name);
      const c = chains[index];
      if (!c)
        return refusal("chains", "operations", "Choose a declared chain.");
      const { source, target } = c;
      if (op.type === "fk") {
        const mapping = target.map(
          (_, i) =>
            source[
              Math.round(
                (i * (source.length - 1)) / Math.max(1, target.length - 1),
              )
            ]!,
        );
        append((s) =>
          target.forEach((b, i) => {
            const a = mapping[i]!;
            s.target[b] = {
              ...s.target[b]!,
              rotation: Q.multiply(
                targetRest[b]!.rotation,
                Q.multiply(sourceInverse[a]!, s.source[a]!.rotation),
              ),
            };
          }),
        );
        continue;
      }
      if (!c.sourceLength || !c.targetLength)
        return refusal(
          "reach",
          "chains[" + index + "]",
          "Choose chains with positive length.",
        );
      const root = target[0]!,
        tip = target[target.length - 1]!,
        srcTip = source[source.length - 1]!;
      const joints = target.slice(0, -1);
      const scale = c.targetLength / c.sourceLength;
      const solve = solvers[index] ??= AutoMovieEngineMotionChain.prepareReach({
        chain: joints.map((b) => ({
          ...props.target[b]!,
          link: props.target[b]!.id,
          limit: props.target[b]!.limit ?? { type: "free" },
        })),
        point: targetRest[tip]!.position,
        solver: { type: "fabrik", iterations: 32, tolerance: 1e-6 },
      });
      const spans: Chains.IPlanted[] = [];
      if (op.type === "plant") {
        let span: Chains.IPlanted | undefined;
        for (let i = 1; i < keys.length; ++i) {
          const prev = keys[i - 1]!,
            next = keys[i]!;
          if (
            V.distance(
              prev.world[srcTip]!.position,
              next.world[srcTip]!.position,
            ) >
            op.speed * (next.time - prev.time)
          ) {
            span = undefined;
            continue;
          }
          if (!span) {
            const point = worlds(prev.target, targetParents)[tip]!.position;
            span = {
              chain: name,
              start: prev.time,
              end: next.time,
              point: { ...point, y: op.ground ?? point.y },
            };
            spans.push(span);
            plants.push(span);
          }
          span.end = next.time;
        }
      }
      const apply = (s: Sample): number | null => {
        const placed = worlds(s.target, targetParents);
        const origin = placed[root]!.position,
          current = placed[tip]!.position;
        let goal: Point;
        if (op.type === "plant") {
          const span = spans.find((p) => s.time >= p.start && s.time <= p.end);
          if (!span) return null;
          const blend = op.blend ?? 0.1;
          const weight =
            blend > 0
              ? Math.min(
                  1,
                  span.start === 0 ? 1 : (s.time - span.start) / blend,
                  span.end === props.duration ? 1 : (span.end - s.time) / blend,
                )
              : 1;
          goal = V.addScaled(current, V.subtract(span.point, current), weight);
        } else {
          const offset = V.subtract(
            s.world[srcTip]!.position,
            s.world[source[0]!]!.position,
          );
          const desired = V.addScaled(origin, offset, scale);
          goal = V.addScaled(
            current,
            V.subtract(desired, current),
            op.weight ?? 1,
          );
        }
        const stretch = c.chain.stretch
          ? Math.max(1, V.distance(goal, origin) / c.targetLength)
          : 1;
        const parent = placed[targetParents[root]!] ?? IDENTITY_FRAME;
        const rootParent = R.prepareCompose(parent)({
          position: V.subtract(
            s.target[root]!.position,
            targetRest[root]!.position,
          ),
          rotation: IDENTITY_FRAME.rotation,
        });
        const result = solve({
          parent: rootParent,
          base: joints.map((b) =>
            Q.multiply(targetInverse[b]!, s.target[b]!.rotation),
          ),
          target: V.addScaled(origin, V.subtract(goal, origin), 1 / stretch),
        });
        for (const [i, b] of target.entries())
          s.target[b] = {
            position: i
              ? V.scale(targetRest[b]!.position, stretch)
              : s.target[b]!.position,
            rotation:
              i < joints.length
                ? Q.multiply(targetRest[b]!.rotation, result.rotations[i]!)
                : s.target[b]!.rotation,
          };
        return result.residual * stretch;
      };
      for (const key of keys) {
        const miss = apply(key);
        if (op.type === "ik" && miss !== null)
          residuals[index] = Math.max(residuals[index] ?? 0, miss);
      }
      actions.push(apply);
    }
  }
  return {
    success: true,
    value: {
      plants: plants.sort((a, b) => a.start - b.start),
      residuals,
      at: (t: number) => {
        const s = sample(Math.min(props.duration, Math.max(0, t)));
        actions.forEach((action) => action(s));
        return { bones: s.target };
      },
    },
  };
}
