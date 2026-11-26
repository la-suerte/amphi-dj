import * as THREE from 'three';
import { BEAM_FADE, COLORS } from '../constants';
import { clamp } from '../util/math';

const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();

/** Additive light cone with a gradient (bright at the source, soft edges) and an optional hot-spot. */
export class Beam {
  readonly root = new THREE.Group();
  private mat: THREE.ShaderMaterial;
  private hot?: THREE.Mesh;
  private hotMat?: THREE.MeshBasicMaterial;

  constructor(color: number, length: number, radius: number, hotSpot = true) {
    const g = new THREE.CylinderGeometry(radius, 0.02, length, 18, 1, true);
    g.translate(0, length / 2, 0); // apex at the origin, widening along +Y
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uIntensity: { value: 0 },
        uLength: { value: length },
        uFade0: { value: BEAM_FADE.inner },
        uFade1: { value: BEAM_FADE.outer },
      },
      vertexShader: /* glsl */ `
        uniform float uLength;
        varying vec3 vN; varying vec3 vV; varying float vT;
        void main() {
          vT = position.y / uLength;
          vN = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vV = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uIntensity; uniform float uFade0; uniform float uFade1;
        varying vec3 vN; varying vec3 vV; varying float vT;
        void main() {
          float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
          float along = pow(clamp(1.0 - vT, 0.0, 1.0), 1.3);
          float fade = smoothstep(uFade0, uFade1, length(vV));
          float a = edge * along * uIntensity * 0.55 * fade;
          gl_FragColor = vec4(uColor * 1.4, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.root.add(new THREE.Mesh(g, this.mat));
    if (hotSpot) {
      this.hotMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(COLORS.beamHot).multiplyScalar(2.2),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.hot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), this.hotMat);
      this.root.add(this.hot);
    }
    this.root.visible = false;
  }

  /** level 0..~1.5 (beam brightness), hot = hot-spot scale. */
  set(level: number, hot = 1): void {
    this.mat.uniforms.uIntensity.value = level;
    this.root.visible = level > 0.01;
    if (this.hot && this.hotMat) {
      this.hot.scale.setScalar(hot);
      this.hotMat.opacity = clamp(level);
    }
  }

  aim(dir: THREE.Vector3): void {
    this.root.quaternion.setFromUnitVectors(UP, tmp.copy(dir).normalize());
  }
}
