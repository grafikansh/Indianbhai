import * as THREE from 'three';
import { createBuiltInCharacterController, CharacterController3D } from './characters';
import { BenchSeat } from './cityBuilder';
import { clampToWorldBounds, resolveCircleRectCollision } from './rules';
import { CharacterPreset, GameMode, NpcRole, RectObstacle } from './types';

export type CombatPolicy = 'rusher' | 'kiter' | 'flanker';

export interface NpcEntity {
  id: string;
  role: NpcRole;
  policy: CombatPolicy;
  controller: CharacterController3D;
  x: number;
  z: number;
  yaw: number;
  health: number;
  maxHealth: number;
  speed: number;
  waypointX: number;
  waypointZ: number;
  fireCooldown: number;
  windupTimer: number;
  hitFlashTimer: number;
  koTimer: number;
  dead: boolean;
  isPracticeTarget?: boolean;
}

function makeNpcPreset(role: NpcRole, index: number): CharacterPreset {
  const palette: Record<NpcRole, { shirt: string; jacket: string; pants: string; glasses: boolean }> = {
    pedestrian: {
      shirt: ['#e2e8f0', '#38bdf8', '#fbbf24', '#f472b6'][index % 4],
      jacket: ['#334155', '#475569', '#0f766e', '#7c2d12'][index % 4],
      pants: '#1e293b',
      glasses: false,
    },
    talker: {
      shirt: '#fb923c',
      jacket: '#4338ca',
      pants: '#1e293b',
      glasses: false,
    },
    shopkeeper: {
      shirt: '#f59e0b',
      jacket: '#78350f',
      pants: '#27272a',
      glasses: false,
    },
    park_sitter: {
      shirt: '#34d399',
      jacket: '#065f46',
      pants: '#1f2937',
      glasses: false,
    },
    driver: {
      shirt: '#cbd5e1',
      jacket: '#334155',
      pants: '#0f172a',
      glasses: true,
    },
    friendly: {
      shirt: '#0ea5e9',
      jacket: '#0369a1',
      pants: '#0f172a',
      glasses: true,
    },
    hostile: {
      shirt: '#ef4444',
      jacket: '#7f1d1d',
      pants: '#18181b',
      glasses: true,
    },
    police: {
      shirt: '#1d4ed8',
      jacket: '#1e3a8a',
      pants: '#172554',
      glasses: true,
    },
  };
  const p = palette[role];
  return {
    id: `npc_${role}_${index}`,
    name: role,
    subtitle: '',
    shirtColor: p.shirt,
    jacketColor: p.jacket,
    pantsColor: p.pants,
    skinColor: index % 2 === 0 ? '#c68642' : '#b87638',
    hairColor: '#111827',
    hasSunglasses: p.glasses,
    isCustom: false,
  };
}

export interface NpcShotEvent {
  fromX: number;
  fromZ: number;
  targetX: number;
  targetZ: number;
  damage: number;
  hitsPlayer: boolean;
  hitNpc?: NpcEntity;
}

export class NpcManager {
  public npcs: NpcEntity[] = [];
  private nextId = 1;

  constructor(private scene: THREE.Scene, private contactShadowTexture: THREE.Texture) {}

  public spawnCityCrowd(mode: GameMode, benchSeats: BenchSeat[]) {
    this.clear();

    // 1. Shopkeeper inside Chai Bazaar (-24, -23.5)
    this.addNpc('shopkeeper', -24, -23.2, 0, 100);

    // 2. Park Sitters on benches
    benchSeats.forEach((seat) => {
      this.addNpc('park_sitter', seat.x, seat.z, seat.rotY, 80);
    });

    // 3. Talking pair near Central Chowk
    this.addNpc('talker', -10.5, -5.5, 1.3, 80);
    this.addNpc('talker', -9.1, -5.3, -1.8, 80);

    // 4. Walking Pedestrians along footpaths
    const walkSpots: Array<[number, number]> = [
      [-10, 22], [10, -22], [38, 10], [-38, -10], [10, 40], [-10, -40],
    ];
    walkSpots.forEach(([x, z]) => this.addNpc('pedestrian', x, z, Math.random() * Math.PI * 2, 70));

    // 5. Mode-specific combatants
    if (mode === 'team_battle') {
      for (let i = 0; i < 3; i++) {
        this.addNpc('friendly', -6 + i * 5, 18, Math.PI, 120);
      }
      for (let i = 0; i < 4; i++) {
        this.addNpc('hostile', -12 + i * 8, -28, 0, 100);
      }
    } else if (mode === 'practice') {
      const targets: Array<[number, number]> = [
        [-6, -24], [-2, -26], [2, -26], [6, -24],
        [-8, -32], [8, -32], [0, -34], [12, -28],
      ];
      targets.forEach(([tx, tz]) => {
        const npc = this.addNpc('hostile', tx, tz, 0, 60);
        npc.isPracticeTarget = true;
      });
    } else if (mode === 'free_roam') {
      // A couple of calm patrol police officers in city
      this.addNpc('police', 12, -32, 0, 120);
    }
  }

