import * as THREE from 'three';

const tmp = new THREE.Object3D();
tmp.rotation.order = 'YXZ';

export const unitBox = new THREE.BoxGeometry(1, 1, 1);

/** Instanced unit box; each instance is positioned and scaled with put(). */
export function instancedBox(mat: THREE.Material, count: number): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(unitBox, mat, count);
  m.frustumCulled = false;
  return m;
}

export function put(
  mesh: THREE.InstancedMesh,
  i: number,
  x: number, y: number, z: number,
  sx: number, sy: number, sz: number,
  rx = 0, ry = 0, rz = 0,
): void {
  tmp.position.set(x, y, z);
  tmp.rotation.set(rx, ry, rz);
  tmp.scale.set(sx, sy, sz);
  tmp.updateMatrix();
  mesh.setMatrixAt(i, tmp.matrix);
}
