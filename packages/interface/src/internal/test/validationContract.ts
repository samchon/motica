import type {
  IAutoMovieActingRhythmError,
  IAutoMovieArchetypeError,
  IAutoMovieAuthoringDiagnostic,
  IAutoMovieBuiltRoute,
  IAutoMovieBuiltRouteDimensionError,
  IAutoMovieBuiltRouteUnreachable,
  IAutoMovieCameraError,
  IAutoMovieCaptureClockError,
  IAutoMovieCaptureObservationError,
  IAutoMovieCollisionError,
  IAutoMovieConicApproximation,
  IAutoMovieConstraintError,
  IAutoMovieConstraintValidation,
  IAutoMovieConstructionSharedLoop,
  IAutoMovieCut,
  IAutoMovieError,
  IAutoMovieErrorBase,
  IAutoMovieGeometryError,
  IAutoMovieInspectionError,
  IAutoMovieInspectionCameraRecordError,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieLoftViewSource,
  IAutoMovieMotionError,
  IAutoMovieNavigationWalkCrossingError,
  IAutoMovieNavigationWalkStationaryError,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalPlaybackError,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieProductionCheckValidation,
  IAutoMovieRecoveryError,
  IAutoMovieRetainedRootError,
  IAutoMovieRouteAttempt,
  IAutoMovieRouteError,
  IAutoMovieScheduleCallbackError,
  IAutoMovieScheduleError,
  IAutoMovieSemanticMaskError,
  IAutoMovieSolidMeshPlan,
  IAutoMovieSolidMeshPlanPartitionError,
  IAutoMovieSweptCapsuleCollision,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
  IAutoMovieViewOutline,
} from "../../index";

interface IRequested {
  readonly seconds: number;
}

type Assert<T extends true> = T;
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2)
  ? true
  : false;

type Result = IAutoMovieResult<IRequested, IAutoMovieMotionError>;
type WithNullFallback = IAutoMovieResult<IRequested, IAutoMovieMotionError, null>;
type DomainError =
  | IAutoMovieActingRhythmError
  | IAutoMovieArchetypeError
  | IAutoMovieAuthoringDiagnostic
  | IAutoMovieCameraError
  | IAutoMovieCollisionError
  | IAutoMovieConstraintError
  | IAutoMovieGeometryError
  | IAutoMovieInspectionError
  | IAutoMovieMotionError
  | IAutoMoviePhysicalCoupledTargetError
  | IAutoMoviePhysicalPlaybackError
  | IAutoMoviePhysicalSimulationError
  | IAutoMovieRecoveryError
  | IAutoMovieRouteError
  | IAutoMovieScheduleCallbackError
  | IAutoMovieScheduleError
  | IAutoMovieSemanticMaskError
  | IAutoMovieTrajectoryIntegrationError
  | IAutoMovieVideoEncodingError;

type SuccessBranch = Pick<IAutoMovieResult.ISuccess<unknown>, "success">;
type FailureBranch = Pick<IAutoMovieResult.IFailure<unknown>, "success">;
type ByDomain<Domain extends string> = Pick<IAutoMovieErrorBase<Domain>, "domain">;
type ByKind<Kind extends string> = Pick<IAutoMovieErrorBase<string, Kind>, "kind">;

interface IPartitionType {
  readonly type: "partition";
}

