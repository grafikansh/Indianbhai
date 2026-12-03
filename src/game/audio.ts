import { WeaponId } from './types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private musicInterval: number | null = null;
  private musicStep = 0;

  private volume = 0.75;
  private muted = false;
  private musicEnabled = true;
  private isPlayingState = false;

  public unlock() {
    if (typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      return;
    }
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyGains();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setSettings(volume: number, musicEnabled: boolean, muted: boolean) {
    this.volume = Math.max(0, Math.min(1, volume));
    this.musicEnabled = musicEnabled;
    this.muted = muted;
    this.applyGains();
  }

  public setActiveGameplay(active: boolean) {
    this.isPlayingState = active;
    if (active) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
      this.stopEngineSound();
    }
  }

  private applyGains() {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const effective = this.muted ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(effective, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.16 : 0, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(0.85, now, 0.03);
  }

  private startMusicLoop() {
    if (this.musicInterval !== null) return;
    // Lightweight Indian-fusion synthwave bass + tabla-like percussive pulse
    const bassNotes = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const leadNotes = [440, 0, 523.25, 493.88, 440, 0, 587.33, 523.25];
    this.musicInterval = window.setInterval(() => {
      if (!this.isPlayingState || !this.musicEnabled || this.muted || !this.ctx || !this.musicGain) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.musicStep % bassNotes.length;
      this.musicStep++;

      // Bass pulse
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassNotes[step], now);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.25);

      // Lead accent on beat
      const lead = leadNotes[step];
      if (lead > 0) {
        const lOsc = this.ctx.createOscillator();
        const lg = this.ctx.createGain();
        lOsc.type = 'sine';
        lOsc.frequency.setValueAtTime(lead, now);
        lg.gain.setValueAtTime(0.08, now);
        lg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        lOsc.connect(lg);
        lg.connect(this.musicGain);
        lOsc.start(now);
        lOsc.stop(now + 0.22);
      }
    }, 260);
  }

  private stopMusicLoop() {
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public updateEngineSound(inVehicle: boolean, speedRatio: number) {
    if (!inVehicle || !this.isPlayingState || this.muted) {
      this.stopEngineSound();
      return;
    }
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;

    if (!this.engineOsc || !this.engineGain) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      this.engineOsc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);
      this.engineGain.gain.value = 0.06;
      this.engineOsc.start();
    }

    const now = this.ctx.currentTime;
    const freq = 48 + Math.min(1, Math.abs(speedRatio)) * 95;
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.05 + Math.min(1, Math.abs(speedRatio)) * 0.06, now, 0.06);
  }

  public stopEngineSound() {
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
      } catch {}
      this.engineOsc = null;
    }
    if (this.engineGain) {
      try {
        this.engineGain.disconnect();
      } catch {}
      this.engineGain = null;
    }
  }

  public playFootstep(running: boolean) {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const jitter = 0.92 + Math.random() * 0.16;
    osc.type = 'sine';
    osc.frequency.setValueAtTime((running ? 135 : 105) * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.07);
    g.gain.setValueAtTime(running ? 0.12 : 0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playJump(isLand = false) {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    if (isLand) {
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);
    } else {
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.14);
    }
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playWeaponFire(weapon: WeaponId) {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    if (weapon === 'fists') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.1);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    // Filtered noise burst + punchy body osc
    const dur = weapon === 'shotgun' ? 0.24 : weapon === 'pistol' ? 0.13 : 0.1;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = weapon === 'shotgun' ? 680 * jitter : weapon === 'rifle' ? 1400 * jitter : 1150 * jitter;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(weapon === 'shotgun' ? 0.4 : 0.26, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.sfxGain);
    noise.start(now);
  }

  public playReload() {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [0, 0.18].forEach((offset, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 420 : 620, now + offset);
      g.gain.setValueAtTime(0.08, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  }

  public playPickup() {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      g.gain.setValueAtTime(0.14, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.17);
    });
  }

  public playHit(heavy = false) {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 180 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
    g.gain.setValueAtTime(heavy ? 0.22 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playPoliceChirp() {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.linearRampToValueAtTime(980, now + 0.18);
    osc.frequency.linearRampToValueAtTime(660, now + 0.36);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.39);
  }

  public playUiClick() {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public dispose() {
    this.stopMusicLoop();
    this.stopEngineSound();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
