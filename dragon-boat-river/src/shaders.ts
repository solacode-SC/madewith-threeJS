import { HOR } from './math'

const NOISE_GLSL = `precision highp float;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
`

// Painted once onto 2560x1440 framebuffer: Song-dynasty Shan Shui karst mountains, hemp-fiber cun brushwork, sun & misty pagoda
export const PAINT_FS =
  NOISE_GLSL +
  `uniform vec2 res;
vec3 col;
void peak(vec2 p,float cx,float base,float h,float w,float den,float sd){
  float dx=p.x-cx+(fbm(vec2(p.y*.012,sd))-.5)*48.;
  float up=(base-p.y)/h; if(up<-.05||up>1.15||abs(dx)>w*1.75)return;
  float a=abs(dx)/w;
  float ridge=1.-pow(a,2.65)*.86-(fbm(vec2(p.x*.028,sd+3.))-.5)*.2-(ns(vec2(p.x*.16,sd))-.5)*.036;
  float d=ridge-up; float m=smoothstep(-.004,.012,d); if(m<=0.)return;
  float s=dx/(w*pow(max(1.02-up,.02),.37));
  float cun=fbm(vec2(s*7.5+sd+(fbm(p*.02+sd)-.5)*2.2,up*3.2+sd));
  float fine=fbm(vec2(s*32.+sd,up*9.5));
  float ink=.42+.52*smoothstep(.35,.70,cun)*(.55+.45*fine)+.21*smoothstep(-.1,1.,s);
  ink+=.35*exp(-d*26.);
  float moss=smoothstep(.49,.70,fbm(p*.075+sd)*.62+fbm(p*.21+sd)*.42)*smoothstep(.45,.0,d);
  ink+=moss*.35;
  float mist=smoothstep(.02,.62,up+(fbm(vec2(p.x*.007,p.y*.02)+sd)-.5)*.4);
  vec3 hue=mix(vec3(.44,.53,.45),vec3(.19,.255,.23),clamp(ink-.24,0.,1.));
  hue=mix(hue,vec3(.46,.46,.31),.30*smoothstep(.45,.70,fbm(p*.011+sd*2.))*(1.-moss));
  col=mix(col,hue,m*mist*clamp(den*(.5+.62*ink),0.,.96));
}
void main(){
  vec2 p=gl_FragCoord.xy/res*vec2(1600.,900.);
  float g=p.y/560.;
  col=mix(vec3(.832,.822,.740),vec3(.905,.894,.826),smoothstep(0.,1.,g));
  col-=(fbm(p*.0042)-.5)*vec3(.10,.09,.085);
  float sun=length(p-vec2(215.,118.));
  col=mix(col,vec3(.97,.875,.61),smoothstep(44.,38.5,sun)*.90);
  col+=vec3(.11,.085,.032)*exp(-sun*.0125);
  float B=572.;
  peak(p,60.,B,300.,120.,.26,1.);peak(p,520.,B,365.,110.,.20,2.);peak(p,930.,B,330.,120.,.20,3.);peak(p,1190.,B,390.,105.,.20,4.);peak(p,1480.,B,310.,140.,.22,5.);
  peak(p,395.,B,300.,92.,.34,6.);peak(p,1310.,B,255.,130.,.34,7.);peak(p,1065.,B,220.,110.,.36,8.);
  peak(p,205.,B,378.,96.,.56,9.);peak(p,300.,B,262.,82.,.60,10.);peak(p,90.,B,215.,92.,.58,11.);peak(p,1540.,B,250.,130.,.46,12.);
  peak(p,745.,B,352.,86.,.84,13.);peak(p,655.,B,232.,72.,.84,14.);peak(p,848.,B,206.,92.,.86,15.);
  gl_FragColor=vec4(col,1.);
}`

