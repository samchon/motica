import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import type { IHumanFrameEntityReader } from "./IHumanFrameEntityReader";
import type { HumanPostureAt } from "./HumanPostureAt";
import { prepareFirstHumanBinding } from "./prepareFirstHumanBinding";
import { readWorldFrameTarget } from "./readWorldFrameTarget";
import type { IEntityReader } from "./IEntityReader";
import type { IEntityBinding } from "./IEntityBinding";
import type { EntityStage } from "./EntityStage";
import type { IHumanFrameSolves } from "./IHumanFrameSolves";
import { prepareAimedFrameTarget } from "./prepareAimedFrameTarget";
import { prepareBetweenFrameTarget } from "./prepareBetweenFrameTarget";
import { prepareHumanFramePlace } from "./prepareHumanFramePlace";
import { prepareMirrorFrameTarget } from "./prepareMirrorFrameTarget";
import { prepareOffsetFrameTarget } from "./prepareOffsetFrameTarget";
import { prepareRefusedFrameTarget } from "./prepareRefusedFrameTarget";
import { prepareStillFrameTarget } from "./prepareStillFrameTarget";
import { prepareSurfacePatchAim } from "./prepareSurfacePatchAim";
import { prepareSurfacePatchFrameTarget } from "./prepareSurfacePatchFrameTarget";
import { prepareTurnFrameTarget } from "./prepareTurnFrameTarget";
import { prepareWornFrameTarget } from "./prepareWornFrameTarget";
import { readHeldFrameTarget } from "./readHeldFrameTarget";
import { readRingFrameTargetOffset } from "./readRingFrameTargetOffset";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * A frame target as one the engine reads at a film second: a place, a surface,
 * a held prop and a worn prop resolved, an offset's base and a mirror's two
 * frames resolved in turn.
 */
export function prepareHumanFrameEntity(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
  solves: IHumanFrameSolves,
): EntityStage {
  switch (target.type) {
    case "world":
    case "root":
    case "link":
    case "segment":
      return prepareStillFrameTarget(target);
    case "site": {
      const entity: string | undefined = target.entity;
      if (entity === undefined || entity === context.subject)
        return prepareStillFrameTarget(target);
      return (binding: IEntityBinding): IEntityReader => {
        const bind: () => HumanFrameAtResult = prepareFirstHumanBinding((): HumanFrameAtResult => {
          const provider: IHumanFrameEntityReader = binding.scope.reader(entity);
          const checked: ReturnType<NonNullable<typeof provider.prepareSiteResult>> | undefined =
            provider.prepareSiteResult?.(target.site);
          if (checked !== undefined)
            return (film: number): ReturnType<HumanFrameAtResult> => {
              const result: ReturnType<typeof checked> = checked(film);
              return result.success ? result : { ...result, value: null };
            };
          const raw: ReturnType<typeof provider.site> = provider.site(target.site);
          return (film: number, input?: HumanPostureAt): ReturnType<HumanFrameAtResult> => ({
            success: true, value: raw(film, input),
          });
        });
        return readWorldFrameTarget((film: number, input?: HumanPostureAt): ReturnType<HumanFrameAtResult> => bind()(film, input));
      };
    }
    case "offset": {
      const of: EntityStage = prepareHumanFrameEntity(
        context,
        target.of,
        solves.of!,
      );
      return prepareOffsetFrameTarget(target, of);
    }
    case "surfacePatch": {
      const of: EntityStage =
        "kind" in target.of
          ? prepareSurfacePatchAim(context, target.of)
          : prepareHumanFrameEntity(context, target.of, solves.of!);
      const placement = target.placement;
      const toward: EntityStage | undefined =
        placement.type === "nearest"
          ? prepareHumanFrameEntity(context, placement.toward, solves.toward!)
          : undefined;
      return prepareSurfacePatchFrameTarget(placement, of, toward);
    }
    case "mirror": {
      const of: EntityStage = prepareHumanFrameEntity(
        context,
        target.of,
        solves.of!,
      );
      const plane: EntityStage = prepareHumanFrameEntity(
        context,
        target.plane,
        solves.plane!,
      );
      return prepareMirrorFrameTarget(target, of, plane);
    }
    case "turn": {
      const of: EntityStage = prepareHumanFrameEntity(
        context,
        target.of,
        solves.of!,
      );
      const from: EntityStage = prepareHumanFrameEntity(
        context,
        target.from,
        solves.from!,
      );
      const to: EntityStage = prepareHumanFrameEntity(
        context,
        target.to,
        solves.to!,
      );
      return prepareTurnFrameTarget(target, of, from, to);
    }
    case "ring": {
      const ring: ReturnType<typeof readRingFrameTargetOffset> =
        readRingFrameTargetOffset(context, target);
      return ring.success
        ? prepareHumanFrameEntity(context, ring.value, solves)
        : prepareRefusedFrameTarget(context.subject, ring);
    }
    case "between": {
      const share: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
        "target.share",
        target.share ?? 0.5,
        { kind: "range", minimum: 0, maximum: 1, unit: "" },
      );
      if (!share.success) return prepareRefusedFrameTarget(context.subject, share);
      const a: EntityStage = prepareHumanFrameEntity(
        context,
        target.a,
        solves.a!,
      );
      const b: EntityStage = prepareHumanFrameEntity(
        context,
        target.b,
        solves.b!,
      );
      return prepareBetweenFrameTarget(context.subject, target, share.value, a, b);
    }
    case "aimed": {
      const at: EntityStage = prepareHumanFrameEntity(
        context,
        target.at,
        solves.at!,
      );
      const toward: EntityStage = prepareHumanFrameEntity(
        context,
        target.toward,
        solves.toward!,
      );
      const roll: EntityStage = prepareHumanFrameEntity(
        context,
        target.roll,
        solves.roll!,
      );
      return prepareAimedFrameTarget(context.subject, target, at, toward, roll);
    }
    case "place":
      return prepareHumanFramePlace(context, target, solves);
    case "surface":
      // The ground plane under the point, its +Y up. A deck or terrain a
      // support declares joins with the support reader.
      return prepareStillFrameTarget({
        type: "world",
        transform: {
          position: { x: target.under.x, y: 0, z: target.under.z },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      });
    case "held": {
      let read: IEntityReader | undefined;
      return (binding: IEntityBinding): IEntityReader => {
        if (read !== undefined) return read;
        const held: ReturnType<typeof readHeldFrameTarget> =
          readHeldFrameTarget(context, target.prop);
        read = held.success
          ? prepareStillFrameTarget(held.value)()
          : prepareRefusedFrameTarget(context.subject, held)(binding);
        return read;
      };
    }
    case "worn": {
      let read: IEntityReader | undefined;
      return (binding: IEntityBinding): IEntityReader => {
        read ??= prepareWornFrameTarget(context, target)(binding);
        return read;
      };
    }
  }
}
