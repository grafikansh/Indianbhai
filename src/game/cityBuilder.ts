import * as THREE from 'three';
import { WORLD_HALF_EXTENT } from './rules';
import { ProceduralTextureSet } from './textures';
import { RectObstacle, WorldZone } from './types';

export interface BenchSeat {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface CityBuildResult {
  obstacles: RectObstacle[];
  zones: WorldZone[];
  benchSeats: BenchSeat[];
  environmentMeshes: THREE.Object3D[];
  dispose: () => void;
}

export function buildCityWorld(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  castShadows: boolean,
): CityBuildResult {
  const obstacles: RectObstacle[] = [];
  const zones: WorldZone[] = [];
  const benchSeats: BenchSeat[] = [];
  const environmentMeshes: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Extended Coastal Sea & Ground Base (no floating void!)
  const seaGeo = track(new THREE.PlaneGeometry(900, 900));
  const seaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f3b57,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.y = -0.35;
  scene.add(seaMesh);

  const cityBaseGeo = track(new THREE.BoxGeometry(WORLD_HALF_EXTENT * 2 + 12, 0.4, WORLD_HALF_EXTENT * 2 + 12));
  const cityBaseMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.footpathTexture,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.05,
    }),
  );
  const cityBase = new THREE.Mesh(cityBaseGeo, cityBaseMat);
  cityBase.position.y = -0.2;
  cityBase.receiveShadow = castShadows;
  scene.add(cityBase);

  // Coastal seawall parapet along East (+X) and South (+Z) edge
  const seawallMat = track(
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.78, metalness: 0.08 }),
  );
  const eastWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.2, 0.85, WORLD_HALF_EXTENT * 2)),
    seawallMat,
  );
  eastWall.position.set(WORLD_HALF_EXTENT + 0.6, 0.42, 0);
  scene.add(eastWall);

  // 2. Road Grid (y = 0.025 to avoid Z-fighting)
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.roadTexture,
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const roadCoords = [-48, 0, 48];
  const roadLen = WORLD_HALF_EXTENT * 2 - 4;
  const roadWidth = 11.5;

  for (const x of roadCoords) {
    const nsRoad = new THREE.Mesh(track(new THREE.PlaneGeometry(roadWidth, roadLen)), roadMat);
    nsRoad.rotation.x = -Math.PI / 2;
    nsRoad.position.set(x, 0.025, 0);
    nsRoad.receiveShadow = castShadows;
    scene.add(nsRoad);
  }
  for (const z of roadCoords) {
    const ewRoad = new THREE.Mesh(track(new THREE.PlaneGeometry(roadWidth, roadLen)), roadMat);
    ewRoad.rotation.x = -Math.PI / 2;
    ewRoad.rotation.z = Math.PI / 2;
    ewRoad.position.set(0, 0.035, z);
    ewRoad.receiveShadow = castShadows;
    scene.add(ewRoad);
  }

  // Zebra crosswalk strips near central chowk
  const stripeMat = track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }));
  for (const dir of [-1, 1]) {
    for (let s = -4; s <= 4; s += 2) {
      const strip = new THREE.Mesh(track(new THREE.PlaneGeometry(0.9, 3.2)), stripeMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(s, 0.045, dir * 8.5);
      scene.add(strip);
    }
  }

  // 3. Central Marine Chowk Landmark Arch (visible right from player spawn at (0, 0, 14)!)
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0, -14);
  const stoneMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.72, metalness: 0.06 }),
  );
  const saffronTrim = track(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.25 }),
  );

  const leftPillar = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 8.5, 2.6)), stoneMat);
  leftPillar.position.set(-4.5, 4.25, 0);
  leftPillar.castShadow = castShadows;
  const rightPillar = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 8.5, 2.6)), stoneMat);
  rightPillar.position.set(4.5, 4.25, 0);
  rightPillar.castShadow = castShadows;
  const archTop = new THREE.Mesh(track(new THREE.BoxGeometry(12.2, 2.8, 3.0)), stoneMat);
  archTop.position.set(0, 9.6, 0);
  archTop.castShadow = castShadows;
  const dome = new THREE.Mesh(track(new THREE.SphereGeometry(2.1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2)), saffronTrim);
  dome.position.set(0, 11.0, 0);
  const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.35, 1.4, 8)), saffronTrim);
  crown.position.set(0, 13.5, 0);
  archGroup.add(leftPillar, rightPillar, archTop, dome, crown);
  scene.add(archGroup);
  environmentMeshes.push(leftPillar, rightPillar, archTop);
  obstacles.push(
    { id: 'arch_l', minX: -5.8, maxX: -3.2, minZ: -15.3, maxZ: -12.7, height: 10, kind: 'building' },
    { id: 'arch_r', minX: 3.2, maxX: 5.8, minZ: -15.3, maxZ: -12.7, height: 10, kind: 'building' },
  );

  // 4. INDIANBHAI Billboards & Posters at 3 Key Locations
  const buildBillboard = (x: number, z: number, rotY: number, scale = 1) => {
    const bb = new THREE.Group();
    bb.position.set(x, 0, z);
    bb.rotation.y = rotY;
    bb.scale.setScalar(scale);

    const poleMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.75 }));
    const frameMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.5 }));
    const posterMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.posterTexture,
        emissive: 0xffffff,
        emissiveMap: textures.posterTexture,
        emissiveIntensity: 0.42,
        roughness: 0.35,
      }),
    );

    const poleL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.28, 7.5, 8)), poleMat);
    poleL.position.set(-3.0, 3.75, 0);
    const poleR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.28, 7.5, 8)), poleMat);
    poleR.position.set(3.0, 3.75, 0);
    const boardFrame = new THREE.Mesh(track(new THREE.BoxGeometry(8.4, 5.4, 0.45)), frameMat);
    boardFrame.position.set(0, 8.2, 0);
    const frontFace = new THREE.Mesh(track(new THREE.PlaneGeometry(7.8, 4.9)), posterMat);
    frontFace.position.set(0, 8.2, 0.24);
    const backFace = new THREE.Mesh(track(new THREE.PlaneGeometry(7.8, 4.9)), posterMat);
    backFace.position.set(0, 8.2, -0.24);
    backFace.rotation.y = Math.PI;
    bb.add(poleL, poleR, boardFrame, frontFace, backFace);
    scene.add(bb);
    environmentMeshes.push(boardFrame);
    obstacles.push({
      id: `bb_${x}_${z}`,
      minX: x - 3.3 * scale,
      maxX: x + 3.3 * scale,
      minZ: z - 0.6 * scale,
      maxZ: z + 0.6 * scale,
      height: 10,
      kind: 'prop',
    });
  };
  buildBillboard(-10, -28, 0.35, 1.0);
  buildBillboard(36, -12, -Math.PI / 2, 0.95);
  buildBillboard(12, 34, Math.PI, 0.95);

  // 5. Enterable Building #1: Chai Bazaar & Gear Shop at (-24, -20), doorway facing +Z
  {
    const sx = -24;
    const sz = -20;
    const w = 12;
    const d = 10;
    const h = 4.6;
    const shopGroup = new THREE.Group();
    shopGroup.position.set(sx, 0, sz);

    const wallMat = track(new THREE.MeshStandardMaterial({ color: 0xe6ccb2, roughness: 0.78 }));
    const floorMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82 }));
    const roofMat = track(new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.65 }));
    const awningMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 }));

    const floor = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.16, d)), floorMat);
    floor.position.y = 0.08;
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.8, 0.45, d + 0.8)), roofMat);
    roof.position.y = h + 0.22;
    roof.castShadow = castShadows;

    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, 0.45)), wallMat);
    backWall.position.set(0, h / 2, -d / 2 + 0.22);
    const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, h, d)), wallMat);
    leftWall.position.set(-w / 2 + 0.22, h / 2, 0);
    const rightWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, h, d)), wallMat);
    rightWall.position.set(w / 2 - 0.22, h / 2, 0);
    const frontL = new THREE.Mesh(track(new THREE.BoxGeometry(4.0, h, 0.45)), wallMat);
    frontL.position.set(-4.0, h / 2, d / 2 - 0.22);
    const frontR = new THREE.Mesh(track(new THREE.BoxGeometry(4.0, h, 0.45)), wallMat);
    frontR.position.set(4.0, h / 2, d / 2 - 0.22);
    const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 1.1, 0.45)), wallMat);
    lintel.position.set(0, h - 0.55, d / 2 - 0.22);

    const awning = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.4, 0.22, 2.2)), awningMat);
    awning.position.set(0, 3.25, d / 2 + 0.9);
    awning.rotation.x = 0.22;

    const signFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(7.2, 1.8)),
      track(
        new THREE.MeshStandardMaterial({
          map: textures.shopSignTexture,
          emissive: 0xffffff,
          emissiveMap: textures.shopSignTexture,
          emissiveIntensity: 0.35,
        }),
      ),
    );
    signFace.position.set(0, h + 1.25, d / 2 + 0.15);

    // Interior counter + display crates
    const counter = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.6, 1.05, 1.1)),
      track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 })),
    );
    counter.position.set(0, 0.55, -2.1);

    // Small INDIANBHAI wall poster inside shop
    const innerPoster = new THREE.Mesh(
      track(new THREE.PlaneGeometry(2.4, 1.8)),
      track(new THREE.MeshBasicMaterial({ map: textures.posterTexture })),
    );
    innerPoster.position.set(0, 2.6, -d / 2 + 0.48);

    shopGroup.add(
      floor,
      roof,
      backWall,
      leftWall,
      rightWall,
      frontL,
      frontR,
      lintel,
      awning,
      signFace,
      counter,
      innerPoster,
    );
    scene.add(shopGroup);
    environmentMeshes.push(backWall, leftWall, rightWall, frontL, frontR);

    // Colliders with real open 4m doorway in front (+Z)
    obstacles.push(
      { id: 'shop_back', minX: sx - 6, maxX: sx + 6, minZ: sz - 5.2, maxZ: sz - 4.5, height: h, kind: 'wall' },
      { id: 'shop_left', minX: sx - 6.2, maxX: sx - 5.5, minZ: sz - 5, maxZ: sz + 5, height: h, kind: 'wall' },
      { id: 'shop_right', minX: sx + 5.5, maxX: sx + 6.2, minZ: sz - 5, maxZ: sz + 5, height: h, kind: 'wall' },
      { id: 'shop_fl', minX: sx - 6, maxX: sx - 2.0, minZ: sz + 4.5, maxZ: sz + 5.2, height: h, kind: 'wall' },
      { id: 'shop_fr', minX: sx + 2.0, maxX: sx + 6, minZ: sz + 4.5, maxZ: sz + 5.2, height: h, kind: 'wall' },
      { id: 'shop_counter', minX: sx - 2.8, maxX: sx + 2.8, minZ: sz - 2.7, maxZ: sz - 1.5, height: 1.1, kind: 'prop' },
    );
    zones.push({ id: 'chai_bazaar', name: 'Chai Bazaar', x: sx, z: sz, radius: 6, kind: 'shop' });
  }

  // 6. Enterable Building #2: Safehouse Garage at (-36, 34), doorway facing +X
  {
    const gx = -36;
    const gz = 34;
    const w = 11;
    const d = 11;
    const h = 4.4;
    const gGroup = new THREE.Group();
    gGroup.position.set(gx, 0, gz);

    const wallMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 }));
    const floorMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
    const roofMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }));

    const floor = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.16, d)), floorMat);
    floor.position.y = 0.08;
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.6, 0.4, d + 0.6)), roofMat);
    roof.position.y = h + 0.2;
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, h, d)), wallMat);
    backWall.position.set(-w / 2 + 0.22, h / 2, 0);
    const northWall = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, 0.45)), wallMat);
    northWall.position.set(0, h / 2, -d / 2 + 0.22);
    const southWall = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, 0.45)), wallMat);
    southWall.position.set(0, h / 2, d / 2 - 0.22);
    const frontN = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, h, 3.2)), wallMat);
    frontN.position.set(w / 2 - 0.22, h / 2, -3.9);
    const frontS = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, h, 3.2)), wallMat);
    frontS.position.set(w / 2 - 0.22, h / 2, 3.9);
    const sofa = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.3, 0.75, 3.2)),
      track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 })),
    );
    sofa.position.set(-3.2, 0.42, 0);

    gGroup.add(floor, roof, backWall, northWall, southWall, frontN, frontS, sofa);
    scene.add(gGroup);
    environmentMeshes.push(backWall, northWall, southWall);

    obstacles.push(
      { id: 'sh_back', minX: gx - 5.7, maxX: gx - 5.0, minZ: gz - 5.5, maxZ: gz + 5.5, height: h, kind: 'wall' },
      { id: 'sh_north', minX: gx - 5.5, maxX: gx + 5.5, minZ: gz - 5.7, maxZ: gz - 5.0, height: h, kind: 'wall' },
      { id: 'sh_south', minX: gx - 5.5, maxX: gx + 5.5, minZ: gz + 5.0, maxZ: gz + 5.7, height: h, kind: 'wall' },
      { id: 'sh_fn', minX: gx + 5.0, maxX: gx + 5.7, minZ: gz - 5.5, maxZ: gz - 2.3, height: h, kind: 'wall' },
      { id: 'sh_fs', minX: gx + 5.0, maxX: gx + 5.7, minZ: gz + 2.3, maxZ: gz + 5.5, height: h, kind: 'wall' },
    );
    zones.push({ id: 'safehouse', name: 'Safehouse Garage', x: gx, z: gz, radius: 5.5, kind: 'safehouse' });
  }

  // 7. Central-East Park & Gazebo at (24, 24)
  {
    const px = 24;
    const pz = 24;
    const lawn = new THREE.Mesh(
      track(new THREE.BoxGeometry(28, 0.14, 28)),
      track(
        new THREE.MeshStandardMaterial({
          map: textures.grassTexture,
          color: 0xffffff,
          roughness: 0.92,
        }),
      ),
    );
    lawn.position.set(px, 0.07, pz);
    lawn.receiveShadow = castShadows;
    scene.add(lawn);

    // Park Gazebo landmark
    const gazebo = new THREE.Group();
    gazebo.position.set(px + 4, 0, pz);
    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(3.4, 3.6, 0.4, 8)), stoneMat);
    base.position.y = 0.2;
    const roof = new THREE.Mesh(track(new THREE.ConeGeometry(4.0, 2.2, 8)), saffronTrim);
    roof.position.y = 4.2;
    gazebo.add(base, roof);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.16, 3.1, 8)), stoneMat);
      col.position.set(Math.cos(a) * 2.6, 1.75, Math.sin(a) * 2.6);
      gazebo.add(col);
    }
    scene.add(gazebo);
    zones.push({ id: 'park_gazebo', name: 'Marine Park', x: px, z: pz, radius: 13, kind: 'park' });

    // Park Benches (with seats registered for sitting NPCs!)
    const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }));
    const metalMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 }));
    const benchConfigs = [
      { x: px - 6, z: pz - 5, rotY: 0 },
      { x: px - 6, z: pz + 5, rotY: Math.PI },
      { x: px + 4, z: pz - 8, rotY: 0 },
    ];
    for (const cfg of benchConfigs) {
      const bench = new THREE.Group();
      bench.position.set(cfg.x, 0.14, cfg.z);
      bench.rotation.y = cfg.rotY;
      const seat = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.12, 0.65)), woodMat);
      seat.position.y = 0.48;
      const back = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.55, 0.1)), woodMat);
      back.position.set(0, 0.8, -0.28);
      const legL = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.48, 0.6)), metalMat);
      legL.position.set(-0.9, 0.24, 0);
      const legR = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.48, 0.6)), metalMat);
      legR.position.set(0.9, 0.24, 0);
      bench.add(seat, back, legL, legR);
      scene.add(bench);
      benchSeats.push({ x: cfg.x, y: 0.68, z: cfg.z, rotY: cfg.rotY });
      obstacles.push({
        id: `bench_${cfg.x}_${cfg.z}`,
        minX: cfg.x - 1.15,
        maxX: cfg.x + 1.15,
        minZ: cfg.z - 0.4,
        maxZ: cfg.z + 0.4,
        height: 1.0,
        kind: 'bench',
      });
    }
  }

  // 8. Multi-part City Buildings around blocks (leaving roads & footpaths clear!)
  const warmFacadeMat = track(
    new THREE.MeshStandardMaterial({ map: textures.buildingTextureWarm, color: 0xffffff, roughness: 0.78 }),
  );
  const coolFacadeMat = track(
    new THREE.MeshStandardMaterial({ map: textures.buildingTextureCool, color: 0xffffff, roughness: 0.72 }),
  );
  const roofTrimMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.2 }));
  const canopyColors = [0xd97706, 0x0284c7, 0xdc2626, 0x059669];

  const buildingDefs = [
    // NW block (-24,-20 is Chai Bazaar)
    { x: -24, z: -64, w: 15, d: 12, h: 14, warm: true },
    { x: -66, z: -24, w: 14, d: 16, h: 18, warm: false },
    { x: -66, z: -66, w: 16, d: 15, h: 22, warm: true },
    // NE block
    { x: 24, z: -24, w: 14, d: 12, h: 16, warm: false },
    { x: 24, z: -66, w: 16, d: 14, h: 20, warm: true },
    { x: 66, z: -24, w: 14, d: 14, h: 15, warm: true },
    { x: 66, z: -66, w: 15, d: 15, h: 24, warm: false },
    // SW block (-36,34 is Safehouse)
    { x: -20, z: 22, w: 12, d: 12, h: 12, warm: true },
    { x: -66, z: 24, w: 14, d: 16, h: 19, warm: false },
    { x: -24, z: 66, w: 16, d: 13, h: 15, warm: false },
    { x: -66, z: 66, w: 15, d: 15, h: 21, warm: true },
    // SE block (24,24 is Park)
    { x: 66, z: 24, w: 14, d: 15, h: 17, warm: true },
    { x: 24, z: 66, w: 15, d: 14, h: 14, warm: true },
    { x: 66, z: 66, w: 15, d: 14, h: 20, warm: false },
  ];

  buildingDefs.forEach((b, idx) => {
    const grp = new THREE.Group();
    grp.position.set(b.x, 0, b.z);
    const body = new THREE.Mesh(
      track(new THREE.BoxGeometry(b.w, b.h, b.d)),
      b.warm ? warmFacadeMat : coolFacadeMat,
    );
    body.position.y = b.h / 2;
    body.castShadow = castShadows;
    body.receiveShadow = castShadows;

    const parapet = new THREE.Mesh(track(new THREE.BoxGeometry(b.w + 0.5, 0.7, b.d + 0.5)), roofTrimMat);
    parapet.position.y = b.h + 0.35;

    const rooftopBox = new THREE.Mesh(track(new THREE.BoxGeometry(b.w * 0.35, 1.8, b.d * 0.35)), roofTrimMat);
    rooftopBox.position.set(b.w * 0.15, b.h + 1.2, -b.d * 0.12);

    const canopy = new THREE.Mesh(
      track(new THREE.BoxGeometry(b.w * 0.65, 0.25, 1.8)),
      track(new THREE.MeshStandardMaterial({ color: canopyColors[idx % canopyColors.length], roughness: 0.6 })),
    );
    canopy.position.set(0, 3.1, b.d / 2 + 0.85);

    grp.add(body, parapet, rooftopBox, canopy);
    scene.add(grp);
    environmentMeshes.push(body);
    obstacles.push({
      id: `bld_${idx}`,
      minX: b.x - b.w / 2,
      maxX: b.x + b.w / 2,
      minZ: b.z - b.d / 2,
      maxZ: b.z + b.d / 2,
      height: b.h,
      kind: 'building',
    });
  });

  // 9. Instanced Palm Trees & Streetlights (fast draw calls!)
  const palmSpots: Array<[number, number]> = [
    [-11, -9], [11, -9], [-11, 9], [11, 9],
    [13, 15], [35, 15], [13, 35], [35, 35],
    [-38, -10], [-38, 10], [38, -38], [-38, -38],
    [76, -38], [76, 0], [76, 38], [76, -12],
    [-76, -38], [-76, 38], [12, 76], [-12, 76],
    [12, -76], [-12, -76], [38, 76], [-38, 76],
  ];

  const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.3, 4.8, 7));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.9 }));
  const crownGeo = track(new THREE.ConeGeometry(2.1, 1.4, 7));
  const crownMat = track(new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.78 }));

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmSpots.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, palmSpots.length);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  palmSpots.forEach(([tx, tz], i) => {
    const sc = 0.88 + ((i * 37) % 24) / 100;
    dummy.position.set(tx, 2.4 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 5.0 * sc, tz);
    dummy.scale.set(sc * 1.1, sc, sc * 1.1);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.32 + (i % 4) * 0.015, 0.52, 0.34 + (i % 3) * 0.03);
    crownInst.setColorAt(i, tint);

    obstacles.push({
      id: `palm_${i}`,
      minX: tx - 0.35,
      maxX: tx + 0.35,
      minZ: tz - 0.35,
      maxZ: tz + 0.35,
      height: 5.5,
      kind: 'tree',
    });
  });
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  scene.add(trunkInst, crownInst);

  // Streetlights along main avenues
  const lampSpots: Array<[number, number]> = [
    [-7.5, -24], [7.5, -24], [-7.5, 24], [7.5, 24],
    [-24, -7.5], [24, -7.5], [-24, 7.5], [24, 7.5],
    [-55, -7.5], [55, -7.5], [-55, 7.5], [55, 7.5],
    [-7.5, -55], [7.5, -55], [-7.5, 55], [7.5, 55],
  ];
  const lPoleGeo = track(new THREE.CylinderGeometry(0.09, 0.13, 5.2, 6));
  const lPoleMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 }));
  const lBulbGeo = track(new THREE.SphereGeometry(0.24, 8, 6));
  const lBulbMat = track(new THREE.MeshBasicMaterial({ color: 0xfde68a }));

  const lPoleInst = new THREE.InstancedMesh(lPoleGeo, lPoleMat, lampSpots.length);
  const lBulbInst = new THREE.InstancedMesh(lBulbGeo, lBulbMat, lampSpots.length);
  lampSpots.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 2.6, lz);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lPoleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 5.25, lz);
    dummy.updateMatrix();
    lBulbInst.setMatrixAt(i, dummy.matrix);
  });
  lPoleInst.computeBoundingSphere();
  lBulbInst.computeBoundingSphere();
  scene.add(lPoleInst, lBulbInst);

  return {
    obstacles,
    zones,
    benchSeats,
    environmentMeshes,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
