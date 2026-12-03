import * as THREE from 'three';

export interface ProceduralTextureSet {
  roadTexture: THREE.CanvasTexture;
  footpathTexture: THREE.CanvasTexture;
  grassTexture: THREE.CanvasTexture;
  buildingTextureWarm: THREE.CanvasTexture;
  buildingTextureCool: THREE.CanvasTexture;
  posterTexture: THREE.CanvasTexture;
  shopSignTexture: THREE.CanvasTexture;
  contactShadowTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.CanvasTexture[] = [];

  const register = (tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1, srgb = true) => {
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  // 1. Road asphalt with subtle grain + dashed center yellow lane
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 256;
  roadCanvas.height = 256;
  const rctx = roadCanvas.getContext('2d')!;
  rctx.fillStyle = '#252932';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    rctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    rctx.fillRect(x, y, 2, 2);
  }
  rctx.fillStyle = '#e5e7eb';
  rctx.fillRect(8, 0, 5, 256);
  rctx.fillRect(243, 0, 5, 256);
  rctx.fillStyle = '#f59e0b';
  for (let y = 12; y < 256; y += 64) {
    rctx.fillRect(125, y, 6, 34);
  }
  const roadTexture = register(new THREE.CanvasTexture(roadCanvas), 1, 1);

  // 2. Interlocking footpath pavers
  const fpCanvas = document.createElement('canvas');
  fpCanvas.width = 128;
  fpCanvas.height = 128;
  const fctx = fpCanvas.getContext('2d')!;
  fctx.fillStyle = '#948d82';
  fctx.fillRect(0, 0, 128, 128);
  fctx.strokeStyle = 'rgba(40,35,30,0.28)';
  fctx.lineWidth = 2;
  for (let y = 0; y < 128; y += 32) {
    for (let x = 0; x < 128; x += 32) {
      fctx.fillStyle = (x + y) % 64 === 0 ? '#9c9589' : '#8b8479';
      fctx.fillRect(x + 1, y + 1, 30, 30);
      fctx.strokeRect(x, y, 32, 32);
    }
  }
  const footpathTexture = register(new THREE.CanvasTexture(fpCanvas), 6, 6);

  // 3. Park grass
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 128;
  gCanvas.height = 128;
  const gctx = gCanvas.getContext('2d')!;
  gctx.fillStyle = '#366938';
  gctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 650; i++) {
    const x = (i * 47) % 128;
    const y = (i * 89) % 128;
    gctx.fillStyle = i % 3 === 0 ? '#427c44' : '#2d582f';
    gctx.fillRect(x, y, 3, 5);
  }
  const grassTexture = register(new THREE.CanvasTexture(gCanvas), 4, 4);

  // 4. Warm Indian building facade with illuminated window grid
  const makeBuildingTex = (wallHex: string, trimHex: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = wallHex;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = trimHex;
    for (let y = 0; y < 256; y += 64) {
      ctx.fillRect(0, y, 256, 6);
    }
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const wx = 16 + col * 60;
        const wy = 14 + row * 64;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(wx, wy, 32, 38);
        ctx.fillStyle = (row + col) % 3 === 0 ? '#fbbf24' : '#38bdf8';
        ctx.globalAlpha = (row + col) % 3 === 0 ? 0.55 : 0.25;
        ctx.fillRect(wx + 4, wy + 4, 24, 30);
        ctx.globalAlpha = 1;
      }
    }
    return register(new THREE.CanvasTexture(c), 1, 2);
  };
  const buildingTextureWarm = makeBuildingTex('#b68964', '#7c583c');
  const buildingTextureCool = makeBuildingTex('#7b8a99', '#475569');

  // 5. INDIANBHAI Billboard & In-World Poster Texture
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 512;
  pCanvas.height = 384;
  const pctx = pCanvas.getContext('2d')!;
  const drawPosterGraphic = (img?: HTMLImageElement) => {
    const grad = pctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(0.55, '#c2410c');
    grad.addColorStop(1, '#0f172a');
    pctx.fillStyle = grad;
    pctx.fillRect(0, 0, 512, 384);

    if (img) {
      pctx.drawImage(img, 0, 0, 512, 384);
      const scrim = pctx.createLinearGradient(0, 140, 0, 384);
      scrim.addColorStop(0, 'rgba(13,15,23,0.15)');
      scrim.addColorStop(1, 'rgba(13,15,23,0.92)');
      pctx.fillStyle = scrim;
      pctx.fillRect(0, 0, 512, 384);
    }

    pctx.strokeStyle = '#fbbf24';
    pctx.lineWidth = 8;
    pctx.strokeRect(10, 10, 492, 364);

    pctx.fillStyle = '#ffffff';
    pctx.font = 'bold 64px sans-serif';
    pctx.textAlign = 'center';
    pctx.fillText('INDIANBHAI', 256, 286);

    pctx.fillStyle = '#fbbf24';
    pctx.font = 'bold 24px sans-serif';
    pctx.fillText('CREATED BY ANSH · OPEN WORLD', 256, 330);
  };
  drawPosterGraphic();
  const posterTexture = register(new THREE.CanvasTexture(pCanvas), 1, 1);
  posterTexture.wrapS = THREE.ClampToEdgeWrapping;
  posterTexture.wrapT = THREE.ClampToEdgeWrapping;

  const posterImg = new Image();
  posterImg.onload = () => {
    drawPosterGraphic(posterImg);
    posterTexture.needsUpdate = true;
  };
  posterImg.src = '/src/assets/images/indianbhai_poster_art_1796293273653.jpg';

  // 6. Chai Bazaar & Market Signboard
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 512;
  sCanvas.height = 128;
  const sctx = sCanvas.getContext('2d')!;
  sctx.fillStyle = '#111827';
  sctx.fillRect(0, 0, 512, 128);
  sctx.strokeStyle = '#f59e0b';
  sctx.lineWidth = 6;
  sctx.strokeRect(6, 6, 500, 116);
  sctx.fillStyle = '#fbbf24';
  sctx.font = 'bold 42px sans-serif';
  sctx.textAlign = 'center';
  sctx.fillText('CHAI BAZAAR & GEAR', 256, 68);
  sctx.fillStyle = '#e2e8f0';
  sctx.font = 'bold 20px sans-serif';
  sctx.fillText('ENTERABLE SHOP · INDIANBHAI', 256, 102);
  const shopSignTexture = register(new THREE.CanvasTexture(sCanvas), 1, 1);
  shopSignTexture.wrapS = THREE.ClampToEdgeWrapping;
  shopSignTexture.wrapT = THREE.ClampToEdgeWrapping;

  // 7. Radial contact shadow disc
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 64;
  cCanvas.height = 64;
  const cctx = cCanvas.getContext('2d')!;
  const rad = cctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  rad.addColorStop(0, 'rgba(0,0,0,0.62)');
  rad.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  cctx.fillStyle = rad;
  cctx.fillRect(0, 0, 64, 64);
  const contactShadowTexture = register(new THREE.CanvasTexture(cCanvas), 1, 1);
  contactShadowTexture.wrapS = THREE.ClampToEdgeWrapping;
  contactShadowTexture.wrapT = THREE.ClampToEdgeWrapping;

  return {
    roadTexture,
    footpathTexture,
    grassTexture,
    buildingTextureWarm,
    buildingTextureCool,
    posterTexture,
    shopSignTexture,
    contactShadowTexture,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
