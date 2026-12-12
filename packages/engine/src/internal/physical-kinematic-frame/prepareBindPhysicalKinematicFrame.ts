import type {
  IAutoMovieContactReceipt,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSegmentState,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePoses,
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieResult,
} from "@automovie/interface";

import type {
  AutoMovieEnginePhysics,
} from "../../physics/AutoMovieEnginePhysics";
import type {
  IAutoMovieEnginePhysicalBinding,
} from "../../physics/IAutoMovieEnginePhysicalBinding";
import {
  preparePhysicalContactBindingAdmission,
} from "../physical-contact-targets/preparePhysicalContactBindingAdmission";
import {
  preparePhysicalTargetVelocity,
} from "../physical-contact-targets/preparePhysicalTargetVelocity";
import {
  prepareFitPhysicalCoupledTargetGroup,
} from "../physical-contact-tracking/prepareFitPhysicalCoupledTargetGroup";
import { reportPhysicalCoupledTargetError } from "../physical-coupled-targets-error/reportPhysicalCoupledTargetError";
import {
  preparePhysicalGeometryContact,
} from "../physical-geometry/preparePhysicalGeometryContact";
import {
  preparePhysicalGeometryShape,
} from "../physical-geometry/preparePhysicalGeometryShape";
import { indexPhysicalSimulationProfiles } from "../physical-simulation/indexPhysicalSimulationProfiles";
import {
  preparePhysicalContactSupportGoals,
} from "../physical-support-planning/preparePhysicalContactSupportGoals";
import {
  preparePlanPhysicalContactTargets,
} from "../physical-support-planning/preparePlanPhysicalContactTargets";
import type {
  IFitPhysicalCoupledTargetGroupResult,
} from "../physical-contact-tracking/IFitPhysicalCoupledTargetGroupResult";
import type {
  IBindPhysicalKinematicFrameBody,
} from "./IBindPhysicalKinematicFrameBody";
import type {
  IBindPhysicalKinematicFrameContact,
} from "./IBindPhysicalKinematicFrameContact";
import type {
  IBindPhysicalKinematicFrameGroup,
} from "./IBindPhysicalKinematicFrameGroup";

