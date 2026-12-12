import type {
  IAutoMovieRenderTextureTarget,
  IAutoMovieSceneShadows,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IGuardSceneShadowRetirementAttempt } from "../internal/environment-lighting/IGuardSceneShadowRetirementAttempt";
import { applyShadowParticipation } from "../internal/environment-lighting/applyShadowParticipation";
import { assertSceneShadowProfile } from "../internal/environment-lighting/assertSceneShadowProfile";
import { guardShadowRetirement } from "../internal/environment-lighting/guardShadowRetirement";
import { invalidateShadowPrograms } from "../internal/environment-lighting/invalidateShadowPrograms";
import { readSceneShadowTextureTargets } from "../internal/environment-lighting/readSceneShadowTextureTargets";
import { readShadowCubeDepth } from "../internal/environment-lighting/readShadowCubeDepth";
import { resetSceneShadowTargets } from "../internal/environment-lighting/resetSceneShadowTargets";
import { retireShadowCubeDepth } from "../internal/environment-lighting/retireShadowCubeDepth";
import type { IAutoMovieRenderFramebufferRenderer } from "./IAutoMovieRenderFramebufferRenderer";
import type { IAutoMovieRenderShadowRetirementHost } from "./IAutoMovieRenderShadowRetirementHost";
import type { IAutoMovieRenderShadowTextureHost } from "./IAutoMovieRenderShadowTextureHost";

/** Public operations for Auto Movie Scene Shadow. */
export namespace AutoMovieRenderSceneShadow {
  /** Guard retirement and later reads while shadow resources are uncertain. */
  export function guardRetirement(
    scene: THREE.Scene | undefined,
    renderer: IAutoMovieRenderShadowRetirementHost,
    attempt?: IGuardSceneShadowRetirementAttempt,
  ): void {
    guardShadowRetirement(scene, renderer, attempt);
  }

  /**
   * Retire every scene light's retained shadow attachment after a filter
   * change.
   *
   * PCF comparison depth and VSM ordinary depth/distribution attachments are
   * different GPU products. Three's previous filter is renderer-global while
   * targets belong to individual lights, so a light hidden during a switch can
   * retain the wrong product. Include hidden lights, clear public target slots,
   * and mark their next shadow draw dirty. Disposal attempts every unique
   * target and depth texture even if an independent resource listener fails.
   * Retained targets belong exclusively to this renderer context and the
   * scene's complete light population. External depth borrowers must be
   * detached before retirement; an observable caller destination borrowing
   * these resources is rejected before mutation. Native cube depth is queried
   * before disposal and its still-live handle is released once without changing
   * SDK bookkeeping. A cube depth with version zero is known uninitialized in
   * Three r186 and is disposed without binding or allocating it. Positive
   * version is not evidence of GPU residency; all other queried cubes must be
   * actual retained draws in this context, not manually assigned CPU-only maps
   * dirtied with needsUpdate.
   */
  export function resetTargets(
    scene: THREE.Scene,
    renderer: IAutoMovieRenderFramebufferRenderer &
      IAutoMovieRenderShadowRetirementHost,
  ): void {
    resetSceneShadowTargets(scene, renderer);
  }

  /**
   * Describe retained light targets and required native shadow factory bounds.
   * Hidden and noncasting lights keep their actual retained map/blur rows. An
   * enabled caster whose next factory differs also supplies a distinct planned
   * row; this conservative phase union is neither an observed GLuint count nor
   * a claim that every retained and planned attachment is simultaneously live.
   * Supply the scene's effective policy before configuring its render pass,
   * null for a pass that draws no shadow map; omitted, the host's current
   * shadow-map state selects the native VSM or PCF allocator family. The
   * Engine's shadow profile remains the single policy owner.
   * Caller scope and light keys identify distinct retained light-owned slots;
   * include each scope once when assembling a context's renderTargets closure.
   */
  export function readTextureTargets(
    scope: string,
    renderer: IAutoMovieRenderShadowTextureHost,
    lights: ReadonlyMap<string, THREE.Light>,
    effectiveShadows?: IAutoMovieSceneShadows | null,
  ): IAutoMovieRenderTextureTarget[] {
    return readSceneShadowTextureTargets(
      scope,
      renderer,
      lights,
      effectiveShadows,
    );
  }

