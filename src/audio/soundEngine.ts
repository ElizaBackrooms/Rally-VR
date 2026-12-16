/**
 * Cinema-grade procedural Web Audio synthesizer for first-person table tennis:
 * - Hollow 40mm ABS ball table bounce (with edge ping & pitch variance)
 * - Dull arena floor bounce acoustics
 * - Multi-layer wood-core + tacky rubber paddle strike + spin brush transient
 * - Power smash acoustic crack & sub-punch
 * - Paddle air swoosh on fast drives, topspin loops, and backspin slices
 * - Athletic sneaker court squeak on sharp footwork lunges
 * - Nylon net mesh thud / cord clip
 * - Multi-voice hand-clap crowd applause, rally gasp/anticipation, and match fanfare
 * - Subtle tactile UI click sound
 * Zero external audio files (100% Web Audio API).
 */

export class PingPongSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastSqueakTime = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = Math.floor(this.ctx.sampleRate * 1.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  /**
   * Classic hollow 40mm ABS ball "tock" on table surface with woody table-slab resonance.
   */
  public playTableBounce(intensity = 0.7, isEdge = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitchJitter = 0.94 + Math.random() * 0.12;
    const gainVal = Math.min(0.46, Math.max(0.06, intensity * 0.38));

    // Primary hollow celluloid/ABS shell ping (~1680Hz) + harmonic overtone
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const bodyOsc = ctx.createOscillator();
    const gain = ctx.createGain();
    const bodyGain = ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    bodyOsc.type = 'sine';

    const baseFreq = isEdge ? 2320 : 1710;
    osc.frequency.setValueAtTime(baseFreq * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.79 * pitchJitter, now + 0.042);

    osc2.frequency.setValueAtTime(baseFreq * 1.76 * pitchJitter, now);
    osc2.frequency.exponentialRampToValueAtTime(baseFreq * 1.38 * pitchJitter, now + 0.028);

    // Subtle MDF table-top knock (~340Hz)
    bodyOsc.frequency.setValueAtTime((isEdge ? 480 : 340) * pitchJitter, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(160, now + 0.035);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.052);

    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime(gainVal * 0.32, now + 0.002);
    bodyGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.036);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    bodyOsc.start(now);
    osc.stop(now + 0.058);
    osc2.stop(now + 0.058);
    bodyOsc.stop(now + 0.042);
  }

  /**
   * Duller, deeper bounce when the ball hits the arena floor out of play.
   */
  public playFloorBounce(intensity = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = Math.min(0.28, Math.max(0.04, intensity * 0.24));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /**
   * Crisp wood-core + tacky rubber paddle strike with spin-brush transient and smash crack.
   */
  public playPaddleHit(intensity = 0.7, spinRpm = 0, speedKmh = 32): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitchJitter = 0.93 + Math.random() * 0.14;
    const vol = Math.min(0.5, Math.max(0.09, intensity * 0.44));
    const isSmash = speedKmh >= 50 || intensity >= 0.88;

    // 1. Hollow 7-ply wooden blade "pok" resonance
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((isSmash ? 680 : 560) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime((isSmash ? 245 : 210) * pitchJitter, now + 0.048);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.0018);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.062);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.068);

    // 2. Crisp sponge snap / smash transient pop
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = 'sine';
    snapOsc.frequency.setValueAtTime((isSmash ? 1950 : 1420) * pitchJitter, now);
    snapOsc.frequency.exponentialRampToValueAtTime(760, now + 0.022);
    snapGain.gain.setValueAtTime(0.001, now);
    snapGain.gain.linearRampToValueAtTime(vol * (isSmash ? 0.55 : 0.25), now + 0.0015);
    snapGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);
    snapOsc.connect(snapGain);
    snapGain.connect(ctx.destination);
    snapOsc.start(now);
    snapOsc.stop(now + 0.032);

    // 3. High-spin rubber brush transient
    if (this.noiseBuffer && (spinRpm > 300 || intensity > 0.45)) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2700 + Math.min(2400, spinRpm * 0.65), now);
      filter.Q.value = 1.7;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(vol * (isSmash ? 0.48 : 0.34), now + 0.004);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.058);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.064);
    }

    // 4. Low punchy sub-thump on blistering power smashes
    if (isSmash) {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(145, now);
      sub.frequency.exponentialRampToValueAtTime(48, now + 0.09);
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.24, now + 0.004);
      subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.1);
    }
  }

  /**
   * Aerodynamic paddle swing swoosh when executing topspin loops, slices, or fast drives.
   */
  public playPaddleSwoosh(intent: 'normal' | 'topspin' | 'slice' = 'normal'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq = intent === 'topspin' ? 520 : intent === 'slice' ? 1400 : 680;
    const peakFreq = intent === 'topspin' ? 1850 : intent === 'slice' ? 620 : 1220;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.075);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.16);
    filter.Q.value = 1.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(intent === 'normal' ? 0.085 : 0.125, now + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.18);
  }

  /**
   * Subtle athletic court sneaker squeak on rapid lateral lunges (rate-limited so never annoying).
   */
  public playCourtSqueak(intensity = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (now - this.lastSqueakTime < 0.75) return;
    this.lastSqueakTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = 2400 + Math.random() * 650;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.24, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.095);

    const vol = Math.min(0.055, Math.max(0.015, intensity * 0.045));
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /**
   * Muted nylon net mesh thud / top cord clip.
   */
  public playNetHit(isClip = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isClip ? 1280 : 420, now);
    filter.Q.value = 2.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isClip ? 0.18 : 0.26, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.11);
  }

  /**
   * Layered stadium crowd applause (rhythmic multi-clap bursts + warm audience roar swell).
   */
  public playCrowdCheer(bigPoint = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const dur = bigPoint ? 1.35 : 0.78;

    // 1. Warm crowd vocal cheer swell
    const roar = ctx.createBufferSource();
    roar.buffer = this.noiseBuffer;
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(bigPoint ? 1150 : 880, now);
    roarFilter.Q.value = 0.9;
    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.001, now);
    roarGain.gain.linearRampToValueAtTime(bigPoint ? 0.14 : 0.08, now + 0.14);
    roarGain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    roar.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(ctx.destination);
    roar.start(now);
    roar.stop(now + dur + 0.03);

    // 2. Individual staggered spectator hand-claps for authentic stadium texture
    const clapCount = bigPoint ? 12 : 6;
    for (let i = 0; i < clapCount; i++) {
      const t = now + 0.04 + Math.random() * (dur * 0.72);
      const clap = ctx.createBufferSource();
      clap.buffer = this.noiseBuffer;
      const cf = ctx.createBiquadFilter();
      cf.type = 'bandpass';
      cf.frequency.setValueAtTime(1400 + Math.random() * 900, t);
      cf.Q.value = 2.2;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0008, t);
      cg.gain.linearRampToValueAtTime(0.045 + Math.random() * 0.03, t + 0.005);
      cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.048);

      clap.connect(cf);
      cf.connect(cg);
      cg.connect(ctx.destination);
      clap.start(t);
      clap.stop(t + 0.055);
    }
  }

  /**
   * Subtle excited audience "oooh!" murmur during high-intensity rallies.
   */
  public playCrowdGasp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.linearRampToValueAtTime(940, now + 0.18);
    filter.frequency.linearRampToValueAtTime(540, now + 0.42);
    filter.Q.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.44);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.46);
  }

  /**
   * Crisp match-start umpire ready chime.
   */
  public playMatchStart(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  /**
   * Subtle tactile UI click for locker/studio/menu selections.
   */
  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.025);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  /**
   * Clean positive/negative acoustic chime for point/match result.
   */
  public playPointChime(playerWon: boolean, isMatchEnd = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freqs = isMatchEnd
      ? playerWon
        ? [523.25, 659.25, 783.99, 1046.5]
        : [392.0, 349.23, 293.66]
      : playerWon
        ? [587.33, 880.0]
        : [330.0, 261.63];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + (isMatchEnd ? 0.44 : 0.19));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + (isMatchEnd ? 0.48 : 0.22));
    });
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
