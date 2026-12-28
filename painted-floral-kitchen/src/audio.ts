/**
 * Procedural WebAudio engine for the Painted Floral Kitchen:
 * - Hinge creak scaled by door angular velocity
 * - Soft wood magnetic catch tap on door/drawer close
 * - Wooden drawer runner rumble + quiet contents rattle
 * - Continuous filtered-noise tap water flow & splash (reacts to flow rate + basin/vessel impact!)
 * - Ceramic/wood pick-up & placement clink, valve click, and plant watering pour
 */
export class KitchenAudio {
  private ctx: AudioContext | null = null
  private noiseBuf: AudioBuffer | null = null
  private volume = 0.7
  private lastCreakMs = 0
  private lastRumbleMs = 0

  // Continuous running water synth nodes
  private waterSrc: AudioBufferSourceNode | null = null
  private waterFilter: BiquadFilterNode | null = null
  private waterSplashFilter: BiquadFilterNode | null = null
  private waterGain: GainNode | null = null
  private waterSplashGain: GainNode | null = null

  // Continuous gas flame hiss & boiling water murmur synth nodes
  private stoveSrc: AudioBufferSourceNode | null = null
  private flameFilter: BiquadFilterNode | null = null
  private flameGain: GainNode | null = null
  private boilFilter: BiquadFilterNode | null = null
  private boilGain: GainNode | null = null
  private lastBubblePopMs = 0

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v))
    if (this.volume <= 0.001 && this.ctx) {
      if (this.waterGain) this.waterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05)
      this.waterSplashGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05)
      this.flameGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05)
      this.boilGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05)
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
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1
      }
      this.noiseBuf = buf
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  playHingeCreak(speed: number): void {
    const nowMs = performance.now()
    if (speed < 0.25 || nowMs - this.lastCreakMs < 130) return
    this.lastCreakMs = nowMs
    const ctx = this.ensure()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    const baseF = 380 + Math.min(420, speed * 140)
    osc.frequency.setValueAtTime(baseF, now)
    osc.frequency.exponentialRampToValueAtTime(baseF * 1.28, now + 0.06)
    osc.frequency.exponentialRampToValueAtTime(baseF * 0.9, now + 0.13)

    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(1150, now)
    bp.Q.setValueAtTime(6.0, now)

    const g = ctx.createGain()
    const amp = Math.min(0.06, speed * 0.018) * this.volume
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), now + 0.025)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)

    osc.connect(bp).connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.15)
  }

  playWoodTap(strength = 0.7): void {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(175, now)
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.065)

    const g = ctx.createGain()
    const amp = Math.min(0.28, 0.14 + strength * 0.12) * this.volume
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), now + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085)

    osc.connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.09)
  }

  playDrawerRumble(speed: number): void {
    const nowMs = performance.now()
    if (speed < 0.08 || nowMs - this.lastRumbleMs < 140) return
    this.lastRumbleMs = nowMs
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const now = ctx.currentTime

    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const lp = ctx.createBiquadFilter()
    lp.type = 'bandpass'
    lp.frequency.setValueAtTime(220 + Math.min(260, speed * 380), now)
    lp.Q.setValueAtTime(1.5, now)

    const g = ctx.createGain()
    const amp = Math.min(0.09, speed * 0.12) * this.volume
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), now + 0.025)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15)

    src.connect(lp).connect(g).connect(ctx.destination)
    src.start(now, Math.random() * 1.2, 0.16)

    // Quiet cutlery / utensil rattle
    if (Math.random() > 0.42) {
      const clink = ctx.createOscillator()
      clink.type = 'sine'
      clink.frequency.setValueAtTime(2400 + Math.random() * 1400, now + 0.02)
      const cg = ctx.createGain()
      cg.gain.setValueAtTime(0.0001, now + 0.02)
      cg.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.018 * this.volume), now + 0.026)
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.075)
      clink.connect(cg).connect(ctx.destination)
      clink.start(now + 0.02)
      clink.stop(now + 0.08)
    }
  }

  playItemPlace(material: 'ceramic' | 'wood' | 'glass' | 'metal' = 'ceramic'): void {
    const ctx = this.ensure()
    if (!ctx) return
    const now = ctx.currentTime
    const freqMap = { ceramic: 1280, wood: 260, glass: 2150, metal: 1740 }
    const osc = ctx.createOscillator()
    osc.type = material === 'wood' ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(freqMap[material], now)
    osc.frequency.exponentialRampToValueAtTime(freqMap[material] * 0.72, now + 0.08)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.12 * this.volume), now + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095)
    osc.connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.105)
  }

  playValveClick(): void {
    const ctx = this.ensure()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(920, now)
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.04)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.15 * this.volume), now + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05)
    osc.connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.055)
  }

  playWaterPour(): void {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(920, now)
    bp.frequency.exponentialRampToValueAtTime(1650, now + 0.42)
    bp.Q.setValueAtTime(2.6, now)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.14 * this.volume), now + 0.06)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48)
    src.connect(bp).connect(g).connect(ctx.destination)
    src.start(now, 0, 0.5)
  }

  /** Soft airy leaf rustle + optional delicate botanical bloom chime when clicking/watering flowers! */
  playLeafRustle(bloomChime = false): void {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const now = ctx.currentTime

    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(2900, now)
    bp.frequency.exponentialRampToValueAtTime(4200, now + 0.16)
    bp.Q.setValueAtTime(2.2, now)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.055 * this.volume), now + 0.025)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
    src.connect(bp).connect(g).connect(ctx.destination)
    src.start(now, Math.random() * 1.1, 0.24)

    if (bloomChime) {
      const notes = [587.33, 739.99, 880.0]
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.055
        const osc = ctx.createOscillator()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, t)
        const cg = ctx.createGain()
        cg.gain.setValueAtTime(0.0001, t)
        cg.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.045 * this.volume), t + 0.015)
        cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.36)
        osc.connect(cg).connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.38)
      })
    }
  }

  /**
   * Updates continuous running water acoustics according to flow (0..1) and impact target:
   * - 'stone': crisp high-mid splash in dry stone basin
   * - 'water': bubbly lower resonant splash into pooled basin water
   * - 'vessel': rising pitched hollow resonance as ceramic jug/mug fills!
   */
  updateWaterSound(flow: number, surface: 'stone' | 'water' | 'vessel', fillLevel = 0): void {
    if (flow <= 0.01 || this.volume <= 0.001) {
      if (this.waterGain && this.ctx) {
        this.waterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06)
        this.waterSplashGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06)
      }
      return
    }
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return

    if (!this.waterSrc) {
      this.waterSrc = ctx.createBufferSource()
      this.waterSrc.buffer = this.noiseBuf
      this.waterSrc.loop = true

      this.waterFilter = ctx.createBiquadFilter()
      this.waterFilter.type = 'bandpass'
      this.waterFilter.Q.value = 0.85

      this.waterGain = ctx.createGain()
      this.waterGain.gain.value = 0

      this.waterSplashFilter = ctx.createBiquadFilter()
      this.waterSplashFilter.type = 'bandpass'
      this.waterSplashFilter.Q.value = 2.8

      this.waterSplashGain = ctx.createGain()
      this.waterSplashGain.gain.value = 0

      this.waterSrc.connect(this.waterFilter).connect(this.waterGain).connect(ctx.destination)
      this.waterSrc.connect(this.waterSplashFilter).connect(this.waterSplashGain).connect(ctx.destination)
      this.waterSrc.start()
    }

    const now = ctx.currentTime
    const baseFreq = surface === 'vessel' ? 680 + fillLevel * 920 : surface === 'water' ? 880 : 1450
    const splashFreq = surface === 'vessel' ? 1200 + fillLevel * 1100 : surface === 'water' ? 1700 : 2850

    this.waterFilter!.frequency.setTargetAtTime(baseFreq + flow * 420, now, 0.08)
    this.waterSplashFilter!.frequency.setTargetAtTime(splashFreq + flow * 550, now, 0.08)
    this.waterGain!.gain.setTargetAtTime((0.02 + flow * 0.10) * this.volume, now, 0.07)
    this.waterSplashGain!.gain.setTargetAtTime((0.01 + flow * 0.075) * this.volume, now, 0.07)
  }

  /** Crisp piezo spark click + soft warm gas whoosh when lighting or shutting off a burner */
  playGasIgnite(igniteOn: boolean): void {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const now = ctx.currentTime

    // Brass knob mechanical click
    const click = ctx.createOscillator()
    click.type = 'triangle'
    click.frequency.setValueAtTime(igniteOn ? 1150 : 680, now)
    click.frequency.exponentialRampToValueAtTime(240, now + 0.032)
    const cg = ctx.createGain()
    cg.gain.setValueAtTime(0.0001, now)
    cg.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.14 * this.volume), now + 0.003)
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.04)
    click.connect(cg).connect(ctx.destination)
    click.start(now)
    click.stop(now + 0.045)

    if (!igniteOn) return

    // Double piezo spark tick + soft low gas ignition whoosh
    for (const off of [0.045, 0.105]) {
      const sp = ctx.createOscillator()
      sp.type = 'square'
      sp.frequency.setValueAtTime(3100, now + off)
      sp.frequency.exponentialRampToValueAtTime(1400, now + off + 0.015)
      const sg = ctx.createGain()
      sg.gain.setValueAtTime(0.0001, now + off)
      sg.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.075 * this.volume), now + off + 0.002)
      sg.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.018)
      sp.connect(sg).connect(ctx.destination)
      sp.start(now + off)
      sp.stop(now + off + 0.022)
    }

    const whoosh = ctx.createBufferSource()
    whoosh.buffer = this.noiseBuf
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(620, now + 0.11)
    lp.frequency.exponentialRampToValueAtTime(220, now + 0.42)
    const wg = ctx.createGain()
    wg.gain.setValueAtTime(0.0001, now + 0.10)
    wg.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.16 * this.volume), now + 0.15)
    wg.gain.exponentialRampToValueAtTime(0.0001, now + 0.46)
    whoosh.connect(lp).connect(wg).connect(ctx.destination)
    whoosh.start(now + 0.10, 0.2, 0.40)
  }

  /** High-frequency steam sizzle when water hits a hot pan or burner */
  playSizzle(): void {
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return
    const now = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.setValueAtTime(3200, now)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.14 * this.volume), now + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65)
    src.connect(hp).connect(g).connect(ctx.destination)
    src.start(now, Math.random() * 0.6, 0.7)
  }

  /** Continuous subtle gas-flame hiss & realistic simmering/rolling-boil bubble sound */
  updateCookingSound(flamePower: number, boilPower: number): void {
    if ((flamePower <= 0.01 && boilPower <= 0.01) || this.volume <= 0.001) {
      if (this.ctx) {
        this.flameGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
        this.boilGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.10)
      }
      return
    }
    const ctx = this.ensure()
    if (!ctx || !this.noiseBuf) return

    if (!this.stoveSrc) {
      this.stoveSrc = ctx.createBufferSource()
      this.stoveSrc.buffer = this.noiseBuf
      this.stoveSrc.loop = true

      this.flameFilter = ctx.createBiquadFilter()
      this.flameFilter.type = 'bandpass'
      this.flameFilter.frequency.value = 540
      this.flameFilter.Q.value = 0.7

      this.flameGain = ctx.createGain()
      this.flameGain.gain.value = 0

      this.boilFilter = ctx.createBiquadFilter()
      this.boilFilter.type = 'bandpass'
      this.boilFilter.frequency.value = 1150
      this.boilFilter.Q.value = 2.4

      this.boilGain = ctx.createGain()
      this.boilGain.gain.value = 0

      this.stoveSrc.connect(this.flameFilter).connect(this.flameGain).connect(ctx.destination)
      this.stoveSrc.connect(this.boilFilter).connect(this.boilGain).connect(ctx.destination)
      this.stoveSrc.start()
    }

    const now = ctx.currentTime
    this.flameGain!.gain.setTargetAtTime(flamePower * 0.038 * this.volume, now, 0.09)
    this.boilFilter!.frequency.setTargetAtTime(780 + boilPower * 720, now, 0.1)
    this.boilGain!.gain.setTargetAtTime(boilPower * 0.085 * this.volume, now, 0.1)

    // Delicate intermittent water-bubble bloop pops while actively boiling!
    const nowMs = performance.now()
    const popGap = 240 - boilPower * 155
    if (boilPower > 0.25 && nowMs - this.lastBubblePopMs > popGap) {
      this.lastBubblePopMs = nowMs
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      const f0 = 320 + Math.random() * 340
      osc.frequency.setValueAtTime(f0, now)
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.95, now + 0.045)
      const bg = ctx.createGain()
      const amp = (0.012 + boilPower * 0.028) * this.volume
      bg.gain.setValueAtTime(0.0001, now)
      bg.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), now + 0.008)
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)
      osc.connect(bg).connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.06)
    }
  }

  dispose(): void {
    if (this.waterSrc) {
      try {
        this.waterSrc.stop()
      } catch {
        // ignore
      }
      this.waterSrc = null
    }
    if (this.stoveSrc) {
      try {
        this.stoveSrc.stop()
      } catch {
        // ignore
      }
      this.stoveSrc = null
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {})
      this.ctx = null
      this.noiseBuf = null
    }
  }
}
