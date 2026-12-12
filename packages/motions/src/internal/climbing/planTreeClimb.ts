import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { ISupportTrajectoryStaged } from "../locomotion/ISupportTrajectoryStaged";
import type { ISupportContactPlaced } from "../support-contacts/ISupportContactPlaced";
import { planSupport } from "../support-contacts/planSupport";
import { supportContactPlacements } from "../support-contacts/supportContactPlacements";
import { bindTreeClimbRoute } from "../treeClimb/bindTreeClimbRoute";
import type { IHold } from "../treeClimb/tree-climb-route/IHold";
import type { IRoute } from "../treeClimb/tree-climb-route/IRoute";
import type { IStance } from "../treeClimb/tree-climb-route/IStance";
import { sit as treeClimbRouteSit } from "../treeClimb/tree-climb-route/sit";
import { up as treeClimbRouteUp } from "../treeClimb/tree-climb-route/up";
import type { IBranch } from "../treeClimb/tree-limbs/IBranch";
import type { ITree } from "../treeClimb/tree-limbs/ITree";
import { read } from "../treeClimb/tree-limbs/read";
import { treeClimbDrop } from "../treeClimb/treeClimbDrop";
import { treeClimbRouteExpand } from "../treeClimb/treeClimbRouteExpand";
import type { ITreeClimbDeparture } from "./plan-tree-climb/ITreeClimbDeparture";
import { STANCE } from "./plan-tree-climb/STANCE";
import { STAND_OFF } from "./plan-tree-climb/STAND_OFF";
import type { TreeClimbParams } from "./plan-tree-climb/TreeClimbParams";
import { enteredBranch } from "./plan-tree-climb/enteredBranch";
import { enteredBranchRefusal } from "./plan-tree-climb/enteredBranchRefusal";

/**
 * Plan a tree climb, sit or descent on the shared support law over staged
 * points of the tree (`treeClimbRoute`). A climb starts from the feet where
 * they stand; a descent ends standing `STAND_OFF` from the bole, or hangs from
 * the lowest branch and drops (`treeClimbDrop`).
 * Parameter context: The action's context.
 * Returns: The plan.
 * If the tree has no such branch, the lowest is beyond
 * reach, or a stance overloads a branch.
 */
