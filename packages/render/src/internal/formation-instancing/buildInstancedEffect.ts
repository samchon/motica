import { AutoMovieEngineEffect } from "@automovie/engine";
import type {
  IAutoMovieCompiledEffect,
  IAutoMovieEffectParticle,
  IAutoMovieEffectSample,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderEffectViewerObject } from "../../scene/IAutoMovieRenderEffectViewerObject";
import type { IAutoMovieRenderEffectViewerStats } from "../../scene/IAutoMovieRenderEffectViewerStats";
import { restoreSceneRenderModeOnce } from "../render-modes/restoreSceneRenderModeOnce";
import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";

/**
 * Build a compiled effect as fixed-capacity camera-facing billboard instances.
 * Numeric particles come from the engine's absolute fixed-step sampler. The
 * film host builds one for every effect a film's `shotEffects` declares and
 * updates it at each placement of its shot. The caller removes the mesh from
 * its scene and then releases it with `dispose`.
 */
export function buildInstancedEffect(
  effect: IAutoMovieCompiledEffect,
): IAutoMovieRenderEffectViewerObject {
  const geometry: THREE.PlaneGeometry = new THREE.PlaneGeometry(1, 1);
  const opacity: THREE.InstancedBufferAttribute =
    new THREE.InstancedBufferAttribute(
      new Float32Array(effect.recipe.budget.maxParticles),
      1,
    );
  geometry.setAttribute("automovieOpacity", opacity);
  const material: THREE.ShaderMaterial = new THREE.ShaderMaterial({
    uniforms: {
      automovieColor: { value: new THREE.Color(effect.recipe.particle.color) },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    polygonOffset: effect.recipe.motion.ballistic?.retainStains === true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: `
    attribute float automovieOpacity;
    varying float vAutomovieOpacity;
    varying vec2 vAutomovieUv;
    void main() {
      vAutomovieOpacity = automovieOpacity;
      vAutomovieUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix *
        vec4(position, 1.0);
    }
  `,
    fragmentShader: `
    uniform vec3 automovieColor;
    varying float vAutomovieOpacity;
    varying vec2 vAutomovieUv;
    void main() {
      float radius = length(vAutomovieUv - vec2(0.5));
      float feather = 1.0 - smoothstep(0.28, 0.5, radius);
      gl_FragColor = vec4(automovieColor, vAutomovieOpacity * feather);
    }
  `,
  });
  const mesh: THREE.InstancedMesh<
    THREE.PlaneGeometry,
    THREE.ShaderMaterial,
    THREE.Object3DEventMap
  > = new THREE.InstancedMesh(
    geometry,
    material,
    effect.recipe.budget.maxParticles,
  );
  mesh.name = `effect:${effect.zone}:${effect.id}`;
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  mesh.userData.automovieEffect = {
    zone: effect.zone,
    kind: effect.kind,
    digest: effect.digest,
  };
  const stats: IAutoMovieRenderEffectViewerStats = {
    active: false,
    particles: 0,
    cap: effect.recipe.budget.maxParticles,
    intensity: 0,
  };
  const sampleAt = AutoMovieEngineEffect.prepareSample(effect);
  const center: THREE.Vector3 = new THREE.Vector3(
    (effect.bounds.min.x + effect.bounds.max.x) / 2,
    (effect.bounds.min.y + effect.bounds.max.y) / 2,
    (effect.bounds.min.z + effect.bounds.max.z) / 2,
  );
  const cameraPosition: THREE.Vector3 = new THREE.Vector3();
  const particlePosition: THREE.Vector3 = new THREE.Vector3();
  const matrix: THREE.Matrix4 = new THREE.Matrix4();
  const scale: THREE.Vector3 = new THREE.Vector3();
  const cameraQuaternion: THREE.Quaternion = new THREE.Quaternion();
  const surfaceQuaternion: THREE.Quaternion = new THREE.Quaternion();
  const planeNormal: THREE.Vector3 = new THREE.Vector3(0, 0, 1);
  const surfaceNormal: THREE.Vector3 = new THREE.Vector3();
  return {
    object: mesh,
    stats,
    update(camera: THREE.PerspectiveCamera, time: number): void {
      camera.getWorldPosition(cameraPosition);
      camera.getWorldQuaternion(cameraQuaternion);
      const sample: IAutoMovieEffectSample = sampleAt(
        time,
        cameraPosition.distanceTo(center),
      );
      sample.particles.forEach(
        (particle: IAutoMovieEffectParticle, index: number): void => {
          scale.set(particle.size, particle.size, particle.size);
          matrix.compose(
            particlePosition.set(
              particle.position.x,
              particle.position.y,
              particle.position.z,
            ),
            particle.normal
              ? surfaceQuaternion.setFromUnitVectors(
                  planeNormal,
                  surfaceNormal.set(
                    particle.normal.x,
                    particle.normal.y,
                    particle.normal.z,
                  ),
                )
              : cameraQuaternion,
            scale,
          );
          mesh.setMatrixAt(index, matrix);
          opacity.setX(index, particle.opacity);
        },
      );
      mesh.count = sample.particles.length;
      mesh.visible = sample.active && mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      opacity.needsUpdate = true;
      stats.active = sample.active;
      stats.particles = sample.particles.length;
      stats.intensity = sample.intensity;
    },
    dispose: restoreSceneRenderModeOnce((): void =>
      reportSceneRetirement([
        (): void => geometry.dispose(),
        (): void => material.dispose(),
        (): void => void mesh.dispose(),
      ]),
    ),
  };
}
