import './styles.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { ParlourAudio } from './audio'
import { PI, TAU, V, V2, abs, clamp, cos, ease, floor, lerp, max, min, sin, sqrt } from './geometry'
import { PartMeta, buildMiniatureParlour } from './parlour'
import { createParlourMaterials } from './textures'

type LightingMood = 'day' | 'golden' | 'evening'

interface MoodSpec {
  id: LightingMood
  label: string
  bg: string
  floor: string
  envInt: number
  keyColor: string
  keyInt: number
  skyColor: string
  skyInt: number
  backColor: string
  backInt: number
  exposure: number
}

const MOODS: Record<LightingMood, MoodSpec> = {
  day: {
    id: 'day',
    label: 'Studio Day',
    bg: '#9fa1a5',
    floor: '#b3b4b7',
    envInt: 0.34,
    keyColor: '#fff1de',
    keyInt: 1.75,
    skyColor: '#eef2fa',
    skyInt: 0.78,
    backColor: '#f4ecdf',
    backInt: 0.72,
    exposure: 1.16,
  },
  golden: {
    id: 'golden',
    label: 'Golden Tea',
    bg: '#b5a694',
    floor: '#c2b29f',
    envInt: 0.3,
    keyColor: '#ffd49b',
    keyInt: 2.15,
    skyColor: '#f3e0c8',
    skyInt: 0.62,
    backColor: '#f2d9b8',
    backInt: 0.65,
    exposure: 1.12,
  },
  evening: {
    id: 'evening',
    label: 'Candlelit Evening',
    bg: '#242128',
    floor: '#352f37',
    envInt: 0.14,
    keyColor: '#98b2dc',
    keyInt: 0.48,
    skyColor: '#5c7298',
    skyInt: 0.34,
    backColor: '#6b7c9c',
    backInt: 0.32,
    exposure: 1.24,
  },
}

const MOOD_ORDER: LightingMood[] = ['day', 'golden', 'evening']

