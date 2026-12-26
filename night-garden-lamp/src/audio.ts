/**
 * Procedural WebAudio synthesizer for tactile antique lamp sounds:
 * - Mechanical brass pull-chain rotary switch click
 * - Rate-limited delicate glass bead tinkles when brushing the fringe
 */
export class LampAudio {
  private ctx: AudioContext | null = null
  private noiseBuffer: AudioBuffer | null = null
  private lastTinkleTime = 0
  private enabled = true

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
      // Create a short reusable white-noise buffer for mechanical clicks
      const length = Math.floor(this.ctx.sampleRate * 0.08)
      const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.012))
      }
      this.noiseBuffer = buf
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  /**
   * Realistic two-stage brass pull-chain switch snap (detent + latch).
   */
  playSwitchClick(turningOn: boolean): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.noiseBuffer) return

    const now = ctx.currentTime

    // Stage 1: sharp metallic spring snap
    const src1 = ctx.createBufferSource()
    src1.buffer = this.noiseBuffer
    const bp1 = ctx.createBiquadFilter()
    bp1.type = 'bandpass'
    bp1.frequency.setValueAtTime(turningOn ? 3100 : 2550, now)
    bp1.Q.setValueAtTime(3.2, now)
    const gain1 = ctx.createGain()
    gain1.gain.setValueAtTime(0.0001, now)
    gain1.gain.exponentialRampToValueAtTime(0.24, now + 0.002)
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.032)

    src1.connect(bp1)
    bp1.connect(gain1)
    gain1.connect(ctx.destination)
    src1.start(now)
    src1.stop(now + 0.04)

    // Stage 2: subtle brass socket resonance + latch settle 24ms later
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(turningOn ? 1840 : 1460, now + 0.018)
    osc.frequency.exponentialRampToValueAtTime(turningOn ? 920 : 760, now + 0.055)
    const gain2 = ctx.createGain()
    gain2.gain.setValueAtTime(0.0001, now + 0.018)
    gain2.gain.exponentialRampToValueAtTime(0.11, now + 0.022)
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.068)

    osc.connect(gain2)
    gain2.connect(ctx.destination)
    osc.start(now + 0.018)
    osc.stop(now + 0.075)
  }

  /**
   * Quiet, crystalline glass bead tinkle when brushing across the fringe.
   * Rate-limited so fast sweeps feel delicate rather than noisy.
   */
  playGlassTinkle(intensity: number): void {
    const nowMs = performance.now()
    if (nowMs - this.lastTinkleTime < 58) return
    this.lastTinkleTime = nowMs

    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime
    const clamped = Math.min(1, Math.max(0.12, intensity))
    const baseFreq = 3500 + Math.random() * 2400

    // Two slightly inharmonic crystalline glass partials
    const ratios = [1.0, 1.47 + Math.random() * 0.14]
    for (let i = 0; i < ratios.length; i++) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(baseFreq * ratios[i], now)

      const gain = ctx.createGain()
      const amp = (i === 0 ? 0.032 : 0.016) * clamped
      const decay = 0.055 + Math.random() * 0.055
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.exponentialRampToValueAtTime(amp, now + 0.0025)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + decay)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + decay + 0.01)
    }
  }

  /**
   * Firm mechanical brass-pin & ceramic wall-socket plug-in / unplug click.
   */
  playPlugClick(pluggingIn: boolean): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.noiseBuffer) return

    const now = ctx.currentTime

    // Low solid ceramic/brass thud + crisp contact snap
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(pluggingIn ? 420 : 340, now)
    osc.frequency.exponentialRampToValueAtTime(pluggingIn ? 125 : 160, now + 0.055)
    const gOsc = ctx.createGain()
    gOsc.gain.setValueAtTime(0.0001, now)
    gOsc.gain.exponentialRampToValueAtTime(pluggingIn ? 0.28 : 0.20, now + 0.004)
    gOsc.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)
    osc.connect(gOsc)
    gOsc.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.075)

    // Metallic contact friction click
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(pluggingIn ? 1950 : 2350, now)
    bp.Q.setValueAtTime(2.0, now)
    const gNoise = ctx.createGain()
    gNoise.gain.setValueAtTime(0.0001, now)
    gNoise.gain.exponentialRampToValueAtTime(0.22, now + 0.003)
    gNoise.gain.exponentialRampToValueAtTime(0.0001, now + 0.042)
    src.connect(bp)
    bp.connect(gNoise)
    gNoise.connect(ctx.destination)
    src.start(now)
    src.stop(now + 0.05)
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {})
      this.ctx = null
      this.noiseBuffer = null
    }
  }
}
