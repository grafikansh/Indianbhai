import * as THREE from 'three';
import { clampToWorldBounds, resolveCircleRectCollision } from './rules';
import { RectObstacle, VehicleKind } from './types';

export interface VehicleEntity {
  id: string;
  kind: VehicleKind;
  displayName: string;
  group: THREE.Group;
  wheels: THREE.Object3D[];
  lightBar?: THREE.Mesh;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  maxSpeed: number;
  radius: number;
  occupiedByPlayer: boolean;
  aiDriven: boolean;
  aiLaneAxis: 'x' | 'z';
  aiDirection: 1 | -1;
  aiWaitTimer: number;
}

function buildVehicleMesh(kind: VehicleKind, castShadows: boolean): { group: THREE.Group; wheels: THREE.Object3D[]; lightBar?: THREE.Mesh } {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  let lightBar: THREE.Mesh | undefined;

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.45 });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const makeWheel = (wx: number, wy: number, wz: number, r = 0.36) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.22, 12), wheelMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.24, 8), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    group.add(wg);
    wheels.push(wg);
  };

  if (kind === 'auto') {
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, metalness: 0.15 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.82 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 2.35), blackMat);
    chassis.position.y = 0.62;
    chassis.castShadow = castShadows;
    const lowerBand = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.34, 2.38), yellowMat);
    lowerBand.position.y = 0.45;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 0.7), yellowMat);
    nose.position.set(0, 0.78, 0.95);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.55, 0.08), glassMat);
    windshield.position.set(0, 1.45, 0.95);
    windshield.rotation.x = -0.18;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 2.1), canopyMat);
    roof.position.set(0, 1.82, -0.05);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), headlightMat);
    lamp.position.set(0, 0.85, 1.32);

    group.add(chassis, lowerBand, nose, windshield, roof, lamp);
    makeWheel(0, 0.28, 1.0, 0.28);
    makeWheel(-0.7, 0.28, -0.82, 0.28);
    makeWheel(0.7, 0.28, -0.82, 0.28);
  } else if (kind === 'bike') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.32, metalness: 0.5 });
    const engineMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.8 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 1.35), frameMat);
    body.position.set(0, 0.68, 0);
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.48), engineMat);
    engine.position.set(0, 0.44, 0.08);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.68), seatMat);
    seat.position.set(0, 0.88, -0.25);
    const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.08), engineMat);
    handlebar.position.set(0, 1.05, 0.52);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.08), headlightMat);
    lamp.position.set(0, 0.92, 0.68);
    group.add(body, engine, seat, handlebar, lamp);
    makeWheel(0, 0.34, 0.72, 0.34);
    makeWheel(0, 0.34, -0.72, 0.34);
  } else {
    // Sedan / Muscle / Police
    const bodyHex = kind === 'police' ? 0xf8fafc : kind === 'muscle' ? 0xdc2626 : 0x0284c7;
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.28, metalness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5, metalness: 0.4 });

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.66, 4.15), bodyMat);
    lower.position.y = 0.64;
    lower.castShadow = castShadows;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.56, 2.05), glassMat);
    cabin.position.set(0, 1.22, -0.15);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.1, 1.9), bodyMat);
    roof.position.set(0, 1.52, -0.15);
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 0.22), trimMat);
    bumperF.position.set(0, 0.36, 2.05);
    const headL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), headlightMat);
    headL.position.set(-0.66, 0.68, 2.09);
    const headR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), headlightMat);
    headR.position.set(0.66, 0.68, 2.09);
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.06), taillightMat);
    tailL.position.set(-0.65, 0.7, -2.09);
    const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.06), taillightMat);
    tailR.position.set(0.65, 0.7, -2.09);

    group.add(lower, cabin, roof, bumperF, headL, headR, tailL, tailR);

    if (kind === 'police') {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.2, 1.5), trimMat);
      stripe.position.set(0, 0.68, -0.1);
      lightBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.14, 0.26),
        new THREE.MeshBasicMaterial({ color: 0x3b82f6 }),
      );
      lightBar.position.set(0, 1.64, -0.1);
      group.add(stripe, lightBar);
    }

    makeWheel(-0.92, 0.36, 1.25, 0.36);
    makeWheel(0.92, 0.36, 1.25, 0.36);
    makeWheel(-0.92, 0.36, -1.25, 0.36);
    makeWheel(0.92, 0.36, -1.25, 0.36);
  }

  return { group, wheels, lightBar };
}

export class VehicleManager {
  public vehicles: VehicleEntity[] = [];
  private sirenClock = 0;

  constructor(private scene: THREE.Scene, private castShadows: boolean) {
    this.spawnInitialVehicles();
  }

  private spawnVehicle(
    id: string,
    kind: VehicleKind,
    x: number,
    z: number,
    yaw: number,
    aiDriven: boolean,
    aiLaneAxis: 'x' | 'z' = 'z',
    aiDirection: 1 | -1 = 1,
  ) {
    const names: Record<VehicleKind, string> = {
      auto: 'Desi Auto-Rickshaw',
      sedan: 'Marine Sedan',
      muscle: 'Bazaar Muscle GT',
      bike: 'Street 250 Bike',
      police: 'Police Interceptor',
    };
    const maxSpeeds: Record<VehicleKind, number> = {
      auto: 19,
      sedan: 24,
      muscle: 29,
      bike: 27,
      police: 26,
    };

    const { group, wheels, lightBar } = buildVehicleMesh(kind, this.castShadows);
    group.position.set(x, 0, z);
    group.rotation.y = yaw;
    this.scene.add(group);

    this.vehicles.push({
      id,
      kind,
      displayName: names[kind],
      group,
      wheels,
      lightBar,
      x,
      z,
      yaw,
      speed: aiDriven ? 8 : 0,
      maxSpeed: maxSpeeds[kind],
      radius: kind === 'bike' ? 1.0 : kind === 'auto' ? 1.35 : 1.75,
      occupiedByPlayer: false,
      aiDriven,
      aiLaneAxis,
      aiDirection,
      aiWaitTimer: 0,
    });
  }