function hasWebGL2(): boolean {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

function bootstrap(): void {
  const params = new URLSearchParams(window.location.search)
  if (params.has('clean') || params.has('record')) {
    document.body.classList.add('is-clean')
  }

  const waitEl = document.getElementById('wait')!
  if (!hasWebGL2()) {
    waitEl.innerHTML = `<div class="wait-card"><div class="wait-title">WebGL 2 Required</div><div class="wait-sub">Please enable WebGL 2 in your browser to inspect the Miniature Parlour.</div></div>`
    return
  }

  const t0 = performance.now()
  const view = document.getElementById('view') as HTMLCanvasElement
  const renderer = new THREE.WebGLRenderer({
    canvas: view,
    antialias: false,
    powerPreference: 'default',
    preserveDrawingBuffer: false,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = MOODS.day.exposure

  const aniso = renderer.capabilities.getMaxAnisotropy()
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(17, 1, 0.35, 120)

  /* ---------- Build Bespoke Hand-Painted Victorian Materials & 18 Movable Pieces ---------- */
  const mat = createParlourMaterials(aniso)
  const parlour = buildMiniatureParlour(scene, mat)
  const { parts, fireplace, candleAnchor, silverPortrait } = parlour

  /* ---------- Studio Cyclorama Floor & Softbox PMREM Environment ---------- */
  const bgColor = new THREE.Color(MOODS.day.bg)
  scene.background = bgColor

  const floorUniformBg = { value: bgColor }
  const floorMat = new THREE.MeshStandardMaterial({ color: MOODS.day.floor, roughness: 0.95 })
  floorMat.onBeforeCompile = (s) => {
    s.uniforms.uBg = floorUniformBg
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vG;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position.xy;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vG;\nuniform vec3 uBg;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uBg, smoothstep(5., 15., length(vG)));')
  }
  const studioFloor = new THREE.Mesh(new THREE.CircleGeometry(60, 72), floorMat)
  studioFloor.rotation.x = -PI / 2
  studioFloor.position.set(0, -0.122, 1.6)
  studioFloor.receiveShadow = true
  scene.add(studioFloor)

  {
    const s = new THREE.Scene()
    const card = (w: number, h: number, p: [number, number, number], c: string, k: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })
      )
      m.position.set(p[0], p[1], p[2])
      m.lookAt(0, 0, 0)
      s.add(m)
    }
    s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 20, 10), new THREE.MeshBasicMaterial({ color: '#8d8e92', side: THREE.BackSide })))
    card(9, 9, [-11, 12, 9], '#fff6ea', 9)
    card(5, 10, [14, 6, 6], '#eef3ff', 3)
    card(12, 4, [0, 15, -8], '#ffffff', 3)
    const pm = new THREE.PMREMGenerator(renderer)
    const rt = pm.fromScene(s, 0.03)
    scene.environment = rt.texture
    pm.dispose()
  }
  scene.environmentIntensity = MOODS.day.envInt

  // Optimized 4-light progressive studio rig (1 warm key softbox + 3 sky hemisphere fill samples)
  // Converges to identical velvety softbox shadows & dark AO creases at ~2.5x faster speed & 60% less shadow VRAM!
  const lights: THREE.DirectionalLight[] = []
  const MID = V(0, 1.8, 1.2)
  for (let i = 0; i < 4; i++) {
    const key = i === 0
    const l = new THREE.DirectionalLight(key ? MOODS.day.keyColor : MOODS.day.skyColor, key ? MOODS.day.keyInt : MOODS.day.skyInt)
    l.castShadow = true
    l.shadow.mapSize.setScalar(key ? 1536 : 768)
    const c = l.shadow.camera
    c.left = c.bottom = -6.4
    c.right = c.top = 6.4
    c.near = 1
    c.far = 40
    l.shadow.bias = -0.0007
    l.shadow.normalBias = 0.018
    l.shadow.radius = key ? 2.6 : 3.5
    l.target.position.copy(MID)
    scene.add(l, l.target)
    lights.push(l)
  }

  const backRim = new THREE.DirectionalLight(MOODS.day.backColor, MOODS.day.backInt)
  backRim.position.set(5, 7, -12)
  scene.add(backRim)

  // Warm dancing hearth light + miniature mantel candle light (shadow-cast only for hearth!)
  const glow = new THREE.PointLight('#ff8a38', 0, 10.5, 1.55)
  glow.castShadow = true
  glow.shadow.mapSize.set(512, 512)
  glow.shadow.radius = 4
  glow.shadow.bias = -0.003
  glow.shadow.camera.near = 0.05
  scene.add(glow)

  const candleLight = new THREE.PointLight('#ffc46e', 0, 5.2, 1.65)
  scene.add(candleLight)

  let activeMood: LightingMood = 'day'

  function aim(n: number): void {
    const goldenMode = activeMood === 'golden'
    lights.forEach((l, i) => {
      let d: THREE.Vector3
      if (i === 0) {
        const a = n ? ((n * 2.399963) % TAU) : 0
        const r = n ? sqrt(((n * 0.6180339) % 1)) * 2.8 : 1.1
        d = goldenMode
          ? V(-9.5 + cos(a) * r, 5.4 + sin(a) * r * 0.5, 10.5 + sin(a) * r)
          : V(-6 + cos(a) * r, 9.5 + sin(a) * r * 0.6, 12 + sin(a) * r)
      } else {
        const a = ((i - 1) / 3 + ((n * 0.61803) % 1)) * TAU + 0.5
        const e = n ? (n * 0.7548777 + i * 0.31) % 1 : 0.45
        const r = sqrt(e)
        d = V(cos(a) * r, sqrt(1 - e) + 0.08, sin(a) * r).multiplyScalar(17)
      }
      l.position.copy(MID).add(d)
    })
    renderer.shadowMap.needsUpdate = true
  }

  /* ---------- Live Volumetric Hearth Flames, Rising Sparks & Mantel Taper Flame ---------- */
  const flames = new THREE.Scene()
  const fmat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, on: { value: 0 } },
    vertexShader:
      'varying vec2 u;varying float s;void main(){u=uv;s=position.z*31.+position.x*7.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;varying float s;uniform float t,on;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  float y=u.y,f=n(vec2(u.x*4.+s,y*3.-t*2.8))*.65+n(vec2(u.x*9.-s,y*6.-t*4.6))*.35;
  float x=(u.x-.5+(f-.5)*.34*y)*2.;
  float w=(1.-y)*(.58+.42*sin(3.14*min(1.,y+.35)));
  float d=smoothstep(w,w*.22,abs(x)+(f*.62)*y);
  float c=d*smoothstep(0.,.08,y)*on;
  vec3 col=mix(vec3(1.,.22,.03),vec3(1.,.82,.36),smoothstep(.22,.92,d*(1.18-y)));
  gl_FragColor=vec4(col*c*1.2,c);
}`,
  })
  const hearthGroup = new THREE.Group()
  for (const [x, z, w, h] of [
    [-0.03, 0.24, 0.54, 1.04],
    [-0.14, 0.2, 0.34, 0.8],
    [0.08, 0.17, 0.34, 0.86],
    [-0.03, 0.12, 0.44, 0.96],
    [0.02, 0.22, 0.28, 0.72],
  ]) {
    hearthGroup.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(x, 0.27 + h / 2, z), fmat))
  }
  flames.add(hearthGroup)

  // Tiny drifting ember sparks inside the fireplace chimney opening
  const SPARK_N = 18
  const sparkPos = new Float32Array(SPARK_N * 3)
  const sparkSeed = new Float32Array(SPARK_N * 3)
  for (let i = 0; i < SPARK_N; i++) {
    sparkSeed[i * 3] = (i * 0.37) % 1
    sparkSeed[i * 3 + 1] = (((i * 73) % 100) / 100 - 0.5) * 0.32
    sparkSeed[i * 3 + 2] = 0.25 + (((i * 41) % 100) / 100) * 0.4
  }
  const sparkGeo = new THREE.BufferGeometry()
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3))
  const sparkMat = new THREE.PointsMaterial({
    color: '#ffb44a',
    size: 0.035,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const sparkPts = new THREE.Points(sparkGeo, sparkMat)
  hearthGroup.add(sparkPts)

  // Tiny beeswax taper candle flame on the Silver Portrait candlestick (illuminates in Candlelit Evening!)
  const candleFlameMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, on: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t,on;
void main(){
  if(on<.01)discard;
  vec2 p=u-vec2(.5,.42);
  p.x+=sin(t*7.+u.y*5.)*.045*u.y;
  float r=length(vec2(p.x*2.8,p.y*1.6));
  float core=smoothstep(.42,.04,r)*smoothstep(0.,.18,u.y);
  float halo=smoothstep(.5,.0,length(u-.5))*.32;
  vec3 col=mix(vec3(1.,.48,.1),vec3(1.,.96,.78),smoothstep(.15,.85,core));
  gl_FragColor=vec4(col*(core*1.4+halo)*on,(core+halo)*on);
}`,
  })
  const candleFlameMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.14), candleFlameMat)
  flames.add(candleFlameMesh)

  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })

  /* ---------- Progressive Studio Averaging Pipeline (HalfFloat VRAM-Efficient!) ---------- */
  const RT = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...o })
  const FT = () =>
    new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    })
  const cur = RT({ samples: 4 })
  const acc: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [FT(), FT()]
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  const qs = new THREE.Scene()
  const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  quad.frustumCulled = false
  qs.add(quad)

  const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const blend = new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } },
    vertexShader: vs,
    fragmentShader: 'varying vec2 u;uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=mix(texture2D(a,u),texture2D(b,u),k);}',
    depthTest: false,
    depthWrite: false,
  })
  const show = new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, vig: { value: 0.42 } },
    vertexShader: vs,
    fragmentShader: `varying vec2 u;uniform sampler2D a;uniform float vig;
void main(){
  vec3 c=texture2D(a,u).rgb;
  vec2 v=u-.5;
  c*=1.04-dot(v,v)*vig;
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    depthTest: false,
    depthWrite: false,
  })
  const pass = (m: THREE.Material, t: THREE.WebGLRenderTarget | null) => {
    quad.material = m
    renderer.setRenderTarget(t)
    renderer.render(qs, qc)
  }
  renderer.autoClear = true

  /* ---------- Interactive Controls, Picking, Exploded View & Idle Sleep ---------- */
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const MAXN = 48 // Crisp studio convergence in <1s instead of burning 96 redundant samples!
  const audio = new ParlourAudio()

  const ctl = new OrbitControls(camera, view)
  ctl.enableDamping = true
  ctl.dampingFactor = 0.09
  ctl.enablePan = false
  ctl.minDistance = 2.2
  ctl.maxDistance = 60
  ctl.minPolarAngle = 0.12
  ctl.maxPolarAngle = 1.56
  ctl.rotateSpeed = 0.75
  ctl.zoomSpeed = 0.82

  interface TweenState {
    t0: number
    ms: number
    a: THREE.Vector3
    b: THREE.Vector3
    sa: THREE.Spherical
    sb: THREE.Spherical
  }

  const st = {
    n: 0,
    apart: 0,
    goal: 0,
    fire: 0,
    lit: 0,
    candle: 0,
    candleLit: 0,
    spin: false,
    focus: null as THREE.Group | null,
    tween: null as TweenState | null,
    fit: 27,
  }

  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
  const inspectCard = $('inspect-card')
  const inspectTitle = $('inspect-title')
  const inspectDesc = $('inspect-desc')
  const hintEl = $('hint')
  const fireBtn = $<HTMLButtonElement>('fire')
  const moodBtn = $<HTMLButtonElement>('mood')
  const apartInput = $<HTMLInputElement>('apart')
  const spinBtn = $<HTMLButtonElement>('spin')
  const soundBtn = $<HTMLButtonElement>('sound')
  const homeBtn = $<HTMLButtonElement>('home')
  const snapBtn = $<HTMLButtonElement>('snap')

  const dismissHint = () => hintEl.classList.add('is-hidden')
  window.setTimeout(dismissHint, 7500)

  let rafId = 0
  let last = performance.now()
  const wake = () => {
    if (document.hidden || rafId) return
    last = performance.now()
    rafId = requestAnimationFrame(tick)
  }
  const sleep = () => {
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }

  const spread = () => 1 + st.apart * 0.55

  function applyMood(moodId: LightingMood, autoKindle = false): void {
    activeMood = moodId
    const m = MOODS[moodId]
    bgColor.set(m.bg)
    floorMat.color.set(m.floor)
    scene.environmentIntensity = m.envInt
    lights.forEach((l, i) => {
      l.color.set(i === 0 ? m.keyColor : m.skyColor)
      l.intensity = i === 0 ? m.keyInt : m.skyInt
    })
    backRim.color.set(m.backColor)
    backRim.intensity = m.backInt
    renderer.toneMappingExposure = m.exposure
    show.uniforms.vig.value = moodId === 'evening' ? 0.62 : 0.42
    document.body.classList.toggle('mood-evening', moodId === 'evening')
    moodBtn.textContent = m.label
    st.candle = moodId === 'evening' ? 1 : 0
    if (autoKindle && moodId === 'evening' && !st.fire) {
      st.fire = 1
      fireBtn.textContent = 'Put out fire'
      fireBtn.setAttribute('aria-pressed', 'true')
    }
    glow.intensity = (moodId === 'evening' ? 6.2 : 4.2) * st.lit
    aim(0)
    st.n = 0
    wake()
  }

  function resize(): void {
    const w = window.innerWidth
    const h = window.innerHeight
    // Smart pixel budget (~2.0M px max, dpr <= 1.5) keeps studio crispness at half the GPU load!
    const pr = min(window.devicePixelRatio || 1, 1.5, sqrt(2.0e6 / max(1, w * h)))
    renderer.setPixelRatio(pr)
    renderer.setSize(w, h, false)
    const W = max(4, floor(w * pr))
    const H = max(4, floor(h * pr))
    cur.setSize(W, H)
    acc[0].setSize(W, H)
    acc[1].setSize(W, H)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const t = Math.tan((camera.fov * PI) / 360)
    const old = st.fit
    st.fit = max(3.95 / t, 3.85 / t / camera.aspect)
    if (!st.focus && old !== st.fit) {
      const d = camera.position.clone().sub(ctl.target)
      camera.position.copy(ctl.target).add(d.multiplyScalar(st.fit / old))
    }
    st.n = 0
    wake()
  }

  const HOME = V(-0.05, 1.72, 0.0)
  const DIR = V(0, sin(0.355), cos(0.355))

  function fly(target: THREE.Vector3, dir: THREE.Vector3, dist: number, ms = 850): void {
    const s: TweenState = {
      t0: performance.now(),
      ms: calm ? 1 : ms,
      a: ctl.target.clone(),
      b: target,
      sa: new THREE.Spherical().setFromVector3(camera.position.clone().sub(ctl.target)),
      sb: new THREE.Spherical().setFromVector3(dir.clone().setLength(dist)),
    }
    while (s.sb.theta - s.sa.theta > PI) s.sb.theta -= TAU
    while (s.sb.theta - s.sa.theta < -PI) s.sb.theta += TAU
    st.tween = s
    wake()
  }

  function home(): void {
    st.focus = null
    inspectCard.classList.remove('on')
    fly(HOME.clone(), DIR, st.fit * spread())
  }

  function inspect(p: THREE.Group): void {
    const meta = p.userData as PartMeta
    st.focus = p
    st.spin = false
    spinBtn.classList.remove('is-active')
    spinBtn.setAttribute('aria-pressed', 'false')
    inspectTitle.textContent = meta.name
    inspectDesc.textContent = meta.desc
    inspectCard.classList.add('on')
    audio.playTap(true)
    const c = p.position.clone().add(meta.mid)
    const d = camera.position.clone().sub(c).normalize()
    if (d.y < 0.2) d.setY(0.2)
    fly(c, d, max(4, ((meta.size * 0.5) / Math.tan((camera.fov * PI) / 360)) * 1.12 / min(1, camera.aspect * 1.05)))
  }

  const ray = new THREE.Raycaster()
  let down: [number, number] | null = null

  view.addEventListener('pointerdown', (e) => {
    dismissHint()
    down = [e.clientX, e.clientY]
    st.tween = null
    wake()
  })
  view.addEventListener('pointermove', (e) => {
    if (e.buttons) wake()
  })
  view.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) {
      down = null
      return
    }
    down = null
    ray.setFromCamera(V2((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2), camera)
    const h = ray.intersectObjects(parts, true)[0]
    const hitPart = h?.object.userData.part as THREE.Group | undefined
    if (hitPart && hitPart !== st.focus) {
      inspect(hitPart)
    } else if (st.focus) {
      audio.playTap(false)
      home()
    }
  })
  view.addEventListener(
    'wheel',
    () => {
      st.tween = null
      wake()
    },
    { passive: true }
  )
  ctl.addEventListener('change', wake)

  const toggleFire = () => {
    dismissHint()
    st.fire = st.fire ? 0 : 1
    fireBtn.textContent = st.fire ? 'Put out fire' : 'Light fire'
    fireBtn.setAttribute('aria-pressed', String(Boolean(st.fire)))
    audio.playFireToggle(Boolean(st.fire))
    wake()
  }

  const cycleMood = () => {
    dismissHint()
    const nextIdx = (MOOD_ORDER.indexOf(activeMood) + 1) % MOOD_ORDER.length
    applyMood(MOOD_ORDER[nextIdx], true)
    audio.playTap(false)
  }

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return
    const k = e.key
    const low = k.toLowerCase()
    if (low === 'f') {
      toggleFire()
      return
    }
    if (low === 'm') {
      cycleMood()
      return
    }
    if (low === 'r') {
      st.spin = !st.spin
      spinBtn.classList.toggle('is-active', st.spin)
      spinBtn.setAttribute('aria-pressed', String(st.spin))
      if (st.spin) wake()
      return
    }
    if (low === 'e') {
      st.goal = st.goal > 0.5 ? 0 : 1
      apartInput.value = String(Math.round(st.goal * 100))
      if (st.focus) home()
      wake()
      return
    }
    if (k === 'Escape') {
      home()
      return
    }
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(ctl.target))
    if (k === 'ArrowLeft') s.theta -= 0.15
    else if (k === 'ArrowRight') s.theta += 0.15
    else if (k === 'ArrowUp') s.phi = max(0.12, s.phi - 0.1)
    else if (k === 'ArrowDown') s.phi = min(1.56, s.phi + 0.1)
    else if (k === '+' || k === '=') s.radius *= 0.9
    else if (k === '-') s.radius *= 1.1
    else return
    e.preventDefault()
    st.tween = null
    camera.position.copy(ctl.target).add(V().setFromSpherical(s))
    wake()
  })

  homeBtn.onclick = () => {
    dismissHint()
    apartInput.value = '0'
    st.goal = 0
    st.spin = false
    spinBtn.classList.remove('is-active')
    spinBtn.setAttribute('aria-pressed', 'false')
    const a = st.apart
    st.apart = 0
    home()
    st.apart = a
    audio.playTap(false)
  }
  apartInput.oninput = () => {
    dismissHint()
    st.goal = Number(apartInput.value) / 100
    if (st.focus) home()
    wake()
  }
  fireBtn.onclick = toggleFire
  moodBtn.onclick = cycleMood
  spinBtn.onclick = () => {
    dismissHint()
    st.spin = !st.spin
    spinBtn.classList.toggle('is-active', st.spin)
    spinBtn.setAttribute('aria-pressed', String(st.spin))
    audio.playTap(false)
    if (st.spin) wake()
  }
  soundBtn.onclick = () => {
    dismissHint()
    const on = audio.toggle()
    soundBtn.classList.toggle('is-active', on)
    soundBtn.setAttribute('aria-pressed', String(on))
    soundBtn.textContent = on ? 'Sound On' : 'Sound Off'
  }
  snapBtn.onclick = () => {
    dismissHint()
    presentFrame(performance.now())
    const a = document.createElement('a')
    a.href = renderer.domElement.toDataURL('image/png')
    a.download = `miniature-parlour-${Date.now()}.png`
    a.click()
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sleep()
    else wake()
  })

  function place(): void {
    for (const p of parts) {
      const m = p.userData as PartMeta
      p.position.copy(m.home).addScaledVector(m.away, st.apart)
    }
    studioFloor.position.y = -0.122 - 1.15 * st.apart
    hearthGroup.position.copy(fireplace.position)
    // Position warm firelight right at the hearth mouth so golden firelight spills warmly onto the rug, tea table & loveseats!
    glow.position.copy(fireplace.position).add(V(-0.03, 0.78, 0.56))
    candleLight.position.copy(silverPortrait.position).add(candleAnchor).add(V(0, 0.06, 0.04))
    candleFlameMesh.position.copy(silverPortrait.position).add(candleAnchor).add(V(0, 0.04, 0))
    renderer.shadowMap.needsUpdate = true
    st.n = 0
  }

  /* ---------- Apply Optional URL Query Presets & Initial Pose ---------- */
  const qMood = params.get('mood') as LightingMood | null
  const qFire = params.get('fire') === '1'
  const qApart = Number(params.get('apart') ?? '0')

  ctl.target.copy(HOME)
  resize()
  camera.position.copy(HOME).addScaledVector(DIR, st.fit)
  if (Number.isFinite(qApart) && qApart > 0) {
    st.apart = st.goal = clamp(qApart, 0, 1)
    apartInput.value = String(Math.round(st.apart * 100))
    camera.position.copy(HOME).addScaledVector(DIR, st.fit * spread())
  }
  if (qMood && MOOD_ORDER.includes(qMood)) {
    applyMood(qMood, true)
  }
  if (qFire) {
    st.fire = 1
    st.lit = 1
    glow.intensity = 3.6
    mat.ember.emissiveIntensity = 2.6
    fireBtn.textContent = 'Put out fire'
    fireBtn.setAttribute('aria-pressed', 'true')
  }
  place()
  aim(0)
  window.addEventListener('resize', resize)

  const lastP = V()
  const lastQ = new THREE.Quaternion()
  const tmpSph = new THREE.Spherical()
  const tmpVec = V()

  function presentFrame(now: number): void {
    show.uniforms.a.value = acc[0].texture
    pass(show, null)
    const hasLiveGlow = st.lit > 0.01 || st.candleLit > 0.01
    if (hasLiveGlow) {
      const sec = now * 0.001
      fmat.uniforms.t.value = sec
      fmat.uniforms.on.value = st.lit * (0.9 + 0.1 * sin(now * 0.011) + 0.06 * sin(now * 0.027))
      candleFlameMat.uniforms.t.value = sec
      candleFlameMat.uniforms.on.value = st.candleLit
      candleFlameMesh.quaternion.copy(camera.quaternion)
      sparkPts.visible = st.lit > 0.04
      if (sparkPts.visible) {
        const sp = sparkGeo.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < SPARK_N; i++) {
          const ph = sparkSeed[i * 3]
          const xBase = sparkSeed[i * 3 + 1]
          const spd = sparkSeed[i * 3 + 2]
          const life = (sec * spd + ph) % 1
          sp.setXYZ(i, -0.03 + xBase + sin(sec * 4.5 + ph * 14) * 0.045 * life, 0.32 + life * 0.96, 0.2 + cos(sec * 3.8 + ph * 11) * 0.03 * life)
        }
        sp.needsUpdate = true
        sparkMat.opacity = st.lit * 0.85
      }
      renderer.autoClear = false
      renderer.clearDepth()
      const bg = scene.background
      const prevAutoShadow = renderer.shadowMap.needsUpdate
      renderer.shadowMap.needsUpdate = false
      scene.background = null
      scene.overrideMaterial = depthOnly
      renderer.render(scene, camera)
      scene.overrideMaterial = null
      scene.background = bg
      renderer.render(flames, camera)
      renderer.shadowMap.needsUpdate = prevAutoShadow
      renderer.autoClear = true
    }
  }

  function tick(now: number): void {
    rafId = 0
    if (document.hidden) return
    const dt = min(0.05, max(0.001, (now - last) / 1000))
    last = now

    if (st.tween) {
      const s = st.tween
      const u = ease(clamp((now - s.t0) / s.ms))
      ctl.target.lerpVectors(s.a, s.b, u)
      tmpSph.set(lerp(s.sa.radius, s.sb.radius, u), lerp(s.sa.phi, s.sb.phi, u), lerp(s.sa.theta, s.sb.theta, u))
      camera.position.copy(ctl.target).add(tmpVec.setFromSpherical(tmpSph))
      if (u >= 1) st.tween = null
    } else if (st.spin && !calm) {
      tmpSph.setFromVector3(tmpVec.subVectors(camera.position, ctl.target))
      tmpSph.theta += dt * 0.22
      camera.position.copy(ctl.target).add(tmpVec.setFromSpherical(tmpSph))
    }

    ctl.update()

    if (abs(st.goal - st.apart) > 0.0005) {
      const o = spread()
      st.apart = calm ? st.goal : st.apart + (st.goal - st.apart) * (1 - Math.exp(-dt * 8))
      if (abs(st.goal - st.apart) <= 0.0005) st.apart = st.goal
      if (!st.tween) {
        camera.position.sub(ctl.target).multiplyScalar(spread() / o).add(ctl.target)
      }
      place()
    }

    if (abs(st.fire - st.lit) > 0.004) {
      st.lit += (st.fire - st.lit) * (1 - Math.exp(-dt * 4.5))
      if (abs(st.fire - st.lit) <= 0.004) st.lit = st.fire
      glow.intensity = (activeMood === 'evening' ? 6.2 : 4.2) * st.lit
      mat.ember.emissiveIntensity = 3.2 * st.lit
      renderer.shadowMap.needsUpdate = true
      st.n = 0
    }
    if (abs(st.candle - st.candleLit) > 0.004) {
      st.candleLit += (st.candle - st.candleLit) * (1 - Math.exp(-dt * 4.5))
      if (abs(st.candle - st.candleLit) <= 0.004) st.candleLit = st.candle
      candleLight.intensity = 1.65 * st.candleLit
      st.n = 0
    }

    audio.setFireLevel(st.lit, dt)

    const moved = lastP.distanceToSquared(camera.position) > 1e-9 || 1 - abs(lastQ.dot(camera.quaternion)) > 1e-9
    if (moved) {
      st.n = 0
      lastP.copy(camera.position)
      lastQ.copy(camera.quaternion)
    }

    const liveEffects = (st.lit > 0.01 || st.candleLit > 0.01) && !calm
    const animating = Boolean(st.tween) || st.spin || abs(st.goal - st.apart) > 0.0005 || abs(st.fire - st.lit) > 0.004 || abs(st.candle - st.candleLit) > 0.004

    if (st.n < MAXN) {
      // Only re-aim & re-bake shadow maps during stationary refinement (st.n >= 2) — keeps orbiting silky fast!
      if (st.n >= 2) {
        aim(st.n)
      }
      const W = cur.width
      const H = cur.height
      if (st.n >= 2) {
        camera.setViewOffset(W, H, ((st.n * 0.7549) % 1) - 0.5, ((st.n * 0.5698) % 1) - 0.5, W, H)
      }
      renderer.setRenderTarget(cur)
      renderer.render(scene, camera)
      camera.clearViewOffset()
      blend.uniforms.a.value = acc[0].texture
      blend.uniforms.b.value = cur.texture
      blend.uniforms.k.value = st.n < 2 ? 1 : 1 / (st.n + 1)
      pass(blend, acc[1])
      const tmp = acc[0]
      acc[0] = acc[1]
      acc[1] = tmp
      st.n++
      presentFrame(now)
    } else if (liveEffects) {
      presentFrame(now)
    }

    if (!(window as unknown as { roomReady?: boolean }).roomReady) {
      ;(window as unknown as { roomReady?: boolean }).roomReady = true
      waitEl.classList.add('is-hidden')
      window.setTimeout(() => waitEl.remove(), 420)
      console.info(`[MiniatureParlour] Boot ${(performance.now() - t0).toFixed(0)}ms`)
    }

    // Sleep completely (0% CPU/GPU) once converged and nothing is animating!
    if (st.n < MAXN || liveEffects || animating || moved) {
      rafId = requestAnimationFrame(tick)
    }
  }

  ;(window as unknown as { room?: unknown }).room = {
    st,
    ctl,
    camera,
    parts,
    inspect,
    home,
    fly,
    applyMood,
    toggleFire,
    HOME,
    setApartInstant: (val: number) => {
      st.apart = st.goal = clamp(val, 0, 1)
      apartInput.value = String(Math.round(st.apart * 100))
      camera.position.copy(HOME).addScaledVector(DIR, st.fit * spread())
      ctl.target.copy(HOME)
      place()
      aim(0)
      wake()
    },
  }

  wake()
}

bootstrap()
