import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Upload,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
  UserCheck,
  Bone,
  Box,
  Footprints,
  Pause,
} from 'lucide-react';
import {
  createBuiltInCharacterController,
  createCustomFbxCharacterController,
  parseAndAnalyzeFbxBuffer,
} from '../game/characters';
import { RigAnalysisResult } from '../game/rules';
import { deleteFbxBuffer, loadFbxBuffer, saveFbxBuffer } from '../game/storage';
import { CharacterPreset } from '../game/types';

interface CharacterModalProps {
  characters: CharacterPreset[];
  activeCharacterId: string;
  onSelectCharacter: (preset: CharacterPreset) => void;
  onAddCustomCharacter: (preset: CharacterPreset) => void;
  onDeleteCustomCharacter: (id: string) => void;
  onClose: () => void;
}

interface PendingImport {
  fileName: string;
  buffer: ArrayBuffer;
  object: THREE.Group;
  analysis: RigAnalysisResult;
  clipNames: string[];
}

export const CharacterModal: React.FC<CharacterModalProps> = ({
  characters,
  activeCharacterId,
  onSelectCharacter,
  onAddCustomCharacter,
  onDeleteCustomCharacter,
  onClose,
}) => {
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewPreset, setPreviewPreset] = useState<CharacterPreset>(
    characters.find((c) => c.id === activeCharacterId) || characters[0],
  );
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [loadingFbx, setLoadingFbx] = useState(false);
  const [previewWalking, setPreviewWalking] = useState(true);
  const previewWalkingRef = useRef(previewWalking);
  previewWalkingRef.current = previewWalking;

  // 3D Live Preview Canvas with animated walk/idle test
  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(el.clientWidth || 260, el.clientHeight || 280);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, (el.clientWidth || 260) / (el.clientHeight || 280), 0.1, 40);
    camera.position.set(0, 1.35, 3.2);
    camera.lookAt(0, 0.92, 0);

    scene.add(new THREE.HemisphereLight(0xbfe3ff, 0x42332a, 1.45));
    const dir = new THREE.DirectionalLight(0xfff1d6, 2.0);
    dir.position.set(2.5, 4.5, 3.5);
    scene.add(dir);
    const rim = new THREE.DirectionalLight(0x60a5fa, 0.8);
    rim.position.set(-2.5, 2.2, -3);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 }),
    );
    floor.position.y = -0.04;
    scene.add(floor);

    let activeController: {
      root: THREE.Group;
      updateAnimation: (dt: number, input: any) => void;
      dispose: () => void;
    } | null = null;
    let disposed = false;

    const mountModel = async () => {
      if (pendingImport) {
        activeController = createCustomFbxCharacterController(pendingImport.object);
        scene.add(activeController.root);
      } else if (previewPreset.isCustom && previewPreset.fbxStorageKey) {
        const buf = await loadFbxBuffer(previewPreset.fbxStorageKey);
        if (disposed) return;
        if (buf) {
          try {
            const parsed = parseAndAnalyzeFbxBuffer(buf);
            activeController = createCustomFbxCharacterController(parsed.object);
          } catch {
            activeController = createBuiltInCharacterController(previewPreset);
          }
        } else {
          activeController = createBuiltInCharacterController(previewPreset);
        }
        scene.add(activeController.root);
      } else {
        activeController = createBuiltInCharacterController(previewPreset);
        scene.add(activeController.root);
      }
      renderer.render(scene, camera);
    };

    mountModel();

    let rafId = 0;
    let angle = 0.25;
    let last = performance.now();
    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (activeController) {
        angle += dt * 0.55;
        activeController.root.rotation.y = angle;
        activeController.updateAnimation(dt, {
          speed: previewWalkingRef.current ? 4.4 : 0,
          maxRunSpeed: 8.6,
          turnDelta: 0,
          grounded: true,
          verticalVel: 0,
          justLanded: false,
          weapon: 'fists',
          aiming: false,
          shootFlashTimer: 0,
          reloading: false,
          reloadProgress: 0,
        });
      }
      renderer.render(scene, camera);
      rafId = window.setTimeout(() => requestAnimationFrame(loop), 45);
    };
    rafId = window.setTimeout(() => requestAnimationFrame(loop), 60);

    return () => {
      disposed = true;
      clearTimeout(rafId);
      activeController?.dispose();
      renderer.dispose();
      el.innerHTML = '';
    };
  }, [previewPreset, pendingImport]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    if (!file.name.toLowerCase().endsWith('.fbx')) {
      setImportError('Select a .fbx 3D file');
      return;
    }

    setLoadingFbx(true);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseAndAnalyzeFbxBuffer(buffer);
      setPendingImport({
        fileName: file.name.replace(/\.fbx$/i, ''),
        buffer,
        object: parsed.object,
        analysis: parsed.analysis,
        clipNames: parsed.clipNames,
      });
    } catch (err) {
      setPendingImport(null);
      setImportError(err instanceof Error ? err.message : 'Invalid FBX');
    } finally {
      setLoadingFbx(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    const id = `custom_${Date.now()}`;
    const storageKey = `fbx_${id}`;
    await saveFbxBuffer(storageKey, pendingImport.buffer);

    const newPreset: CharacterPreset = {
      id,
      name: pendingImport.fileName.slice(0, 22),
      subtitle:
        pendingImport.analysis.boneCount > 0
          ? `3D · ${pendingImport.analysis.boneCount} Bones`
          : '3D Mesh',
      shirtColor: '#f59e0b',
      jacketColor: '#1e293b',
      pantsColor: '#0f172a',
      skinColor: '#c68642',
      hairColor: '#111827',
      hasSunglasses: false,
      isCustom: true,
      fbxStorageKey: storageKey,
      boneCount: pendingImport.analysis.boneCount,
      clipNames: pendingImport.clipNames,
      rigStatus: pendingImport.analysis.statusMessage,
    };

    onAddCustomCharacter(newPreset);
    onSelectCharacter(newPreset);
    setPreviewPreset(newPreset);
    setPendingImport(null);
  };

  const handleDelete = async (char: CharacterPreset) => {
    if (char.fbxStorageKey) {
      await deleteFbxBuffer(char.fbxStorageKey);
    }
    onDeleteCustomCharacter(char.id);
    if (previewPreset.id === char.id) {
      setPreviewPreset(characters[0]);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-700 bg-[#111521] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <h2 className="font-display text-xl font-bold tracking-wide text-amber-400">
            HEROES & .FBX
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close character modal"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto modal-scroll p-4 md:grid-cols-12">
          {/* Left: Character List + Import */}
          <div className="flex flex-col gap-3 md:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-xs font-semibold text-slate-400">
                {characters.length} 3D
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".fbx"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loadingFbx}
                className="flex min-h-[40px] items-center gap-2 rounded-md bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                {loadingFbx ? '...' : 'Import .FBX'}
              </button>
            </div>

            {importError && (
              <div className="flex items-center gap-2 rounded-md border border-red-500/60 bg-red-950/60 p-2.5 text-xs text-red-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
                <span>{importError}</span>
              </div>
            )}

            {/* Pending FBX Preview Verification Box */}
            {pendingImport && (
              <div className="rounded-md border border-amber-400/70 bg-amber-950/30 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-amber-300 truncate">{pendingImport.fileName}</span>
                  <span className="flex items-center gap-1 font-semibold text-emerald-400 whitespace-nowrap">
                    <Bone className="h-3.5 w-3.5" />
                    {pendingImport.analysis.boneCount}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Use 3D Hero
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingImport(null)}
                    aria-label="Cancel import"
                    className="flex h-[38px] w-[38px] items-center justify-center rounded-md border border-slate-600 text-slate-200 hover:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Character Cards */}
            <div className="flex flex-col gap-2">
              {characters.map((char) => {
                const isActive = char.id === activeCharacterId;
                const isPreviewed = !pendingImport && previewPreset.id === char.id;
                return (
                  <div
                    key={char.id}
                    className={`flex items-center justify-between gap-2 rounded-md border p-2.5 transition-colors ${
                      isActive
                        ? 'border-amber-400 bg-amber-500/15'
                        : isPreviewed
                          ? 'border-slate-500 bg-slate-800/80'
                          : 'border-slate-800 bg-slate-900/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPendingImport(null);
                        setPreviewPreset(char);
                        onSelectCharacter(char);
                      }}
                      className="flex flex-1 items-center gap-3 text-left min-w-0"
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/15"
                        style={{ backgroundColor: char.shirtColor }}
                      >
                        <Box className="h-4 w-4 text-slate-950/70" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white truncate">
                          {char.name}
                          {isActive && <UserCheck className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                        </div>
                        <div className="text-xs text-slate-400 truncate">{char.subtitle}</div>
                      </div>
                    </button>

                    {char.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDelete(char)}
                        aria-label={`Delete ${char.name}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-red-400 hover:bg-red-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: 3D Preview Stage */}
          <div className="flex flex-col justify-between rounded-md border border-slate-800 bg-[#0b0e16] p-3 md:col-span-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold text-slate-200 truncate">
                {pendingImport ? pendingImport.fileName : previewPreset.name}
              </span>
              <button
                type="button"
                onClick={() => setPreviewWalking((v) => !v)}
                aria-label="Toggle walk preview"
                className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold ${
                  previewWalking
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-slate-800 text-slate-300'
                }`}
              >
                {previewWalking ? <Footprints className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {previewWalking ? 'Walk' : 'Idle'}
              </button>
            </div>
            <div
              ref={previewContainerRef}
              className="my-2 h-[220px] w-full overflow-hidden rounded-md bg-gradient-to-b from-slate-900 to-[#0d0f17] sm:h-[260px]"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <Bone className="h-3.5 w-3.5 text-amber-400" />
                {pendingImport
                  ? `${pendingImport.analysis.boneCount} · ${pendingImport.analysis.meshCount} 3D`
                  : previewPreset.rigStatus || previewPreset.subtitle}
              </span>
              <span>1.78m</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