  public spawnInitialVehicles() {
    this.clear();
    // Parked player-ready vehicles near spawn & districts
    this.spawnVehicle('v_park_muscle', 'muscle', -6.5, 16, 0, false);
    this.spawnVehicle('v_park_auto', 'auto', 6.5, 10, Math.PI, false);
    this.spawnVehicle('v_park_bike', 'bike', -16, -12, Math.PI / 2, false);
    this.spawnVehicle('v_park_sedan', 'sedan', 18, 8, -Math.PI / 2, false);
    this.spawnVehicle('v_park_muscle2', 'muscle', -40, 42, Math.PI / 2, false);
    this.spawnVehicle('v_park_bike2', 'bike', 98, 6, 0, false);
    this.spawnVehicle('v_park_auto2', 'auto', -8, -88, 0, false);

    // Ambient AI road traffic along the 5x5 avenues
    this.spawnVehicle('v_ai_1', 'auto', 3, -36, 0, true, 'z', 1);
    this.spawnVehicle('v_ai_2', 'sedan', -3, 36, Math.PI, true, 'z', -1);
    this.spawnVehicle('v_ai_3', 'bike', -36, 3, Math.PI / 2, true, 'x', 1);
    this.spawnVehicle('v_ai_4', 'sedan', 36, -48 - 3, -Math.PI / 2, true, 'x', -1);
    this.spawnVehicle('v_ai_5', 'police', 48 + 3, -24, 0, true, 'z', 1);
    this.spawnVehicle('v_ai_6', 'muscle', -96 + 3, 24, 0, true, 'z', 1);
    this.spawnVehicle('v_ai_7', 'auto', 48, 96 - 3, -Math.PI / 2, true, 'x', -1);
  }

  public update(
    dt: number,
    obstacles: RectObstacle[],
    playerPos: { x: number; z: number },
    wantedStars: number,
  ) {
    this.sirenClock += dt;

    for (const v of this.vehicles) {
      if (v.lightBar) {
        const mat = v.lightBar.material as THREE.MeshBasicMaterial;
        if (wantedStars > 0 || v.occupiedByPlayer) {
          mat.color.setHex(Math.floor(this.sirenClock * 6) % 2 === 0 ? 0xef4444 : 0x3b82f6);
        } else {
          mat.color.setHex(0x1d4ed8);
        }
      }

      if (v.occupiedByPlayer) {
        for (const w of v.wheels) w.rotation.x += v.speed * dt * 2.1;
        continue;
      }

      if (!v.aiDriven) {
        v.speed = THREE.MathUtils.damp(v.speed, 0, 5, dt);
        continue;
      }

      if (v.kind === 'police' && wantedStars > 0) {
        const dx = playerPos.x - v.x;
        const dz = playerPos.z - v.z;
        const dist = Math.hypot(dx, dz);
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - v.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.yaw += THREE.MathUtils.clamp(diff, -2.2 * dt, 2.2 * dt);
        const desiredSpeed = dist > 9 ? 15 + wantedStars * 1.5 : 0;
        v.speed = THREE.MathUtils.damp(v.speed, desiredSpeed, 4, dt);
      } else {
        const forwardX = Math.sin(v.yaw);
        const forwardZ = Math.cos(v.yaw);
        const distToPlayer = Math.hypot(playerPos.x - (v.x + forwardX * 5), playerPos.z - (v.z + forwardZ * 5));
        const blockedByOther = this.vehicles.some(
          (other) =>
            other !== v &&
            Math.hypot(other.x - (v.x + forwardX * 5.2), other.z - (v.z + forwardZ * 5.2)) < 3.6,
        );

        const targetSpd = distToPlayer < 4.5 || blockedByOther ? 0 : 9.2;
        v.speed = THREE.MathUtils.damp(v.speed, targetSpd, 4.5, dt);

        if (Math.abs(v.x) > 142 || Math.abs(v.z) > 142) {
          v.yaw += Math.PI;
          v.x = THREE.MathUtils.clamp(v.x, -140, 140);
          v.z = THREE.MathUtils.clamp(v.z, -140, 140);
        }
      }

      v.x += Math.sin(v.yaw) * v.speed * dt;
      v.z += Math.cos(v.yaw) * v.speed * dt;

      // Building avoidance so traffic never gets stuck in buildings
      for (const obs of obstacles) {
        if (obs.kind === 'bench' || obs.kind === 'tree') continue;
        const res = resolveCircleRectCollision(v.x, v.z, v.radius, obs);
        if (res.collided) {
          v.x = res.x;
          v.z = res.z;
          v.yaw += 0.65;
          v.speed *= 0.5;
        }
      }

      const bounded = clampToWorldBounds(v.x, v.z, v.radius);
      v.x = bounded.x;
      v.z = bounded.z;

      v.group.position.set(v.x, 0, v.z);
      v.group.rotation.y = v.yaw;
      for (const w of v.wheels) w.rotation.x += v.speed * dt * 2.1;
    }
  }

  public clear() {
    for (const v of this.vehicles) {
      this.scene.remove(v.group);
      v.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
    }
    this.vehicles = [];
  }
}
