import * as THREE from 'three';
import { WEAPON_SPECS } from './rules';
import { WeaponId, WeaponPickupData } from './types';

export function buildWeaponMesh(weaponId: Exclude<WeaponId, 'fists'> | 'cash' | 'medkit'): THREE.Group {
  const group = new THREE.Group();

  if (weaponId === 'cash') {
    const stackMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45, metalness: 0.15 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.5 });
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), stackMat);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.25), bandMat);
    group.add(bill, band);
    return group;
  }

  if (weaponId === 'medkit') {
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const crossMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.26), boxMat);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.28), crossMat);
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.28), crossMat);
    group.add(body, hBar, vBar);
    return group;
  }

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.78,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: WEAPON_SPECS[weaponId].color,
    roughness: 0.28,
    metalness: 0.65,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f2f,
    roughness: 0.78,
    metalness: 0.1,
  });

  if (weaponId === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.3), darkMetal);
    slide.position.set(0, 0.08, 0.06);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 8), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.08, 0.22);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.14, 0.08), gripMat);
    grip.position.set(0, 0, -0.02);
    grip.rotation.x = 0.2;
    group.add(slide, barrel, grip);
  } else if (weaponId === 'rifle') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.54), darkMetal);
    body.position.set(0, 0.06, 0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.08, 0.5);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.22), accentMat);
    stock.position.set(0, 0.04, -0.18);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.18, 0.08), accentMat);
    mag.position.set(0, -0.06, 0.18);
    mag.rotation.x = 0.22;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.12), darkMetal);
    sight.position.set(0, 0.13, 0.1);
    group.add(body, barrel, stock, mag, sight);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.44), darkMetal);
    body.position.set(0, 0.06, 0.12);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.48, 10), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.08, 0.45);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.22), accentMat);
    pump.position.set(0, 0.03, 0.38);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.12, 0.26), gripMat);
    stock.position.set(0, 0.02, -0.18);
    stock.rotation.x = 0.12;
    group.add(body, barrel, pump, stock);
  }

  return group;
}

export interface PickupObject3D {
  data: WeaponPickupData;
  group: THREE.Group;
  model: THREE.Group;
  ring: THREE.Mesh;
}

export function createWeaponPickups(
  scene: THREE.Scene,
  contactShadowTexture: THREE.Texture,
): PickupObject3D[] {
  const spots: Array<{ id: string; weaponId: WeaponPickupData['weaponId']; x: number; z: number }> = [
    { id: 'pk_pistol_spawn', weaponId: 'pistol', x: 14, z: -10 },
    { id: 'pk_rifle_plaza', weaponId: 'rifle', x: 24, z: 22 },
    { id: 'pk_shotgun_shop', weaponId: 'shotgun', x: -24, z: -20 },
    { id: 'pk_pistol_safehouse', weaponId: 'pistol', x: -36, z: 34 },
    { id: 'pk_rifle_north', weaponId: 'rifle', x: 6, z: -92 },
    { id: 'pk_shotgun_pier', weaponId: 'shotgun', x: 112, z: -6 },
    // Dollar Cash & Medkit Drops across the expanded city
    { id: 'pk_cash_1', weaponId: 'cash', x: -12, z: -42 },
    { id: 'pk_cash_2', weaponId: 'cash', x: 48, z: -48 },
    { id: 'pk_cash_3', weaponId: 'cash', x: -54, z: 48 },
    { id: 'pk_cash_4', weaponId: 'cash', x: 96, z: 44 },
    { id: 'pk_cash_5', weaponId: 'cash', x: 118, z: 6 },
    { id: 'pk_med_1', weaponId: 'medkit', x: 18, z: -38 },
    { id: 'pk_med_2', weaponId: 'medkit', x: -48, z: -48 },
    { id: 'pk_med_3', weaponId: 'medkit', x: 52, z: 54 },
  ];

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTexture,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  return spots.map((spot) => {
    const data: WeaponPickupData = {
      id: spot.id,
      weaponId: spot.weaponId,
      x: spot.x,
      y: 0.85,
      z: spot.z,
      collected: false,
      respawnTimer: 0,
    };

    const group = new THREE.Group();
    group.position.set(spot.x, 0, spot.z);

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;

    const ringHex =
      spot.weaponId === 'cash'
        ? '#22c55e'
        : spot.weaponId === 'medkit'
          ? '#ef4444'
          : WEAPON_SPECS[spot.weaponId].color;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 24),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(ringHex),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;

    const model = buildWeaponMesh(spot.weaponId);
    model.scale.setScalar(spot.weaponId === 'cash' || spot.weaponId === 'medkit' ? 1.55 : 1.85);
    model.position.y = 0.85;

    group.add(shadow, ring, model);
    scene.add(group);

    return { data, group, model, ring };
  });
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

export class PooledParticleSystem {
  private mesh: THREE.InstancedMesh;
  private slots: ParticleSlot[] = [];
  private cursor = 0;
  private readonly capacity = 160;
  private dummy = new THREE.Object3D();
  private color = new THREE.Color();

  constructor(scene: THREE.Scene) {
    const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < this.capacity; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.3,
        scale: 0,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.color.setHex(0xfbbf24));
    }
    scene.add(this.mesh);
  }

  public burst(x: number, y: number, z: number, count: number, hexColor: number, speed = 5.5) {
    this.color.setHex(hexColor);
    for (let i = 0; i < count; i++) {
      const slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      const theta = Math.random() * Math.PI * 2;
      const up = 0.3 + Math.random() * 1.1;
      const spd = speed * (0.4 + Math.random() * 0.7);
      slot.vx = Math.cos(theta) * spd;
      slot.vy = up * spd * 0.65;
      slot.vz = Math.sin(theta) * spd;
      slot.life = 0;
      slot.maxLife = 0.22 + Math.random() * 0.22;
      slot.scale = 0.7 + Math.random() * 0.8;
      this.mesh.setColorAt(this.cursor === 0 ? this.capacity - 1 : this.cursor - 1, this.color);
    }
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  public update(dt: number) {
    let dirty = false;
    for (let i = 0; i < this.capacity; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      dirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      s.vy -= 14 * dt;
      s.x += s.vx * dt;
      s.y = Math.max(0.05, s.y + s.vy * dt);
      s.z += s.vz * dt;
      const remain = 1 - s.life / s.maxLife;
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.scale.setScalar(s.scale * remain);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
