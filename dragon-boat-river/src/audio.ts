/**
 * Synthesized Song-Dynasty Festival WebAudio engine (zero external assets):
 * - Soft flowing river ambience bed
 * - Deep resonant dragon-boat war drum synced to live paddling rhythm
 * - Crisp water paddle splash accents
 * - Pentatonic guzheng chime cascade for Plum Blossom Petals & Cuju Goal fanfare!
 */
export class FestivalAudio {
  private ctx: AudioContext | null = null
  private noiseBuf: AudioBuffer | null = null
  private riverGain: GainNode | null = null
  private enabled = false

  isEnabled(): boolean {
    return this.enabled
  }

  toggle(): boolean {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.ensure()
      if (this.riverGain && this.ctx) {
        this.riverGain.gain.setTargetAtTime(0.032, this.ctx.currentTime, 0.25)
      }
      this.playChime([523.25, 659.25, 783.99])
    } else if (this.riverGain && this.ctx) {
      this.riverGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15)
    }
    return this.enabled
  }

  private ensure(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null
    const AC =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    if (!this.ctx) {
      this.ctx = new AC()
      const len = Math.floor(this.ctx.sampleRate * 2)
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      this.noiseBuf = buf

      // Gentle looping river current & breeze bed
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const lp = this.ctx.createBiquadFilter()
      lp.type = 'bandpass'
      lp.frequency.value = 540
      lp.Q.value = 0.65
      this.riverGain = this.ctx.createGain()
      this.riverGain.gain.value = 0.032
      src.connect(lp).connect(this.riverGain).connect(this.ctx.destination)
      src.start()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
    return this.ctx
  }

  playDrum(intensity = 0.7): void {
    const ctx = this.ensure()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(132, now)
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.14)
    const g = ctx.createGain()
    const amp = 0.14 * Math.min(1.2, intensity)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(amp, now + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24)
    osc.connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.25)
  }

  playSplash(strength = 0.5): void {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(1600, now)
    bp.frequency.exponentialRampToValueAtTime(680, now + 0.16)
    bp.Q.value = 1.6
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(0.045 * strength, now + 0.014)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    src.connect(bp).connect(g).connect(ctx.destination)
    src.start(now, Math.random(), 0.2)
  }

  playChime(notes: number[]): void {
    const ctx = this.ensure()
    if (!ctx) return
    const now = ctx.currentTime
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.075
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, t)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.065, t + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72)
      osc.connect(g).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.75)
    })
  }

  playGoalFanfare(): void {
    this.playDrum(1.1)
    this.playChime([523.25, 587.33, 659.25, 783.99, 1046.5])
  }

  playPetalCascade(): void {
    this.playChime([783.99, 659.25, 587.33, 523.25, 659.25, 880.0])
  }
}
