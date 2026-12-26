/**
 * Procedural WebAudio synthesizer for tactile Crane and Plum interactions:
 * - Brass pull-chain switch snap
 * - Ceramic wall-plug insertion / removal click
 * - Soft silk tassel brush swish (rate-limited)
 */
export class RoomAudio {
  private ctx: AudioContext | null = null
  private noiseBuf: AudioBuffer | null = null
  private enabled = true
  private lastSwishMs = 0

  setEnabled(v: boolean): void {
    this.enabled = v
  }

  private ensure(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    if (!this.ctx) {
      this.ctx = new AC()
      const len = Math.floor(this.ctx.sampleRate * 0.1)
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.015))
      }
      this.noiseBuf = buf
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  playSwitchClick(turningOn: boolean): void {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const now = ctx.currentTime

    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(turningOn ? 3200 : 2550, now)
    bp.Q.setValueAtTime(3.0, now)
    const g1 = ctx.createGain()
    g1.gain.setValueAtTime(0.0001, now)
    g1.gain.exponentialRampToValueAtTime(0.24, now + 0.002)
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.032)
    src.connect(bp).connect(g1).connect(ctx.destination)
    src.start(now)
    src.stop(now + 0.04)

    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(turningOn ? 1850 : 1420, now + 0.018)
    osc.frequency.exponentialRampToValueAtTime(turningOn ? 900 : 720, now + 0.056)
    const g2 = ctx.createGain()
    g2.gain.setValueAtTime(0.0001, now + 0.018)
    g2.gain.exponentialRampToValueAtTime(0.11, now + 0.022)
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.068)
    osc.connect(g2).connect(ctx.destination)
    osc.start(now + 0.018)
    osc.stop(now + 0.075)
  }

  playPlugClick(pluggingIn: boolean): void {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const now = ctx.currentTime

    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(pluggingIn ? 440 : 340, now)
    osc.frequency.exponentialRampToValueAtTime(pluggingIn ? 120 : 165, now + 0.055)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(pluggingIn ? 0.28 : 0.2, now + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.068)
    osc.connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.075)

    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(pluggingIn ? 1950 : 2400, now)
    bp.Q.setValueAtTime(2.0, now)
    const gn = ctx.createGain()
    gn.gain.setValueAtTime(0.0001, now)
    gn.gain.exponentialRampToValueAtTime(0.22, now + 0.003)
    gn.gain.exponentialRampToValueAtTime(0.0001, now + 0.044)
    src.connect(bp).connect(gn).connect(ctx.destination)
    src.start(now)
    src.stop(now + 0.05)
  }

  playTasselBrush(strength: number): void {
    const nowMs = performance.now()
    if (nowMs - this.lastSwishMs < 140) return
    this.lastSwishMs = nowMs
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const now = ctx.currentTime

    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const hp = ctx.createBiquadFilter()
    hp.type = 'bandpass'
    hp.frequency.setValueAtTime(2800 + Math.random() * 900, now)
    hp.Q.setValueAtTime(1.4, now)
    const g = ctx.createGain()
    const amp = Math.min(0.06, Math.max(0.012, strength * 0.055))
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(amp, now + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08)
    src.connect(hp).connect(g).connect(ctx.destination)
    src.start(now)
    src.stop(now + 0.09)
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {})
      this.ctx = null
      this.noiseBuf = null
    }
  }
}