export function prepareBindPhysicalKinematicFrame(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  geometry: IAutoMoviePreparePhysicalGeometry.IQueries,
  profiles: Record<string, IAutoMoviePhysicalProfile> = indexPhysicalSimulationProfiles(input),
  coupling?: IAutoMovieEnginePhysicalBinding.ICoupledTargetRun,
): (
  step: number,
  frame: IAutoMoviePhysicalFrame,
  previous: IAutoMoviePhysicalFrame | undefined,
) => IAutoMovieResult<AutoMovieEnginePhysics.IBindPhysicalKinematicFrameResult, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError> {
  const floor: number = input.floor - input.contactTolerance!;
  const velocityBetween = preparePhysicalTargetVelocity(input.rate);
  const prepared: readonly IBindPhysicalKinematicFrameBody[] =
    input.bodies.map((body): IBindPhysicalKinematicFrameBody => ({
      body,
      supports: preparePhysicalContactSupportGoals(
        body,
        input.floor,
        input.contactTolerance!,
        input.rate,
      ),
      plan: preparePlanPhysicalContactTargets({
        body: body.id,
        profiles,
        selfAvoidance: body.selfAvoidance,
        geometry,
        floor,
      }),
      // Each contact binding's two colliders, by the step that binds them.
      contacts: body.targets.map((target) =>
        (target.bindings ?? []).flatMap(
          (binding): IBindPhysicalKinematicFrameContact[] => {
            if (binding.kind !== "contact") return [];
            const source: IAutoMoviePhysicalShape = body.profile.segments
              .find(
                (segment: IAutoMoviePhysicalSegment): boolean =>
                  segment.bone === binding.source.bone,
              )!
              .shapes.find(
                (shape: IAutoMoviePhysicalShape): boolean =>
                  shape.id === binding.source.shape,
              )!;
            const other: IAutoMoviePhysicalShape = profiles[
              binding.target.body
            ]!.segments.find(
              (segment: IAutoMoviePhysicalSegment): boolean =>
                segment.bone === binding.target.bone,
            )!.shapes.find(
              (shape: IAutoMoviePhysicalShape): boolean =>
                shape.id === binding.target.shape,
            )!;
            const a = { body: body.id, bone: binding.source.bone, shape: source };
            const b = { body: binding.target.body, bone: binding.target.bone, shape: other };
            return [{
              source: a,
              target: b,
              contact: preparePhysicalGeometryContact(
                geometry,
                preparePhysicalGeometryShape(geometry, a),
                preparePhysicalGeometryShape(geometry, b),
              ),
            }];
          },
        ),
      ),
    }));
  const prepareAdmission = coupling === undefined
    ? undefined
    : preparePhysicalContactBindingAdmission(input.bodies);
  const groups:
    | readonly (readonly IBindPhysicalKinematicFrameGroup[] | undefined)[]
    | undefined = coupling?.schedule.map((scheduled, step) =>
    scheduled?.map((group): IBindPhysicalKinematicFrameGroup => {
      const refused: boolean =
        group.step !== step ||
        group.bodies.some(
          (body: IAutoMoviePhysicalSimulationInput.IBody): boolean =>
            !input.bodies.includes(body) ||
            body.targets[step]?.coupledGroup !== group.group,
        );
      return {
        group,
        refused,
        fit: refused
          ? undefined
          : prepareFitPhysicalCoupledTargetGroup(
              group,
              { scene: input, geometry, floor },
              prepareAdmission!,
            ),
        members: group.bodies.map(
          (body): IBindPhysicalKinematicFrameBody =>
            prepared[input.bodies.indexOf(body)]!,
        ),
      };
    }),
  );
  return (
    step: number,
    frame: IAutoMoviePhysicalFrame,
    previous: IAutoMoviePhysicalFrame | undefined,
  ): IAutoMovieResult<AutoMovieEnginePhysics.IBindPhysicalKinematicFrameResult, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError> => {
    // Evaluate all relationships against the same pre-binding snapshot.
    const actual: IAutoMoviePhysicalFrame["bodies"] = frame.bodies;
    const t: number = step / input.rate;
    const scheduled = groups?.[step];
    const fits: IFitPhysicalCoupledTargetGroupResult[] | undefined =
      scheduled === undefined ? undefined : [];
    if (scheduled !== undefined)
      for (const { group, refused, fit, members } of scheduled) {
        if (refused)
          return missingGroup(group.group, group.members,
            "The admitted group does not match this frame's authored targets.");
        const fitted = fit!(
          {
            actual,
            members: members.map(
              ({
                body,
                supports,
              }): Parameters<
                ReturnType<typeof prepareFitPhysicalCoupledTargetGroup>
              >[0]["members"][number] => {
                const target: IAutoMoviePhysicalSimulationInput.ITarget =
                  body.targets[step]!;
                return {
                  body: body.id,
                  target,
                  supports: supports(target, t, step),
                };
              },
            ),
          },
          t,
        );
        if (!fitted.success) return { ...fitted, value: { frame, contacts: [] } };
        fits!.push(fitted.value);
      }

    const bodies: IAutoMoviePhysicalFrame["bodies"] = Object.assign(
      Object.create(null),
      actual,
    );
    for (const { body, supports, plan } of prepared) {
      const target: IAutoMoviePhysicalSimulationInput.ITarget = body.targets[step]!;
      const coupled: IAutoMoviePoses | undefined = fits
        ?.filter((fit): boolean => Object.hasOwn(fit.targets, body.id))
        .at(-1)?.targets[body.id];
      if (target.coupledGroup !== undefined && coupled === undefined)
        return missingGroup(target.coupledGroup, [body.id],
          "The frame requires an admitted coupled target group.");
      if (
        coupled === undefined &&
        !target.bindings?.length &&
        !target.pointBounds?.length &&
        !body.selfAvoidance
      ) continue;
      let planned: IAutoMoviePoses;
      if (coupled !== undefined) planned = coupled;
      else {
        const outcome = plan({
          targets: target.segments,
          actual,
          bindings: target.bindings ?? [],
          pointBounds: target.pointBounds,
          supports: supports(target, t, step),
        });
        if (!outcome.success)
          return {
            ...outcome,
            value: { frame, contacts: [] },
            errors: outcome.errors.map((error): IAutoMoviePhysicalSimulationError => ({
              ...error,
              location: { ...error.location, subject: body.id, filmTime: t },
            })),
          };
        planned = outcome.value.targets;
      }
      const segments: Record<string, IAutoMoviePhysicalSegmentState> = Object.create(null);
      for (const [bone, pose] of Object.entries(planned)) {
        const sampled: ReturnType<typeof velocityBetween> =
          velocityBetween(previous?.bodies[body.id]?.[bone] ?? pose, pose);
        segments[bone] = {
          ...pose,
          velocity: sampled.velocity,
          angularVelocity: sampled.angularVelocity,
        };
      }
      bodies[body.id] = segments;
    }
    const contacts: IAutoMovieContactReceipt[] = [];
    for (const body of prepared)
      for (const { source, target, contact } of body.contacts[step]!) {
        const receipt: IAutoMovieContactReceipt | null = contact(
          bodies[source.body]![source.bone]!,
          bodies[target.body]![target.bone]!,
          frame.time,
        );
        if (receipt && !contacts.some((found): boolean => found.id === receipt.id))
          contacts.push(receipt);
      }
    return {
      success: true,
      value: {
        frame: { ...frame, bodies },
        contacts,
        ...(fits === undefined ? {} : { fits: fits.map((fit) => fit.report) }),
      },
    };

    function missingGroup(
      group: string,
      members: readonly string[],
      detail: string,
    ): IAutoMovieResult.IFailure<
      AutoMovieEnginePhysics.IBindPhysicalKinematicFrameResult,
      IAutoMoviePhysicalCoupledTargetError
    > {
      return {
        success: false,
        value: { frame, contacts: [] },
        errors: [reportPhysicalCoupledTargetError({
          step, group, members, kind: "refused", reason: "declaration", detail,
        }, t)],
      };
    }
  };
}