  public addNpc(role: NpcRole, x: number, z: number, yaw: number, health: number): NpcEntity {
    const idx = this.nextId++;
    const controller = createBuiltInCharacterController(makeNpcPreset(role, idx), this.contactShadowTexture, false);
    controller.root.position.set(x, 0, z);
    controller.root.rotation.y = yaw;
    if (role === 'hostile' || role === 'police' || role === 'friendly') {
      controller.setWeaponVisual(idx % 3 === 0 ? 'rifle' : 'pistol');
    }
    this.scene.add(controller.root);

    const policies: CombatPolicy[] = ['rusher', 'kiter', 'flanker'];
    const entity: NpcEntity = {
      id: `npc_${idx}`,
      role,
      policy: policies[idx % policies.length],
      controller,
      x,
      z,
      yaw,
      health,
      maxHealth: health,
      speed: 0,
      waypointX: x + (Math.random() - 0.5) * 24,
      waypointZ: z + (Math.random() - 0.5) * 24,
      fireCooldown: 1.0 + Math.random() * 1.2,
      windupTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      dead: false,
    };
    this.npcs.push(entity);
    return entity;
  }

  public spawnHostileWave(count: number, playerX: number, playerZ: number) {
    for (let i = 0; i < count; i++) {
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 26 + Math.random() * 16;
      const sx = THREE.MathUtils.clamp(playerX + Math.cos(angle) * dist, -72, 72);
      const sz = THREE.MathUtils.clamp(playerZ + Math.sin(angle) * dist, -72, 72);
      this.addNpc('hostile', sx, sz, angle + Math.PI, 85);
    }
  }

  public ensurePoliceCount(wantedStars: number, playerX: number, playerZ: number) {
    const activePolice = this.npcs.filter((n) => n.role === 'police' && !n.dead).length;
    const desired = wantedStars === 0 ? 1 : Math.min(5, wantedStars + 1);
    if (activePolice < desired) {
      const angle = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(playerX + Math.cos(angle) * 32, -74, 74);
      const sz = THREE.MathUtils.clamp(playerZ + Math.sin(angle) * 32, -74, 74);
      this.addNpc('police', sx, sz, 0, 110);
    }
  }