/** Verify the public result branches and finding discriminants. */
export interface IValidationContract {
  readonly domains: Assert<Equal<IAutoMovieError, DomainError>>;
  readonly mapperKeys: Assert<Equal<keyof IAutoMovieError.Mapper, IAutoMovieError["domain"]>>;
  readonly authoringFinding: Assert<Equal<IAutoMovieError.Mapper["authoring"], IAutoMovieAuthoringDiagnostic>>;
  readonly coupledTargetFinding: Assert<Equal<IAutoMovieError.Mapper["physical-coupled-target"], IAutoMoviePhysicalCoupledTargetError>>;
  readonly playbackFinding: Assert<Equal<IAutoMovieError.Mapper["physical-playback"], IAutoMoviePhysicalPlaybackError>>;
  readonly physicalSimulationFinding: Assert<Equal<
    IAutoMovieError.Mapper["physical-simulation"], IAutoMoviePhysicalSimulationError
  >>;
  readonly scheduleFindings: Assert<Equal<IAutoMovieError.Mapper["schedule"], IAutoMovieScheduleError | IAutoMovieScheduleCallbackError>>;
  readonly semanticMaskFinding: Assert<Equal<IAutoMovieError.Mapper["semantic-mask"], IAutoMovieSemanticMaskError>>;
  readonly trajectoryIntegrationFinding: Assert<Equal<IAutoMovieError.Mapper["trajectory-integration"], IAutoMovieTrajectoryIntegrationError>>;
  readonly semanticMaskKinds: Assert<Equal<IAutoMovieSemanticMaskError["kind"],
    "unsupported" | "invalid" | "digest-mismatch" | "capacity" | "duplicate-identity"
  >>;
  readonly onlyRegisteredDomains: Assert<Equal<IAutoMovieErrorBase<"outside", "arbitrary"> extends IAutoMovieError ? true : false, false>>;
  readonly motionRequiresDomainFields: Assert<Equal<IAutoMovieErrorBase<"motion", "parameter"> extends IAutoMovieError ? true : false, false>>;
  readonly defaultFailureErrors: Assert<Equal<Extract<IAutoMovieResult<IRequested>, FailureBranch>["errors"], readonly IAutoMovieError[]>>;
  readonly successValue: Assert<Equal<Extract<Result, SuccessBranch>["value"], IRequested>>;
  readonly successShape: Assert<Equal<Extract<Result, SuccessBranch>, IAutoMovieResult.ISuccess<IRequested, IAutoMovieMotionError>>>;
  readonly failureShape: Assert<Equal<Extract<Result, FailureBranch>, IAutoMovieResult.IFailure<IRequested, IAutoMovieMotionError>>>;
  readonly successWarnings: Assert<Equal<Extract<Result, SuccessBranch>["warnings"], readonly IAutoMovieMotionError[] | undefined>>;
  readonly noSuccessErrors: Assert<Equal<"errors" extends keyof Extract<Result, SuccessBranch> ? true : false, false>>;
  readonly noDataAlias: Assert<Equal<"data" extends keyof Result ? true : false, false>>;
  readonly noFailureReason: Assert<Equal<"reason" extends keyof Extract<Result, FailureBranch> ? true : false, false>>;
  readonly failureValue: Assert<Equal<Extract<Result, FailureBranch>["value"], IRequested>>;
  readonly failureRequiresValue: Assert<Equal<Omit<Extract<Result, FailureBranch>, "value"> extends Result ? true : false, false>>;
  readonly failureErrors: Assert<Equal<Extract<Result, FailureBranch>["errors"], readonly IAutoMovieMotionError[]>>;
  readonly nullFallbackSuccess: Assert<Equal<Extract<WithNullFallback, SuccessBranch>["value"], IRequested>>;
  readonly nullFallbackShape: Assert<Equal<Extract<WithNullFallback, FailureBranch>, IAutoMovieResult.IFailure<null, IAutoMovieMotionError>>>;
  readonly noFallbackProperty: Assert<Equal<"fallback" extends keyof Extract<WithNullFallback, FailureBranch> ? true : false, false>>;
  readonly failureWarnings: Assert<Equal<Extract<Result, FailureBranch>["warnings"], readonly IAutoMovieMotionError[] | undefined>>;
  readonly cutValue: Assert<Equal<Exclude<Extract<IAutoMovieCut, SuccessBranch>["value"], null>, IAutoMovieCut.IData>>;
  readonly builtRouteSuccess: Assert<Equal<
    Extract<IAutoMovieBuiltRoute.IResult, SuccessBranch>["value"],
    IAutoMovieRouteAttempt.IComplete<IAutoMovieBuiltRoute.IRoute>
  >>;
  readonly builtRouteFallback: Assert<Equal<
    Extract<IAutoMovieBuiltRoute.IResult, FailureBranch>["value"],
    IAutoMovieRouteAttempt.IPartial<IAutoMovieBuiltRoute.IRoute> | IAutoMovieRouteAttempt.IUnavailable | null
  >>;
  readonly builtRouteAttempt: Assert<Equal<IAutoMovieBuiltRoute.IResult["value"], IAutoMovieBuiltRoute.IRouteAttempt>>;
  readonly sweptCapsuleSuccess: Assert<Equal<
    Extract<IAutoMovieSweptCapsuleCollision.IResult, SuccessBranch>["value"],
    IAutoMovieSweptCapsuleCollision.IClear | IAutoMovieSweptCapsuleCollision.ISampled
  >>;
  readonly sweptCapsuleDeferred: Assert<Equal<
    Extract<IAutoMovieSweptCapsuleCollision.IResult, FailureBranch>["value"],
    IAutoMovieSweptCapsuleCollision.IDeferred
  >>;
  readonly conicValue: Assert<Equal<
    Extract<IAutoMovieConicApproximation.IResult, SuccessBranch>["value"],
    Extract<IAutoMovieConicApproximation.IResult, FailureBranch>["value"]
  >>;
  readonly routeConstraint: Assert<Equal<Extract<IAutoMovieBuiltRoute.IError, ByDomain<"constraint">>, IAutoMovieBuiltRouteDimensionError>>;
  readonly routeUnreachable: Assert<Equal<Extract<IAutoMovieBuiltRoute.IError, ByKind<"unreachable">>, IAutoMovieBuiltRouteUnreachable>>;
  readonly constraintValue: Assert<Equal<IAutoMovieConstraintValidation["value"], null>>;
  readonly constraintErrors: Assert<Equal<Extract<IAutoMovieConstraintValidation, FailureBranch>["errors"], readonly IAutoMovieConstraintError[]>>;
  readonly motionDomain: Assert<Equal<Extract<IAutoMovieError, ByDomain<"motion">>, IAutoMovieMotionError>>;
  readonly archetypeDomain: Assert<Equal<Extract<IAutoMovieError, ByDomain<"archetype">>, IAutoMovieArchetypeError>>;
  readonly constraintDomain: Assert<Equal<Extract<IAutoMovieError, ByDomain<"constraint">>, IAutoMovieConstraintError>>;
  readonly geometryDomain: Assert<Equal<Extract<IAutoMovieError, ByDomain<"geometry">>, IAutoMovieGeometryError>>;
  readonly recoveryDomain: Assert<Equal<Extract<IAutoMovieError, ByDomain<"recovery">>, IAutoMovieRecoveryError>>;
  readonly recoveryCancellation: Assert<Equal<
    Extract<IAutoMovieError.Mapper["recovery"]["kind"], "cancelled">,
    IAutoMovieRecoveryError.ICancelled["kind"]
  >>;
  readonly videoEncodingDomain: Assert<Equal<IAutoMovieError.Mapper["video-encoding"], IAutoMovieVideoEncodingError>>;
  readonly videoEncodingKinds: Assert<Equal<
    IAutoMovieError.Mapper["video-encoding"]["kind"],
    "clock" | "frame-rate" | "raster" | "audio" | "controls" | "preview-range" | "draw" | "encode" | "delivery" | "cleanup"
  >>;
  readonly routeDomain: Assert<Equal<Extract<IAutoMovieError, ByDomain<"route">>, IAutoMovieRouteError>>;
  readonly cameraDomain: Assert<Equal<Extract<IAutoMovieError, ByDomain<"camera">>, IAutoMovieCameraError>>;
  readonly rhythmDomain: Assert<Equal<Extract<IAutoMovieError, ByDomain<"rhythm">>, IAutoMovieActingRhythmError>>;
  readonly inspectionDomain: Assert<Equal<Extract<IAutoMovieError, ByDomain<"inspection">>, IAutoMovieInspectionError>>;
  readonly nullFallbackWarnings: Assert<Equal<Extract<WithNullFallback, FailureBranch>["warnings"], readonly IAutoMovieMotionError[] | undefined>>;
  readonly productionResult: Assert<Result extends IAutoMovieProductionCheckValidation.IResult ? true : false>;
  readonly productionNullFallback: Assert<WithNullFallback extends IAutoMovieProductionCheckValidation.IResult ? true : false>;
  readonly motionPerformer: Assert<Equal<Extract<IAutoMovieError, ByDomain<"motion">>["performer"], string>>;
  readonly archetypeName: Assert<Equal<Extract<IAutoMovieError, ByDomain<"archetype">>["archetype"], string>>;
  readonly constraintNode: Assert<Equal<Extract<IAutoMovieError, ByDomain<"constraint">>["node"], string | undefined>>;
  readonly cameraShot: Assert<Equal<Extract<IAutoMovieError, ByDomain<"camera">>["shot"], string>>;
  readonly rhythmSpan: Assert<Equal<IAutoMovieError.Mapper["rhythm"]["span"], IAutoMovieInspectionDiagnostics.IInterval>>;
  readonly cameraSpan: Assert<Equal<IAutoMovieError.Mapper["camera"]["span"], IAutoMovieInspectionDiagnostics.IInterval | undefined>>;
  readonly routeKinds: Assert<Equal<Extract<IAutoMovieError, ByDomain<"route">>["kind"], "cramped" | "crossing" | "lowHeadroom" | "offFloor" | "stationary" | "unavailable" | "unreachable">>;
  readonly routeCrossing: Assert<Equal<Extract<IAutoMovieError.Mapper["route"], ByKind<"crossing">>, IAutoMovieNavigationWalkCrossingError>>;
  readonly routeStationary: Assert<Equal<Extract<IAutoMovieError.Mapper["route"], ByKind<"stationary">>, IAutoMovieNavigationWalkStationaryError>>;
  readonly inspectionKinds: Assert<Equal<Extract<IAutoMovieError, ByDomain<"inspection">>["kind"],
    | "camera-record"
    | "view-request"
    | "near-clip"
    | "near-surface"
    | "frame-edge"
    | "placed-pixels"
    | "capture-admission"
    | "capture-record"
    | "retained-root"
    | "retained-frame"
    | "delivery-decode">>;
  readonly cameraRecordKind: Assert<Equal<Extract<IAutoMovieInspectionError, IAutoMovieInspectionCameraRecordError>["kind"], "camera-record">>;
  readonly captureClockType: Assert<Equal<Extract<IAutoMovieInspectionError, IAutoMovieCaptureClockError>["type"], "clock">>;
  readonly captureObservationCause: Assert<Equal<Extract<IAutoMovieInspectionError, IAutoMovieCaptureObservationError>["cause"], "missing" | "unfinished" | "malformed">>;
  readonly retainedRootDetail: Assert<Equal<Extract<IAutoMovieInspectionError, IAutoMovieRetainedRootError>["detail"], IAutoMovieRetainedRootError["detail"]>>;
  readonly outlineErrors: Assert<Equal<Extract<IAutoMovieViewOutline.IResult, FailureBranch>["errors"], readonly IAutoMovieViewOutline.IError[]>>;
  readonly loftSource: Assert<Equal<Extract<IAutoMovieLoftViewSource.IResult, SuccessBranch>["value"], IAutoMovieLoftViewSource.ISource>>;
  readonly solidMeshPartition: Assert<Equal<Extract<IAutoMovieSolidMeshPlan.IError, IPartitionType>, IAutoMovieSolidMeshPlanPartitionError>>;
  readonly constructionLoop: Assert<Equal<Exclude<Extract<IAutoMovieConstructionSharedLoop.IResult, SuccessBranch>["value"], null>, IAutoMovieConstructionSharedLoop.IPrepared>>;
}