export function planTreeClimb(
  context: IAutoMovieMotionHumanActionContext<TreeClimbParams>,
): ReturnType<typeof planSupport> {
  const p: TreeClimbParams = context.params;
  const entered: ReturnType<typeof enteredBranch> | undefined =
    p.branch === "entered" ? enteredBranch(context, p.tree) : undefined;
  if (entered?.success === false) return entered;
  const departure: ITreeClimbDeparture | undefined = entered?.value;
  const observed: ReturnType<typeof read> = read(context, p.tree);
  if (!observed.success) return observed;
  const tree: ITree = observed.value;
  const branch: number | undefined =
    p.branch === "entered"
      ? tree.branches.find(
          (candidate: IBranch): boolean => candidate.site === departure?.site,
        )?.index
      : p.branch;
  if (branch === undefined) return enteredBranchRefusal(context.offset);
  const pelvis: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "link", link: "hips" } })(0);
  if (!pelvis.success) return pelvis;
  const hips: IAutoMovieVector3 = pelvis.value.position;
  const toward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
    x: hips.x - tree.bole.foot.x,
    y: 0,
    z: hips.z - tree.bole.foot.z,
  });
  const right: IAutoMovieVector3 = { x: toward.z, y: 0, z: -toward.x };
  function floor(
    side: AutoMovieHumanSide,
    at?: IAutoMovieVector3,
  ): IHold {
    return {
      part: `${side}Foot`,
      kind: "bear",
      key: `${side}Foot@ground`,
      ground: true,
      point:
        at ??
        AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.add(
            tree.bole.foot,
            AutoMovieEngineVector3.scale(toward, tree.bole.radius + STAND_OFF),
          ),
          AutoMovieEngineVector3.scale(
            right,
            side === "right" ? STANCE : -STANCE,
          ),
        ),
      normal: { x: 0, y: 1, z: 0 },
    };
  }
  const toes: Partial<Record<AutoMovieHumanSide, IAutoMovieVector3>> = {};
  const warnings: IAutoMovieMotionError[] = [...(pelvis.warnings ?? [])];
  if (p.kind === "climb" || departure !== undefined)
    for (const side of ["left", "right"] as const) {
      const foot: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
        AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "link", link: `${side}Toes` } })(0);
      if (!foot.success) return withContactWarnings(foot, { warnings });
      warnings.push(...(foot.warnings ?? []));
      toes[side] = foot.value.position;
    }
  const ground: IHold[] =
    p.kind === "climb"
      ? [
          floor("left", toes.left!),
          floor("right", toes.right!),
        ]
      : [floor("left"), floor("right")];
  const ascent: ReturnType<typeof treeClimbRouteUp> = treeClimbRouteUp(
    context.body,
    tree,
    ground,
    toward,
    branch,
    context.offset,
  );
  if (!ascent.success) return withContactWarnings(ascent, { warnings });
  const up: IStance[] = ascent.value;

  let stances: IStance[] = up;
  const drop: boolean = p.kind === "descend" && p.drop !== false;
  if (p.kind === "sit")
    stances = [up.at(-1)!, ...treeClimbRouteSit(tree, up.at(-1)!, branch)];
  else if (drop) {
    // Down to standing on the lowest branch, then hang from it.
    const down: IStance[] = [...up].reverse();
    const stood: number = down.findIndex(
      (stance: IStance): boolean => stance.event === "stand0",
    );
    const grip: IStance = down.find(
      (stance: IStance): boolean => stance.event === "grip",
    )!;
    stances = [
      ...down.slice(0, stood + 1),
      {
        holds: grip.holds.filter(
          (hold: IHold): boolean => hold.kind === "grip",
        ),
        event: "hang",
      },
    ];
  }
  stances = treeClimbRouteExpand(stances);
  // Walk down the ascent's staged transfers, including its folded branch key.
  if (p.kind === "descend" && !drop) stances.reverse();
  if (departure !== undefined) {
    const support: IBranch = tree.branches[branch]!;
    const plants: Map<IHold, IHold> = new Map();
    for (const hold of stances[0]!.holds) {
      if (hold.part !== "leftFoot" && hold.part !== "rightFoot") continue;
      const point: IAutoMovieVector3 = hold.part === "leftFoot" ? toes.left! : toes.right!;
      plants.set(hold, {
        ...hold,
        key: departure[hold.part].point ?? hold.key,
        point,
        branch: {
          index: branch,
          out: AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.subtract(point, support.root),
            support.direction,
          ),
        },
      });
    }
    // Each plant keeps its placed point through the keys preceding its lift.
    stances = stances.map(
      (stance: IStance): IStance => ({
        ...stance,
        holds: stance.holds.map(
          (hold: IHold): IHold =>
            plants.get(hold) ?? hold,
        ),
      }),
    );
  }
  const bound: ReturnType<typeof bindTreeClimbRoute> = bindTreeClimbRoute(context.body, tree, stances, context.offset);
  if (bound.value === null) return withContactWarnings(noHumanMotionValue(bound), { warnings }, ascent);
  const route: IRoute = bound.value;
  // The staged holds are in the order of the support stances' contacts, so each
  // distinct contact of the plan (by its identity, as the support planner
  // numbers them) takes the hold laid where it is set down.
  const stagedOf: (IHold | undefined)[] = [];
  let next: number = 0;
  const placements: ReturnType<typeof supportContactPlacements> =
    supportContactPlacements(route.stances);
  for (const [i, stance] of placements.entries())
    for (const contact of stance.contacts) {
      const hold: IHold | undefined = route.staged[next++];
      if (contact.placed === i) stagedOf[contact.identity] = hold;
    }
  const supports: Map<
    IAutoMovieMotionHumanContactWindow,
    IAutoMovieMotionHumanContactWindow.ISupport
  > = new Map();
  const fitted: ReturnType<typeof planSupport> = planSupport(
    { ...context, params: { stances: route.stances } },
    {
      placements,
      staged: (
        contact: ISupportContactPlaced,
      ): ISupportTrajectoryStaged | undefined => {
        const hold: IHold | undefined =
          stagedOf[contact.identity];
        return hold === undefined
          ? undefined
          : { point: hold.point, normal: hold.normal };
      },
      observe: (
        window: IAutoMovieMotionHumanContactWindow,
        contact: ISupportContactPlaced,
      ): void => {
        const hold: IHold | undefined =
          stagedOf[contact.identity];
        if (hold?.ground === true)
          supports.set(window, { kind: "ground", height: tree.bole.foot.y });
        else if (
          window.kind === "plant" &&
          window.support.kind === "prop" &&
          hold?.branch !== undefined
        )
          supports.set(window, {
            ...window.support,
            affordance: tree.branches[hold.branch.index]!.site,
          });
      },
    },
  );
  const findings: readonly IAutoMovieMotionError[] = [
    ...(bound.success ? [] : bound.errors),
    ...(fitted.success ? [] : fitted.errors),
  ];
  const prepared: ReturnType<typeof planSupport> = withContactWarnings(bound.success
    ? fitted
    : { ...fitted, success: false, errors: findings }, { warnings }, ascent, bound);
  const source: typeof prepared.value = prepared.value;
  if (source === null) return noHumanMotionValue(prepared);
  const plan: IAutoMovieMotionHumanActionPlan = {
    ...source,
    contacts: source.contacts.map(
      (window: IAutoMovieMotionHumanContactWindow): IAutoMovieMotionHumanContactWindow => {
        const support: IAutoMovieMotionHumanContactWindow.ISupport | undefined =
          supports.get(window);
        return support === undefined ? window : { ...window, support };
      },
    ),
  };
  if (!prepared.success) {
    const { base: _base, ...prefix }: IAutoMovieMotionHumanActionPlan = plan;
    return { ...prepared, value: prefix };
  }
  if (drop) return { ...prepared, value: treeClimbDrop(context, plan, tree.bole.foot.y) };
  function prepareBase(
    source: IAutoMovieMotionHumanActionPlan,
  ): IAutoMovieMotionHumanActionPlan {
    const { prepare, ...shown }: IAutoMovieMotionHumanActionPlan = source;
    return {
      ...shown,
      base: p.kind === "sit" ? { kind: "seated" } : { kind: "standing" },
      ...(prepare === undefined
        ? {}
        : {
            prepare: (): ReturnType<typeof readPreparedHumanPlan> => {
              const settled: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(source);
              return settled.success ? { ...settled, value: prepareBase(settled.value) } : settled;
            },
          }),
    };
  }
  return { ...prepared, value: prepareBase(plan) };
}
