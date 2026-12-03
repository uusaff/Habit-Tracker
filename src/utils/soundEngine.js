// Lightweight procedural Web Audio API sound engine (0 network requests, <1ms latency)

const STORAGE_KEY = 'sound_muted';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = this._loadMuted();
    this.listeners = new Set();
    this.lastHoverAt = 0;
    this.unlocked = false;
  }

  _loadMuted() {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  _getContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    if (this.unlocked) return;
    const ctx = this._getContext();
    if (ctx && ctx.state === 'running') {
      this.unlocked = true;
    }
  }

  isMuted() {
    return this.muted;
  }

  setMuted(value) {
    const next = Boolean(value);
    if (this.muted === next) return;
    this.muted = next;
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {}
    this.listeners.forEach((fn) => fn(this.muted));
  }

  toggleMute() {
    const next = !this.muted;
    this.setMuted(next);
    if (!next) {
      // Play soft confirmation tone when unmuting
      this.play('unmute');
    }
    return next;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  _tone(ctx, { type = 'sine', freqStart, freqEnd, duration, gainPeak, delay = 0 }) {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 20), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.006, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  play(name) {
    if (this.muted) return;

    // Avoid triggering AudioContext creation on passive hover before the user interacts
    if (name === 'hover') {
      const nowMs = performance.now();
      if (nowMs - this.lastHoverAt < 55) return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      this.lastHoverAt = nowMs;
    }

    const ctx = this._getContext();
    if (!ctx) return;

    try {
      switch (name) {
        case 'hover':
          this._tone(ctx, { type: 'sine', freqStart: 1050, freqEnd: 1220, duration: 0.022, gainPeak: 0.02 });
          break;

        case 'click':
          this._tone(ctx, { type: 'triangle', freqStart: 540, freqEnd: 240, duration: 0.032, gainPeak: 0.065 });
          break;

        case 'toggle':
          this._tone(ctx, { type: 'sine', freqStart: 420, freqEnd: 640, duration: 0.055, gainPeak: 0.06 });
          break;

        case 'checkin':
          this._tone(ctx, { type: 'sine', freqStart: 523.25, freqEnd: 523.25, duration: 0.09, gainPeak: 0.075, delay: 0 });
          this._tone(ctx, { type: 'sine', freqStart: 783.99, freqEnd: 783.99, duration: 0.16, gainPeak: 0.08, delay: 0.065 });
          break;

        case 'uncheck':
          this._tone(ctx, { type: 'sine', freqStart: 380, freqEnd: 240, duration: 0.065, gainPeak: 0.05 });
          break;

        case 'success':
          this._tone(ctx, { type: 'sine', freqStart: 523.25, freqEnd: 523.25, duration: 0.09, gainPeak: 0.07, delay: 0 });
          this._tone(ctx, { type: 'sine', freqStart: 659.25, freqEnd: 659.25, duration: 0.1, gainPeak: 0.07, delay: 0.06 });
          this._tone(ctx, { type: 'sine', freqStart: 783.99, freqEnd: 783.99, duration: 0.18, gainPeak: 0.08, delay: 0.12 });
          break;

        case 'delete':
          this._tone(ctx, { type: 'triangle', freqStart: 210, freqEnd: 95, duration: 0.095, gainPeak: 0.085 });
          break;

        case 'modalOpen':
          this._tone(ctx, { type: 'sine', freqStart: 320, freqEnd: 520, duration: 0.07, gainPeak: 0.045 });
          break;

        case 'modalClose':
          this._tone(ctx, { type: 'sine', freqStart: 460, freqEnd: 280, duration: 0.065, gainPeak: 0.04 });
          break;

        case 'unmute':
          this._tone(ctx, { type: 'sine', freqStart: 587.33, freqEnd: 880, duration: 0.11, gainPeak: 0.065 });
          break;

        default:
          this._tone(ctx, { type: 'triangle', freqStart: 500, freqEnd: 260, duration: 0.03, gainPeak: 0.05 });
      }
    } catch {
      // Never let audio issues break UI interaction
    }
  }
}

export const sound = new SoundEngine();
