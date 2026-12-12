import { ArchetypeRegistry } from "@automovie/gallery";
import type { IPlaygroundComposition, ISceneChainNames } from "@automovie/gallery";
import { MotionInventory, PlaygroundChain } from "@automovie/gallery/compute";

/** Read the template names and cast for the scene's displayed program. */
export namespace SceneChainNames {
  /** Resolve the laws the performed chains and their mutual parts call. */
  export function actions(composition: IPlaygroundComposition): Pick<ISceneChainNames, "rows" | "mutuals"> {
    const rows: ISceneChainNames["rows"] = Object.create(null);
    function add(name: string): void {
      const source: MotionInventory.ISource | undefined =
        MotionInventory.templates.get(name)?.source;
      if (source !== undefined) rows[name] = source;
    }
    function visit(action: IPlaygroundComposition.IAction): void {
      add(action.name);
      action.over?.forEach(visit);
    }
    for (const performer of composition.performers)
      performer.actions.forEach(visit);

    const mutuals = composition.mutuals.map((mutual) => {
      if (MotionInventory.mutual(mutual.name) === undefined) return null;
      const prepared = PlaygroundChain.parts(mutual, composition.objects ?? []);
      if (!prepared.success) return null;
      const parts = prepared.value;
      for (const { act } of parts) add(act.name);
      return parts;
    });
    return { rows: { ...rows }, mutuals };
  }

  export function read(composition: IPlaygroundComposition): ISceneChainNames {
    const frames: string[] = [];
    const formats: string[] = [];
    for (const name of ArchetypeRegistry.rootIds()) {
      const producer: ArchetypeRegistry.IFactory | undefined = ArchetypeRegistry.get(name);
      if (producer?.variant.key === "frame") frames.push(name);
      else if (producer?.variant.key === "format") formats.push(name);
    }
    return { ...actions(composition), frames, formats };
  }
}
