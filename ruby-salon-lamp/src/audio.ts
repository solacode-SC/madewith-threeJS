/**
 * Procedural WebAudio synthesizer for the Parisian Ruby Lamp Salon:
 * - Crisp brass rotary switch click
 * - Firm European wall plug insert / unplug snap
 * - Cozy crackling wood hearth fireplace ambiance
 */
export class SalonAudio {
  private ctx: AudioContext | null = null
  private noiseBuf: AudioBuffer | null = null
  private volume = 0.65

  private fireSrc: AudioBufferSourceNode | null = null
  private fireFilter: BiquadFilterNode | null = null
  private fireGain: GainNode | null = null
  private lastCrackleMs = 0

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v))
    if (this.volume <= 0.001 && this.fireGain && this.ctx) {
      this.fireGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
    }
  }

  private ensure(): AudioContext | null {
    if (this.volume <= 0.001 || typeof window === 'undefined') return null
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    if (!this.ctx) {
      this.ctx = new AC()
      const len = Math.floor(this.ctx.sampleRate * 2.0)
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
      this.noiseBuf = buf
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  playBrassSwitch(on: boolean): void {
    const ctx = this.ensure()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(on ? 1680 : 1220, now)
    osc.frequency.exponentialRampToValueAtTime(on ? 540 : 380, now + 0.028)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.16 * this.volume), now + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036)
    osc.connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.04)
  }

  playPlugSnap(pluggedIn: boolean): void {
    const ctx = this.ensure()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(pluggedIn ? 520 : 340, now)
    osc.frequency.exponentialRampToValueAtTime(pluggedIn ? 190 : 140, now + 0.055)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.18 * this.volume), now + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)
    osc.connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.07)
  }

  updateFireplace(firePower: number): void {
    if (firePower <= 0.02 || this.volume <= 0.001) {
      if (this.fireGain && this.ctx) {
        this.fireGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1)
      }
      return
    }
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    if (!this.fireSrc) {
      this.fireSrc = ctx.createBufferSource()
      this.fireSrc.buffer = this.noiseBuf
      this.fireSrc.loop = true
      this.fireFilter = ctx.createBiquadFilter()
      this.fireFilter.type = 'lowpass'
      this.fireFilter.frequency.value = 340
      this.fireGain = ctx.createGain()
      this.fireGain.gain.value = 0
      this.fireSrc.connect(this.fireFilter).connect(this.fireGain).connect(ctx.destination)
      this.fireSrc.start()
    }
    const now = ctx.currentTime
    this.fireGain!.gain.setTargetAtTime(firePower * 0.045 * this.volume, now, 0.12)

    // Delicate intermittent wood-ember crackle pops
    const nowMs = performance.now()
    if (nowMs - this.lastCrackleMs > 320 + Math.random() * 680) {
      this.lastCrackleMs = nowMs
      const src = ctx.createBufferSource()
      src.buffer = this.noiseBuf
      const hp = ctx.createBiquadFilter()
      hp.type = 'bandpass'
      hp.frequency.setValueAtTime(2200 + Math.random() * 2400, now)
      hp.Q.setValueAtTime(3.2, now)
      const cg = ctx.createGain()
      cg.gain.setValueAtTime(0.0001, now)
      cg.gain.exponentialRampToValueAtTime(Math.max(0.0002, (0.025 + Math.random() * 0.03) * firePower * this.volume), now + 0.002)
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.028)
      src.connect(hp).connect(cg).connect(ctx.destination)
      src.start(now, Math.random() * 1.4, 0.032)
    }
  }

  dispose(): void {
    if (this.fireSrc) {
      try {
        this.fireSrc.stop()
      } catch {
        // ignore
      }
      this.fireSrc = null
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {})
      this.ctx = null
      this.noiseBuf = null
    }
  }
}
