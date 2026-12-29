/**
 * Synthesized WebAudio miniature foley for the Victorian Parlour:
 * - Soft porcelain / mahogany chime when inspecting a crafted miniature piece
 * - Warm match strike & gentle miniature hearth crackle when lighting the fire
 * - Crisp paper/card slide rustle when resetting or toggling modes
 */
export class ParlourAudio {
  private ctx: AudioContext | null = null
  private enabled = false
  private fireGain: GainNode | null = null
  private fireTimer = 0
  private fireTarget = 0

  public isEnabled(): boolean {
    return this.enabled
  }

  public toggle(): boolean {
    this.enabled = !this.enabled
    if (this.enabled) {
      this.ensureCtx()
      this.playTap(true)
    } else if (this.fireGain && this.ctx) {
      this.fireGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
    }
    return this.enabled
  }

  private ensureCtx(): AudioContext | null {
    if (!this.enabled) return null
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return null
      this.ctx = new AC()
      this.setupHearthBed()
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  private setupHearthBed(): void {
    const ctx = this.ctx
    if (!ctx) return
    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let lp = 0
    for (let i = 0; i < len; i++) {
      lp = lp * 0.94 + (Math.random() * 2 - 1) * 0.06
      d[i] = lp * 0.45
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const filt = ctx.createBiquadFilter()
    filt.type = 'bandpass'
    filt.frequency.value = 340
    filt.Q.value = 0.7
    this.fireGain = ctx.createGain()
    this.fireGain.gain.value = 0
    src.connect(filt).connect(this.fireGain).connect(ctx.destination)
    src.start()
  }

  /** Delicate wooden / teacup tap chime when selecting a miniature piece */
  public playTap(bright = false): void {
    const ctx = this.ensureCtx()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'triangle'
    const f0 = bright ? 620 : 460
    osc.frequency.setValueAtTime(f0, now)
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.68, now + 0.09)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.065, now + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
    osc.connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.16)
  }

  /** Soft match strike or snuff puff when toggling the miniature fireplace */
  public playFireToggle(on: boolean): void {
    const ctx = this.ensureCtx()
    if (!ctx) return
    const now = ctx.currentTime
    const dur = on ? 0.24 : 0.16
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) {
      const u = i / d.length
      const env = on ? Math.sin(u * Math.PI) : Math.pow(1 - u, 2)
      d[i] = (Math.random() * 2 - 1) * env
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const filt = ctx.createBiquadFilter()
    filt.type = 'bandpass'
    filt.frequency.value = on ? 1400 : 520
    filt.Q.value = 1.2
    const g = ctx.createGain()
    g.gain.value = on ? 0.1 : 0.08
    src.connect(filt).connect(g).connect(ctx.destination)
    src.start(now)
  }

  public setFireLevel(level01: number, dt: number): void {
    this.fireTarget = level01
    if (!this.enabled || !this.ctx || !this.fireGain) return
    this.fireGain.gain.setTargetAtTime(level01 * 0.12, this.ctx.currentTime, 0.12)
    if (level01 > 0.15) {
      this.fireTimer -= dt
      if (this.fireTimer <= 0) {
        this.fireTimer = 0.22 + Math.random() * 0.55
        this.playEmberPop(level01)
      }
    }
  }

  private playEmberPop(level01: number): void {
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(1100 + Math.random() * 1400, now)
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.025)
    g.gain.setValueAtTime(0.028 * level01, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03)
    osc.connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.035)
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {})
      this.ctx = null
    }
  }
}