  /**
   * Say which objects cast a shadow and which receive one.
   *
   * `stageScene` validates a light's `castShadow` and refuses shadow settings
   * without it; the render inventory counts casters and its budget constrains
   * that count. {@link buildLight} applies the flag and shadow camera settings,
   * while {@link applyRendererEnvironment} sets the renderer shadow policy
   * reversibly. This adapter supplies the remaining mesh participation flags;
   * enabled maps and casting lights alone do not make a mesh participate.
   *
   * That absence is not visible as an absence. A benchmark authored a fascia
   * and soffit band with a deliberate dark recess above the wall, and the
   * darkening reads as a shadow in every captured frame while being nothing but
   * geometry and material response to light direction. Building the appearance
   * out of geometry is what an author reaches for when the mechanism is missing
   * and no gate says it is missing.
   *
   * The requirement asks for caster and receiver to be **distinguished** rather
   * than blanket-enabled, and the product knows the difference at exactly one
   * place, which is here. A model's parts are solids: they cast and they
   * receive, except that a mesh with a blended (transparent) material receives
   * but does not cast, since a shadow map draws it fully opaque. The standable
   * surfaces under {@link AutoMovieRenderSpaceGroupName} are open patches for
   * structural guides and optional flat color. They neither cast nor receive. A
   * volume-free patch casting onto its own plane produces depth acne, and its
   * basic material has no shadow response. Objects without geometry are
   * untouched.
   *
   * Exported, and separate from {@link buildScene}, for the reason
   * {@link applySceneFog} is: a host that assembles its own scene graph — a
   * production's film page, which is what the offline renderer captures — must
   * make the same call, or it captures a production whose shadows were declared
   * and never drawn.
   *
   * A scene that declares no shadows is unaffected. `three.js` compiles no
   * shadow code and renders no depth pass while `renderer.shadowMap.enabled` is
   * false, so these flags are inert until a production turns shadows on, and
   * only such a production sees its frames change.
   */
  export function applyParticipation(root: THREE.Object3D): void {
    applyShadowParticipation(root);
  }

  /**
   * Admit an actual scene's punctual shadow casters through the Engine profile.
   * Include hidden lights because their retained targets can participate in a
   * later sample. Runtime names, or native UUIDs when unnamed, identify this
   * scene projection; its light-array paths are not authored AST positions.
   * Area and ambient lights have no punctual shadow product. The caller
   * resolves effective renderer policy before any mutable pass state or GPU
   * allocation; null is a pass that draws no shadow map.
   */
  export function assertProfile(
    scene: THREE.Scene,
    shadows: IAutoMovieSceneShadows | null,
  ): void {
    assertSceneShadowProfile(scene, shadows);
  }

  /**
   * Invalidate unique scene materials after the effective shadow enablement or
   * filter changes. Three's program keys include shadow state, but changing the
   * renderer flag alone does not always reevaluate an existing material
   * program. The public needsUpdate boundary makes that changed state
   * observable without touching SDK methods or caches. Shared materials are
   * marked only once.
   */
  export function invalidatePrograms(scene: THREE.Scene): void {
    invalidateShadowPrograms(scene);
  }

  /**
   * Read a native cube shadow target's owned depth handle through its
   * framebuffer. The target is a retained shadow draw resource, not an
   * unallocated authored target. The SDK exposes shadow maps as generic
   * RenderTarget values; observe their WebGL identity before binding rather
   * than asserting a cube subtype's unrelated texture-array type. Native
   * queries avoid private properties. Restore the caller's target, face and mip
   * even when binding or the query fails. A depth version of zero proves that
   * this r186 native product has never been initialized, so refuse before
   * binding can allocate it. A positive version is not upload evidence: the
   * retained-draw, exact-context precondition remains the caller's
   * responsibility, including after CPU needsUpdate assignments.
   */
  export function readCubeDepth(
    renderer: IAutoMovieRenderFramebufferRenderer,
    target: THREE.RenderTarget,
  ): WebGLTexture | null {
    return readShadowCubeDepth(renderer, target);
  }

  /**
   * Release a still-live owned cube depth handle after native target disposal.
   * Three r186 allocates cube depth outside its source-upload cache, so public
   * Texture.dispose can clear SDK bookkeeping while leaving this allocation.
   * Check the native lifetime first: an SDK that already released it needs no
   * supplemental delete. Public resetState reconciles native bindings, then the
   * caller's separate target, face and mip are restored independently.
   */
  export function retireCubeDepth(
    renderer: IAutoMovieRenderFramebufferRenderer,
    handle: WebGLTexture,
  ): void {
    retireShadowCubeDepth(renderer, handle);
  }

  /**
   * One shadow retirement that `guardRetirement` runs, with the references it
   * retains if the retirement fails.
   */
  export interface IShadowRetirementAttempt {
    /** The shadow targets and depth textures being retired. */
    resources: readonly (THREE.RenderTarget | THREE.Texture)[];
    /** The native depth textures acquired for the retirement. */
    nativeDepth: readonly WebGLTexture[];
    /** Retire the resources; a throw leaves the renderer's record in place. */
    run: () => void;
  }
}