  public damageNpc(npc: NpcEntity, amount: number): boolean {
    if (npc.dead) return false;
    npc.health -= amount;
    npc.hitFlashTimer = 0.08;
    if (npc.health <= 0) {
      npc.health = 0;
      npc.dead = true;
      npc.koTimer = 0.42;
      return true;
    }
    return false;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerDead: boolean,
    wantedStars: number,
    obstacles: RectObstacle[],
    onShot: (ev: NpcShotEvent) => void,
  ): { policeSeeingPlayer: boolean } {
    let policeSeeingPlayer = false;
    let attackersThisFrame = 0;

    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const npc = this.npcs[i];
      if (npc.dead) {
        npc.koTimer -= dt;
        npc.controller.root.rotation.x = THREE.MathUtils.damp(npc.controller.root.rotation.x, -Math.PI / 2, 12, dt);
        npc.controller.root.position.y = THREE.MathUtils.damp(npc.controller.root.position.y, 0.16, 12, dt);
        if (npc.koTimer <= 0) {
          this.scene.remove(npc.controller.root);
          npc.controller.dispose();
          this.npcs.splice(i, 1);
        }
        continue;
      }

      const dxToPlayer = playerX - npc.x;
      const dzToPlayer = playerZ - npc.z;
      const distToPlayer = Math.hypot(dxToPlayer, dzToPlayer);

      // Distance-based visibility/perf culling for smart TV & mobile browsers
      npc.controller.root.visible = distToPlayer < 95;
      if (distToPlayer > 110) continue;

      let moveX = 0;
      let moveZ = 0;
      let targetSpeed = 0;
      let aiming = false;
      let shotFlash = 0;

      if (npc.role === 'shopkeeper' || npc.role === 'park_sitter' || npc.role === 'talker' || npc.isPracticeTarget) {
        if (npc.role === 'shopkeeper') {
          npc.yaw = Math.atan2(dxToPlayer, dzToPlayer);
        }
      } else if (npc.role === 'pedestrian') {
        const wdx = npc.waypointX - npc.x;
        const wdz = npc.waypointZ - npc.z;
        const wdist = Math.hypot(wdx, wdz);
        if (wdist < 2.2) {
          npc.waypointX = THREE.MathUtils.clamp(npc.x + (Math.random() - 0.5) * 40, -76, 76);
          npc.waypointZ = THREE.MathUtils.clamp(npc.z + (Math.random() - 0.5) * 40, -76, 76);
        } else {
          moveX = wdx / wdist;
          moveZ = wdz / wdist;
          targetSpeed = distToPlayer < 8 && wantedStars > 0 ? 5.2 : 2.3;
          npc.yaw = Math.atan2(moveX, moveZ);
        }
      } else if (npc.role === 'friendly') {
        // Seek nearest hostile
        let nearestHostile: NpcEntity | null = null;
        let minD = 999;
        for (const other of this.npcs) {
          if (other.role === 'hostile' && !other.dead) {
            const d = Math.hypot(other.x - npc.x, other.z - npc.z);
            if (d < minD) {
              minD = d;
              nearestHostile = other;
            }
          }
        }
        if (nearestHostile) {
          const tx = nearestHostile.x - npc.x;
          const tz = nearestHostile.z - npc.z;
          npc.yaw = Math.atan2(tx, tz);
          if (minD > 11) {
            moveX = tx / minD;
            moveZ = tz / minD;
            targetSpeed = 5.0;
          } else {
            aiming = true;
            npc.fireCooldown -= dt;
            if (npc.fireCooldown <= 0) {
              npc.fireCooldown = 1.1 + Math.random() * 0.5;
              shotFlash = 0.1;
              onShot({
                fromX: npc.x,
                fromZ: npc.z,
                targetX: nearestHostile.x,
                targetZ: nearestHostile.z,
                damage: 20,
                hitsPlayer: false,
                hitNpc: nearestHostile,
              });
            }
          }
        }
      } else if (npc.role === 'hostile' || npc.role === 'police') {
        const isAggressivePolice = npc.role === 'police' && wantedStars > 0;
        if (npc.role === 'police' && !isAggressivePolice) {
          // Calm patrol
          const wdx = npc.waypointX - npc.x;
          const wdz = npc.waypointZ - npc.z;
          const wdist = Math.hypot(wdx, wdz);
          if (wdist < 2.2) {
            npc.waypointX = THREE.MathUtils.clamp(npc.x + (Math.random() - 0.5) * 32, -70, 70);
            npc.waypointZ = THREE.MathUtils.clamp(npc.z + (Math.random() - 0.5) * 32, -70, 70);
          } else {
            moveX = wdx / wdist;
            moveZ = wdz / wdist;
            targetSpeed = 2.6;
            npc.yaw = Math.atan2(moveX, moveZ);
          }
        } else if (!playerDead) {
          if (npc.role === 'police' && distToPlayer < 28) {
            policeSeeingPlayer = true;
          }

          // Pick target (friendly NPC if closer in team battle, otherwise player)
          let targetX = playerX;
          let targetZ = playerZ;
          let targetIsPlayer = true;
          let targetFriendly: NpcEntity | undefined;
          let bestDist = distToPlayer;

          for (const other of this.npcs) {
            if (other.role === 'friendly' && !other.dead) {
              const d = Math.hypot(other.x - npc.x, other.z - npc.z);
              if (d < bestDist * 0.85) {
                bestDist = d;
                targetX = other.x;
                targetZ = other.z;
                targetIsPlayer = false;
                targetFriendly = other;
              }
            }
          }

          const tdx = targetX - npc.x;
          const tdz = targetZ - npc.z;
          const tdist = Math.max(0.01, Math.hypot(tdx, tdz));
          npc.yaw = Math.atan2(tdx, tdz);

          // 3 distinct combat movement policies
          if (npc.policy === 'rusher') {
            if (tdist > 6.5) {
              moveX = tdx / tdist;
              moveZ = tdz / tdist;
              targetSpeed = 5.4;
            }
          } else if (npc.policy === 'kiter') {
            if (tdist > 16) {
              moveX = tdx / tdist;
              moveZ = tdz / tdist;
              targetSpeed = 4.4;
            } else if (tdist < 9) {
              moveX = -tdx / tdist;
              moveZ = -tdz / tdist;
              targetSpeed = 3.5;
            }
          } else {
            // Flanker: strafe around player
            const strafe = i % 2 === 0 ? 1 : -1;
            moveX = (-tdz / tdist) * strafe + (tdist > 13 ? (tdx / tdist) * 0.6 : 0);
            moveZ = (tdx / tdist) * strafe + (tdist > 13 ? (tdz / tdist) * 0.6 : 0);
            const len = Math.hypot(moveX, moveZ) || 1;
            moveX /= len;
            moveZ /= len;
            targetSpeed = 4.6;
          }

          // Attack token pool (limit concurrent shooters to <= 3) + telegraph windup
          if (tdist < 26) {
            aiming = true;
            if (npc.windupTimer > 0) {
              npc.windupTimer -= dt;
              if (npc.windupTimer <= 0) {
                shotFlash = 0.12;
                onShot({
                  fromX: npc.x,
                  fromZ: npc.z,
                  targetX,
                  targetZ,
                  damage: npc.role === 'police' ? 9 : 8,
                  hitsPlayer: targetIsPlayer,
                  hitNpc: targetFriendly,
                });
              }
            } else {
              npc.fireCooldown -= dt;
              if (npc.fireCooldown <= 0 && attackersThisFrame < 3) {
                attackersThisFrame++;
                npc.windupTimer = 0.36; // Clear 0.36s telegraph before firing
                npc.fireCooldown = 1.45 + Math.random() * 0.9;
              }
            }
          }
        }
      }

      npc.speed = THREE.MathUtils.damp(npc.speed, targetSpeed, 8, dt);
      npc.x += moveX * npc.speed * dt;
      npc.z += moveZ * npc.speed * dt;

      for (const obs of obstacles) {
        const res = resolveCircleRectCollision(npc.x, npc.z, 0.45, obs);
        if (res.collided) {
          npc.x = res.x;
          npc.z = res.z;
          if (npc.role === 'pedestrian') {
            npc.waypointX = THREE.MathUtils.clamp(npc.x + (Math.random() - 0.5) * 30, -75, 75);
            npc.waypointZ = THREE.MathUtils.clamp(npc.z + (Math.random() - 0.5) * 30, -75, 75);
          }
        }
      }
      const bounded = clampToWorldBounds(npc.x, npc.z, 0.5);
      npc.x = bounded.x;
      npc.z = bounded.z;

      npc.controller.root.position.set(npc.x, 0, npc.z);
      npc.controller.root.rotation.y = npc.yaw;

      // Hit / telegraph visual pulse scale
      if (npc.hitFlashTimer > 0) {
        npc.hitFlashTimer -= dt;
        npc.controller.root.scale.set(1.08, 0.94, 1.08);
      }

      npc.controller.updateAnimation(dt, {
        speed: npc.speed,
        maxRunSpeed: 5.5,
        turnDelta: 0,
        grounded: true,
        verticalVel: 0,
        justLanded: false,
        weapon: npc.role === 'hostile' || npc.role === 'police' || npc.role === 'friendly' ? 'pistol' : 'fists',
        aiming,
        shootFlashTimer: shotFlash,
        reloading: false,
        reloadProgress: 0,
      });
    }

    return { policeSeeingPlayer };
  }

  public clear() {
    for (const n of this.npcs) {
      this.scene.remove(n.controller.root);
      n.controller.dispose();
    }
    this.npcs = [];
  }
}