// Real-time river compositor with live reflections, silk weave, valley mist & smooth Morning / Dusk / Lantern Night grading!
export const FINAL_FS =
  NOISE_GLSL +
  `uniform vec2 res,off;
uniform float sc,t,uDusk,uNight;
uniform sampler2D bg,obj,rfl;

vec3 gradeSky(vec3 c, vec2 p){
  // Golden vermilion sunset glow (Dusk)
  float sunD=length(p-vec2(215.,118.));
  vec3 duskTint = c * vec3(1.06, 0.87, 0.72) + vec3(0.14, 0.055, 0.015) * exp(-sunD * 0.0045);
  duskTint = mix(duskTint, vec3(0.95, 0.68, 0.42), smoothstep(420., 560., p.y) * 0.16);

  // Indigo silk-scroll nocturnal festival glow (Lantern Night) with luminous silver full moon
  vec3 nightTint = c * vec3(0.24, 0.30, 0.44) + vec3(0.02, 0.035, 0.065);
  float moon = length(p - vec2(215., 118.));
  nightTint = mix(nightTint, vec3(0.96, 0.94, 0.84), smoothstep(40., 35., moon) * 0.94);
  nightTint += vec3(0.16, 0.18, 0.22) * exp(-moon * 0.011);

  vec3 outC = mix(c, duskTint, uDusk);
  outC = mix(outC, nightTint, uNight);
  return outC;
}

vec3 land(vec2 p){
  vec3 base = texture2D(bg, clamp(p / vec2(1600., 900.), .002, .998)).rgb;
  return gradeSky(base, p);
}

void main(){
  vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),p=px/sc+off,suv=px/res;
  vec3 c;
  vec3 mistCol = mix(vec3(.915,.905,.85), vec3(.93,.79,.64), uDusk);
  mistCol = mix(mistCol, vec3(.22,.28,.38), uNight);
  vec3 hazeCol = mix(vec3(.89,.885,.82), vec3(.91,.74,.58), uDusk);
  hazeCol = mix(hazeCol, vec3(.19,.24,.35), uNight);

  if(p.y < ${HOR}.){
    c = land(p);
  } else {
    float k=(p.y-${HOR}.)/340., q=.16+k;
    vec2 w=vec2(p.x*.012/q,(p.y-560.)*.055/(q*.8+.1));
    float a=ns(w*vec2(1.,2.2)+vec2(t*.35,-t*.5)), b=ns(w*vec2(2.3,4.1)+vec2(-t*.42,t*.62)), f=ns(w*vec2(5.,9.)+vec2(t*.7,t*.8));
    vec2 d=vec2((a-.5)*20.+(b-.5)*12.,(b-.5)*34.+(a-.5)*22.+(f-.5)*7.)*(.06+k*.62);
    float my=${HOR}.-(p.y-${HOR}.)*1.05;
    vec3 r=vec3(0.);
    for(int i=0;i<5;i++){float o=float(i)-2.;r+=land(vec2(p.x+d.x+o*1.5,my+d.y*1.5+o*(4.+k*9.)));}
    r/=5.;
    vec3 waterTint = mix(vec3(.80,.815,.745), vec3(.78,.64,.52), uDusk);
    waterTint = mix(waterTint, vec3(.14,.19,.28), uNight);
    c = mix(r, waterTint, .34+.3*k);
    c -= vec3(.05,.035,.03)*smoothstep(.55,.9,b)*(.3+k)*(1.-uNight*.55);
    vec3 sheenCol = mix(vec3(.10,.10,.085), vec3(.18,.11,.05), uDusk);
    sheenCol = mix(sheenCol, vec3(.12,.14,.18), uNight);
    c += sheenCol * smoothstep(.62,.86,a*.6+f*.4)*(.25+k*.7);

    // Sun / Moon reflection path on water near x = 215
    float pathX = abs(p.x - 215. + d.x * 1.1);
    float shimmer = exp(-pathX * (0.016 - k * 0.008)) * smoothstep(.52,.85,a*.55+f*.45);
    c += mix(vec3(.14,.12,.06), vec3(.28,.16,.06), uDusk) * shimmer * (1.-uNight) * (.5 + .5*uDusk);
    c += vec3(.26,.28,.30) * shimmer * uNight * 1.1;

    vec4 o=vec4(0.);
    for(int i=0;i<5;i++){float j=float(i)-2.;o+=texture2D(rfl,suv+(d*vec2(.8,.75)+vec2(j*.6,j*2.2*(.4+k)))*sc/res);}
    o/=5.;
    o *= (.62 - .12*k);
    vec3 rflRgb = mix(o.rgb, o.rgb * vec3(1.06, .91, .80), uDusk);
    rflRgb = mix(rflRgb, o.rgb * vec3(.52, .56, .70) + o.rgb * smoothstep(.55, 1.0, max(o.r, o.g)) * vec3(.45, .28, .10), uNight);
    c = c*(1.-o.a) + rflRgb*mix(.94,.86,k);
    c = mix(c, hazeCol, .55*exp(-(p.y-${HOR}.)*.045));
  }
  if(p.y < 560.) c = mix(c, hazeCol, .55*exp((p.y-560.)*.045));

  // Layered silk valley mist sliding right to left
  float m=fbm(vec2(p.x*.0032+t*.030,p.y*.011+t*.006))*.75+fbm(vec2(p.x*.008+t*.055,p.y*.024))*.35;
  float band=exp(-pow((p.y-505.)/80.,2.))+.32*exp(-pow((p.y-330.)/90.,2.));
  c=mix(c,mistCol,clamp(smoothstep(.36,.82,m)*band*.95,0.,.86));

  vec4 s=texture2D(obj,suv);
  vec3 fgRgb = mix(s.rgb, s.rgb * vec3(1.04, .92, .82), uDusk);
  // Preserve warm glowing firelight (lanterns, sky lanterns, warm windows) brightly at night while tinting silk & ink cool moonlit indigo!
  float warmth = clamp((s.r - s.b) * 1.95, 0., 1.);
  float glowMask = smoothstep(.52, .94, s.r) * smoothstep(.26, .74, warmth);
  vec3 nightFg = mix(s.rgb * vec3(.44, .50, .66), s.rgb * vec3(1.22, 1.06, .84), glowMask);
  fgRgb = mix(fgRgb, nightFg, uNight);
  c = c*(1.-s.a) + fgRgb;

  float near=fbm(vec2(p.x*.0024+t*.045+9.,p.y*.008));
  c=mix(c,mistCol,smoothstep(.52,.85,near)*.28*exp(-pow((p.y-600.)/100.,2.)));

  // Fine Song-dynasty silk weave & mineral paper grain
  float weave=.5*sin(px.x*1.9)*sin(px.y*1.9)+(h1(floor(px))-.5);
  c*=1.+weave*.024;
  c*=1.-.042*(fbm(p*.02)-.5);
  vec2 v=suv-.5;
  c*=1.-dot(v,v)*(.28 + uNight*.14);
  gl_FragColor=vec4(c,1.);
}`
