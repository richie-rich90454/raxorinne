// Mesh data is interleaved: position, normal, base color, surface, UV.
const PLAIN = 0,
  ROAD = 1,
  PAINT = 2,
  GLASS = 3,
  METAL = 4,
  LIT = 5,
  WATER = 6,
  DECAL = 7,
  SHADOW = 8,
  RUBBER = 9,
  TRAIL = 10;
const basis = (p: Vec3 = zero, r: Vec3 = right, u: Vec3 = up, f: Vec3 = front): Float32Array =>
  new Float32Array([...r, 0, ...u, 0, ...f, 0, ...p, 1]);
const identity = basis();

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 nor;
layout(location=2) in vec3 col;
layout(location=3) in float kind;
layout(location=4) in vec2 tex;
uniform mat4 model;
uniform mat3 axes;
uniform vec3 eye;
uniform vec2 zoom;
uniform mat4 light;
out vec3 p,n,c;
out float k;
out vec2 uv;
out vec3 sp;
void main(){
 p=(model*vec4(pos,1.)).xyz;
 n=mat3(model)*nor;
 c=col;k=kind;uv=tex;
 vec3 a=(p-eye)*axes;
 gl_Position=vec4(a.xy*zoom,a.z*1.00012-.125,a.z);
 sp=(light*vec4(p,1.)).xyz*.5+.5;
}`;
const atmosphere = `
uniform vec3 sun,skyTop,skyEdge,haze,ambient,daylight;
uniform float time,rain,night;
uniform sampler2D grain;
float noise(vec2 p){return texture(grain,p*.00390625).r;}
float fb(vec2 p){return .43*noise(p)+.27*noise(p*2.31)+.19*noise(p*5.1)+.11*noise(p*12.);}
vec3 sky(vec3 r){
 float alt=max(0.,r.y);
 vec3 col=mix(skyEdge,skyTop,pow(smoothstep(-.075,.76,alt),.49));
 float h=max(0.,dot(sun,r));
 vec2 w=(r.xz/(.042+alt))*vec2(1.65,3.5)+vec2(time*.028,12.);
 float d=fb(w)+noise(w*18.)*.035;
 float cloud=smoothstep(.54,.66,d)*smoothstep(.012,.1,alt);
 col=mix(col,mix(skyEdge,vec3(1.07,.99,.94)*daylight,smoothstep(.48,.72,d)),cloud*.94);
 col+=vec3(1.,.87,.6)*(.23*pow(h,9.)+.47*pow(h,110.)+1.15*smoothstep(.9992,.9997,h))*(1.-rain*.8);
 if(night>.5)col+=smoothstep(.996,1.,noise(floor(r.xy*700.)+floor(r.z*510.)))*smoothstep(.06,.23,alt)*.93;
 return col;
}`;
const skyVS = `#version 300 es
precision highp float;
uniform mat3 axes;uniform vec2 zoom;
out vec3 ray;
void main(){vec2 a=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
 gl_Position=vec4(a,1.,1.);ray=axes*vec3(a/zoom,1.);}`;
const skyFS =
  `#version 300 es
precision highp float;
in vec3 ray;out vec4 color;
` +
  atmosphere +
  `
void main(){color=vec4(sky(normalize(ray)),1.);}`;
const frag =
  `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 p,n,c,sp;
in float k;
in vec2 uv;
uniform vec3 eye,carPos,head;
uniform float shadowScale,opacity;
uniform sampler2D atlas;
uniform sampler2DShadow shadows;
out vec4 outColor;
` +
  atmosphere +
  `
float shadow(float lam){
 if(shadowScale==0.||max(abs(sp.x-.5),abs(sp.y-.5))>.498||sp.z<0.||sp.z>1.)return 1.;
 vec3 q=sp-vec3(0.,0.,.00029+.00055*(1.-lam));
 vec2 h=vec2(shadowScale*.55,0.);
 float s=texture(shadows,q+h.xyy)+texture(shadows,q-h.xyy)+texture(shadows,q+h.yxy)+texture(shadows,q-h.yxy);
 return mix(s*.25,1.,smoothstep(.415,.498,max(abs(sp.x-.5),abs(sp.y-.5))));
}
vec3 environment(vec3 r){
 float h=r.y;
 float skyPct=smoothstep(-.1,.19,h);
 vec3 env=mix(vec3(.12,.14,.19)*ambient, mix(skyEdge,skyTop,sqrt(clamp(h,0.,1.))),skyPct);
 float ridge=.025+.08*noise(r.xz*11.+p.xz*.26)+.025*noise(r.xz*70.+p.xz*.6);
 env*=.42+.58*smoothstep(ridge-.018,ridge+.014,h);
 env+=daylight*(.13*smoothstep(.53,.66,fb(r.xz*4./(.22+abs(h))+p.xz*.05))+.31*pow(max(dot(r,sun),0.),26.));
 return env;
}
void main(){
 vec3 v=eye-p;float dist=length(v);v/=dist;
 vec3 N=normalize(n);if(dot(N,v)<0.)N=-N;
 vec3 R=reflect(-v,N);
 float facing=clamp(dot(v,N),0.,1.);
 float fres=pow(1.-facing,3.);
 float lam=max(0.,dot(N,sun));
 float shade=shadow(lam);
 float gloss=max(0.,dot(R,sun));
 vec3 light=ambient*(.87+.21*N.y)+daylight*(.53*lam*shade);
 vec3 a=c;
 float alpha=opacity;
 int id=int(k+.5);
 if(id==1){
  float g=noise(uv*vec2(55.,41.))*.5+noise(uv*vec2(12.,11.))*.5;
  float streak=noise(uv*vec2(22.,.7))-.5;
  float mark=sin(uv.x*1.43);
  a*=(.81+.33*g+.12*streak+.14*noise(uv*1.1))*(.89+.11*mark*mark);
  a*=.8+.2*smoothstep(0.,1.1,8.75-abs(uv.x));
  a*=light;
  float wet=rain*smoothstep(.25,.69,noise(uv*vec2(.75,.29))+.19*streak);
  a=mix(a,environment(R)*.71,wet*(.21+.6*fres));
  a+=daylight*pow(gloss,32.)*(.06+.48*wet)*shade;
 }else if(id==2){
  float shine=(.077+.65*fres);
  a*=light*(1.13+.11*N.y+.19*shade)+vec3(.28,.17,.012)*(1.-max(N.y,0.))*(1.-night);
  a=mix(a,environment(R)*1.13,shine);
  a+=daylight*shade*(.54*pow(gloss,36.)+1.6*pow(gloss,430.));
  a+=vec3(.14,.14,.13)*pow(1.-facing,6.);
 }else if(id==3){
  a=a*light*.7+environment(R)*(.39+fres*.56)+daylight*.77*pow(gloss,145.);
 }else if(id==4){
  a*=light*.56+environment(R)*.69+daylight*pow(gloss,75.)*.8;
 }else if(id==5){
  a*=1.13;
 }else if(id==6){
  vec2 q=p.xz+time*.65;
  float ripple=noise(q*vec2(.7,4.3))*.6+noise(q*vec2(.35,1.1))*.4;
  float waves=noise(q*.026);
  a=mix(a,skyEdge,.045+fres*.4+.25*waves);
  a+=daylight*(.21*(ripple-.5)+.97*smoothstep(.83,.96,ripple)+pow(gloss,24.)*(.3+pow(ripple,4.)*2.8));
 }else if(id==7){
  vec4 t=texture(atlas,uv);
  if(t.a<.48)discard;
  a=t.rgb*c*mix(light,vec3(1.),.66);
 }else if(id==8){
  float e=length(max(abs(uv*2.-1.)-vec2(.47,.57),0.)*vec2(1.45,1.76));
  alpha*=1.-smoothstep(.08,.75,e);
 }else if(id==9){
  a*=light*(.9+.11*noise(uv*147.))+.12*fres;
 }else if(id==10){
  float e=length(uv*2.-1.);
  alpha*=max(0.,1.-e*e);a*=1.27;
 }else{
  a*=light;
 }
 if(id<5||id==9){
  vec3 t=p-carPos;
  float ahead=dot(t,head);
  float across=length(t-head*ahead);
  float beam=smoothstep(1.,3.,ahead)*(1.-smoothstep(4.,42.,ahead))*(1.-smoothstep(.3,1.,across/(1.9+ahead*.31)));
  a+=vec3(.85,.91,.97)*beam*(night+.33*rain)*.52;
 }
 float fog=1.-exp(-dist*(.0019+rain*.0021+night*.00065));
 fog*=smoothstep(4.,40.,dist);
 a=mix(a,haze,clamp(fog+smoothstep(420.,850.,dist)*.47,0.,1.));
 outColor=vec4(a,alpha);
}`;
const depthVS = `#version 300 es
layout(location=0) in vec3 pos;
uniform mat4 model,light;
void main(){gl_Position=light*model*vec4(pos,1.);}`;
const depthFS = `#version 300 es
precision highp float;void main(){}`;
type Vec2 = [number, number];
interface RendererCamera {
  eye: Vec3;
  target: Vec3;
  fov: number;
  roll?: number;
  show: boolean;
}
interface CameraProjection extends RendererCamera {
  f: Vec3;
  r: Vec3;
  u: Vec3;
  zoom: number;
  aspect: number;
}
interface RenderItem {
  m: Mesh;
  model: Float32Array;
  cast: boolean;
  opacity: number;
}
interface RendererProgram {
  p: WebGLProgram;
  [name: string]: unknown;
}
let gl: WebGL2RenderingContext;
let canvas: HTMLCanvasElement;
let render: Engine;
function uniform(program: RendererProgram, name: string): WebGLUniformLocation | null {
  return program[name] as WebGLUniformLocation | null;
}
function rendererAt<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError('Renderer data index out of range.');
  return item;
}
class Mesh {
  a: number[] = [];
  len = 0;
  vao: WebGLVertexArrayObject | null = null;
  buf: WebGLBuffer | null = null;
  vert(v: Vec3, n: Vec3, c: Vec3, k: number, uv: Vec2): void {
    this.a.push(...v, ...n, ...c, k, ...uv);
  }
  tri(a: Vec3, b: Vec3, c: Vec3, color: ColorValue, k = 0, n: Vec3 | null = null): void {
    const N = n || norm(cross(sub(b, a), sub(c, a))),
      C = rgb(color);
    this.vert(a, N, C, k, [0, 0]);
    this.vert(b, N, C, k, [1, 0]);
    this.vert(c, N, C, k, [1, 1]);
  }
  quad(
    a: Vec3,
    b: Vec3,
    c: Vec3,
    d: Vec3,
    color: ColorValue,
    k = 0,
    uv: [Vec2, Vec2, Vec2, Vec2] | null = null,
    ns: [Vec3, Vec3, Vec3, Vec3] | null = null,
  ): void {
    const N = ns ? null : norm(cross(sub(b, a), sub(d, a))),
      C = rgb(color);
    const p: [Vec3, Vec3, Vec3, Vec3] = [a, b, c, d];
    const t: [Vec2, Vec2, Vec2, Vec2] = uv || [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    for (const i of [0, 1, 2, 0, 2, 3] as const) {
      const normal = ns ? ns[i] : N;
      if (!normal) throw new Error('Mesh quad requires vertex normals.');
      this.vert(p[i], normal, C, k, t[i]);
    }
  }
  box(
    p: Vec3,
    w: number,
    h: number,
    l: number,
    c: ColorValue,
    k = 0,
    r: Vec3 = right,
    u: Vec3 = up,
    f: Vec3 = front,
  ): void {
    const X = mul(r, w * 0.5),
      Y = mul(u, h * 0.5),
      Z = mul(f, l * 0.5);
    const A = sub(sub(sub(p, X), Y), Z),
      B = add(A, mul(X, 2)),
      C = add(B, mul(Y, 2)),
      D = add(A, mul(Y, 2));
    const E = add(A, mul(Z, 2)),
      F = add(B, mul(Z, 2)),
      G = add(C, mul(Z, 2)),
      H = add(D, mul(Z, 2));
    this.quad(A, B, C, D, c, k);
    this.quad(E, F, G, H, c, k);
    this.quad(A, D, H, E, c, k);
    this.quad(B, C, G, F, c, k);
    this.quad(A, B, F, E, c, k);
    this.quad(D, C, G, H, c, k);
  }
  beam(a: Vec3, b: Vec3, w: number, c: ColorValue, k = 0, h = w): void {
    const f = norm(sub(b, a)),
      r = norm(cross(abs(f[1]) > 0.96 ? front : up, f)),
      u = cross(f, r);
    this.box(blend(a, b, 0.5), w, h, hypot(...sub(b, a)), c, k, r, u, f);
  }
  tube(
    a: Vec3,
    b: Vec3,
    ra: number,
    rb: number,
    c: ColorValue,
    k = 0,
    count = 8,
    caps = true,
  ): void {
    const f = norm(sub(b, a)),
      r = norm(cross(abs(f[1]) > 0.94 ? front : up, f)),
      u = cross(f, r);
    const V = (i: number): Vec3 =>
      add(mul(r, cos((i * TAU) / count)), mul(u, sin((i * TAU) / count)));
    for (let i = 0; i < count; i++) {
      const t = V(i),
        s = V(i + 1),
        p = add(a, mul(t, ra)),
        q = add(a, mul(s, ra)),
        x = add(b, mul(s, rb)),
        y = add(b, mul(t, rb));
      this.quad(p, q, x, y, c, k);
      if (caps) {
        if (ra) this.tri(a, p, q, c, k);
        if (rb) this.tri(b, x, y, c, k);
      }
    }
  }
  sign(a: Vec3, b: Vec3, c: Vec3, d: Vec3, tile: number, col: ColorValue = 0xffffff): void {
    const u = (tile % 4) * 0.25,
      v = floor(tile / 4) * 0.125,
      x = 0.0006;
    this.quad(a, b, c, d, col, DECAL, [
      [u + x, v + 0.125 - x],
      [u + 0.25 - x, v + 0.125 - x],
      [u + 0.25 - x, v + x],
      [u + x, v + x],
    ]);
  }
  upload(stream = false): this {
    const g = gl;
    if (!this.vao) {
      this.vao = g.createVertexArray();
      this.buf = g.createBuffer();
    }
    g.bindVertexArray(this.vao);
    g.bindBuffer(g.ARRAY_BUFFER, this.buf);
    const data = new Float32Array(this.a);
    this.len = data.length / 12;
    g.bufferData(g.ARRAY_BUFFER, data, stream ? g.DYNAMIC_DRAW : g.STATIC_DRAW);
    let off = 0;
    [3, 3, 3, 1, 2].forEach((size, i) => {
      g.enableVertexAttribArray(i);
      g.vertexAttribPointer(i, size, g.FLOAT, false, 48, off);
      off += size * 4;
    });
    this.a = [];
    return this;
  }
  dispose(): void {
    if (this.buf) {
      gl.deleteBuffer(this.buf);
      gl.deleteVertexArray(this.vao);
      this.vao = this.buf = null;
    }
  }
}
function makeAtlas() {
  const el = document.createElement('canvas');
  el.width = 2048;
  el.height = 1536;
  const context = el.getContext('2d');
  if (!context) throw new Error('Could not create the texture canvas.');
  const g: CanvasRenderingContext2D = context;
  const lemon = '#e0ff31',
    navy = '#121925';
  function text(t: string, x: number, y: number, sz: number, color: string, w = 480): void {
    g.fillStyle = color;
    g.font = 'italic 1000 ' + sz + 'px Arial Black, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t, x, y, w);
  }
  function field(c: string): void {
    g.fillStyle = c;
    g.fillRect(0, 0, 512, 192);
  }
  for (let i = 0; i < 32; i++) {
    g.save();
    g.translate((i % 4) * 512, floor(i / 4) * 192);
    if (i === 0) {
      field(navy);
      text('RAXORINNE', 256, 102, 83, 'white');
    }
    if (i === 1 || i === 2) {
      field(navy);
      g.fillStyle = lemon;
      g.save();
      if (i === 2) {
        g.translate(512, 0);
        g.scale(-1, 1);
      }
      for (let x = 0; x < 512; x += 170) {
        g.beginPath();
        g.moveTo(x + 8, 10);
        g.lineTo(x + 83, 10);
        g.lineTo(x + 165, 96);
        g.lineTo(x + 83, 182);
        g.lineTo(x + 8, 182);
        g.lineTo(x + 90, 96);
        g.fill();
      }
      g.restore();
    }
    if (i === 3) {
      field('#f2f4ea');
      g.fillStyle = '#1550ae';
      g.fillRect(0, 0, 41, 192);
      g.fillRect(471, 0, 41, 192);
      text('ST • 27', 256, 104, 108, navy, 394);
    }
    if (i === 4) {
      field('#182032');
      text('VELOCE', 256, 102, 91, '#fff');
    }
    if (i === 5) {
      field('#112233');
      text('90  RS', 256, 102, 104, '#fff');
    }
    if (i === 6) {
      field('#111626');
      text('ARDEN', 256, 102, 96, 'white');
    }
    if (i === 7) {
      text('27', 256, 104, 198, '#10151c');
    }
    if (i === 8 || i === 9) {
      field(i === 8 ? '#01cbea' : lemon);
      text(i === 8 ? 'SURGE' : 'CHARGE', 256, 104, 103, navy);
    }
    if (i === 10) {
      field(navy);
      text('FINISH', 256, 106, 126, '#fff');
    }
    if (i === 11) {
      field(lemon);
      text('RAXORINNE', 256, 102, 94, navy);
    }
    if (i === 12) {
      field(navy);
      for (let y = 0; y < 3; y++)
        for (let x = 0; x < 8; x++)
          if ((x + y) % 2) {
            g.fillStyle = 'white';
            g.fillRect(x * 64, y * 64, 64, 64);
          }
    }
    if (i === 13) {
      field('#ef4233');
      text('MOTORS', 256, 102, 108, 'white');
    }
    if (i === 14) {
      field('#fcfbf1');
      text('APEX', 256, 102, 154, '#e83334');
    }
    if (i === 15) {
      field('#112432');
      text('SPORT', 256, 102, 127, lemon);
    }
    g.restore();
  }
  return el;
}
class Engine {
  queue: RenderItem[] = [];
  over: RenderItem[] = [];
  scale = 1;
  size = 1536;
  fb: WebGLFramebuffer | null = null;
  main: RendererProgram;
  sky: RendererProgram;
  depth: RendererProgram;
  cam!: CameraProjection;

  constructor(el: HTMLCanvasElement) {
    canvas = el;
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!context) throw Error('Enable hardware acceleration and WebGL 2 in your browser to drive.');
    const g = (gl = context);
    function program(v: string, f: string): RendererProgram {
      const p = g.createProgram();
      if (!p) throw new Error('Could not create a WebGL program.');
      for (const [src, type] of [
        [v, g.VERTEX_SHADER],
        [f, g.FRAGMENT_SHADER],
      ] as const) {
        const sh = g.createShader(type);
        if (!sh) throw new Error('Could not create a WebGL shader.');
        g.shaderSource(sh, src);
        g.compileShader(sh);
        if (!g.getShaderParameter(sh, g.COMPILE_STATUS))
          throw Error(g.getShaderInfoLog(sh) || 'Shader compilation failed.');
        g.attachShader(p, sh);
      }
      g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS))
        throw Error(g.getProgramInfoLog(p) || 'WebGL program linking failed.');
      const o: RendererProgram = { p };
      for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) {
        const active = g.getActiveUniform(p, i);
        if (!active) continue;
        o[active.name] = g.getUniformLocation(p, active.name);
      }
      g.useProgram(p);
      for (const [u, i] of [
        ['grain', 0],
        ['atlas', 1],
        ['shadows', 2],
      ] as const) {
        const loc = uniform(o, u);
        if (loc) g.uniform1i(loc, i);
      }
      return o;
    }
    this.main = program(vertex, frag);
    this.sky = program(skyVS, skyFS);
    this.depth = program(depthVS, depthFS);
    const tex = (i: number): WebGLTexture | null => {
      g.activeTexture(g.TEXTURE0 + i);
      const t = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, t);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      g.texParameteri(
        g.TEXTURE_2D,
        g.TEXTURE_MIN_FILTER,
        i === 2 ? g.LINEAR : g.LINEAR_MIPMAP_LINEAR,
      );
      return t;
    };
    tex(0);
    const table = Uint8Array.from({ length: 65536 }, (_, i) => hash(i + 77) * 255);
    g.texImage2D(g.TEXTURE_2D, 0, g.R8, 256, 256, 0, g.RED, g.UNSIGNED_BYTE, table);
    g.generateMipmap(g.TEXTURE_2D);
    tex(1);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, makeAtlas());
    g.generateMipmap(g.TEXTURE_2D);
    const depth = tex(2);
    g.texImage2D(
      g.TEXTURE_2D,
      0,
      g.DEPTH_COMPONENT24,
      this.size,
      this.size,
      0,
      g.DEPTH_COMPONENT,
      g.UNSIGNED_INT,
      null,
    );
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_FUNC, g.LEQUAL);
    this.fb = g.createFramebuffer();
    g.bindFramebuffer(g.FRAMEBUFFER, this.fb);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, depth, 0);
    g.drawBuffers([g.NONE]);
    g.readBuffer(g.NONE);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LEQUAL);
    g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA);
  }
  resize(): void {
    const px = min(devicePixelRatio || 1, rendererAt([0.8, 1.35, 2], cfg.quality)) * this.scale;
    const w = round(innerWidth * px),
      h = round(innerHeight * px);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }
  draw(m: Mesh | null | undefined, model: Float32Array = identity, cast = true, opacity = 1): void {
    if (m && m.len) (opacity < 1 ? this.over : this.queue).push({ m, model, cast, opacity });
  }
  paint(cam: RendererCamera, time: number, cp: Vec3, dir: Vec3): void {
    this.resize();
    const g = gl,
      aspect = canvas.width / canvas.height,
      zoom = 1 / tan((cam.fov * PI) / 360);
    const f = norm(sub(cam.target, cam.eye));
    let r = norm(cross(up, f)),
      u = cross(f, r);
    r = norm(add(r, mul(u, cam.roll || 0)));
    u = cross(f, r);
    this.cam = { ...cam, f, r, u, zoom, aspect };
    const themes: [number, number, number, number, number, Vec3][] = [
      [0x0863c7, 0xb2ebfa, 0xa8d8ee, 0xabb4c9, 0xfff0d5, [-0.54, 0.8, 0.36]],
      [0x504f9f, 0xffb481, 0xf19a83, 0x9e859e, 0xffb467, [0.45, 0.22, 0.85]],
      [0x020a21, 0x524c81, 0x3b4266, 0x4a537e, 0x98b9ff, [-0.42, 0.52, 0.8]],
    ];
    const data = rendererAt(themes, cfg.time);
    const sun = norm(data[5]),
      gray = cfg.rain ? 0.63 : 0;
    const neutral: [number, number, number, number, number] = [
      0x59677a, 0xd8deeb, 0xadbac8, 0xadb4ca, 0x999eab,
    ];
    const base: [number, number, number, number, number] = [
      data[0],
      data[1],
      data[2],
      data[3],
      data[4],
    ];
    const palette: Vec3[] = base.map((c, i) =>
      blend(rgb(c), rgb(rendererAt(neutral, i)), gray * (cfg.time === 2 ? 0.32 : 1)),
    );
    const z = mul(sun, -1),
      x = norm(cross(up, z)),
      y = cross(z, x);
    const center = add(cp, mul(dir, cam.show ? 4 : 19)),
      range = cam.show ? 21 : 48,
      step = (2 * range) / this.size;
    const rows: [number, number, number, number][] = [x, y, z].map(
      (v, i): [number, number, number, number] => [
        ...mul(v, 1 / (i === 2 ? 152 : range)),
        (-round(dot(v, center) / step) * step) / (i === 2 ? 152 : range),
      ],
    );
    const columns = [0, 1, 2, 3] as const;
    const mat = new Float32Array(
      columns.flatMap((i) => [
        rendererAt(rows, 0)[i],
        rendererAt(rows, 1)[i],
        rendererAt(rows, 2)[i],
        i === 3 ? 1 : 0,
      ]),
    );
    const batch = (prog: RendererProgram, q: RenderItem[], shadow = false): void => {
      for (const obj of q) {
        if (shadow && !obj.cast) continue;
        g.uniformMatrix4fv(uniform(prog, 'model'), false, obj.model);
        if (!shadow) g.uniform1f(uniform(prog, 'opacity'), obj.opacity);
        g.bindVertexArray(obj.m.vao);
        g.drawArrays(g.TRIANGLES, 0, obj.m.len);
      }
    };
    if (cfg.quality !== 0) {
      g.bindFramebuffer(g.FRAMEBUFFER, this.fb);
      g.viewport(0, 0, this.size, this.size);
      g.clear(g.DEPTH_BUFFER_BIT);
      g.useProgram(this.depth.p);
      g.uniformMatrix4fv(uniform(this.depth, 'light'), false, mat);
      batch(this.depth, this.queue, true);
    }
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.viewport(0, 0, canvas.width, canvas.height);
    g.clear(g.DEPTH_BUFFER_BIT);
    for (const m of [this.sky, this.main]) {
      g.useProgram(m.p);
      g.uniformMatrix3fv(uniform(m, 'axes'), false, [...r, ...u, ...f]);
      g.uniform2f(uniform(m, 'zoom'), zoom / aspect, zoom);
      g.uniform3fv(uniform(m, 'sun'), sun);
      g.uniform1f(uniform(m, 'time'), time);
      g.uniform1f(uniform(m, 'rain'), +cfg.rain);
      g.uniform1f(uniform(m, 'night'), +(cfg.time === 2));
      ['skyTop', 'skyEdge', 'haze', 'ambient', 'daylight'].forEach((k, i) => {
        const loc = uniform(m, k),
          color = palette[i];
        if (loc && color) g.uniform3fv(loc, color);
      });
      if (m === this.sky) {
        g.bindVertexArray(null);
        g.drawArrays(g.TRIANGLES, 0, 3);
      } else {
        g.uniform3fv(uniform(m, 'eye'), cam.eye);
        g.uniform3fv(uniform(m, 'carPos'), cp);
        g.uniform3fv(uniform(m, 'head'), dir);
        g.uniformMatrix4fv(uniform(m, 'light'), false, mat);
        g.uniform1f(uniform(m, 'shadowScale'), cfg.quality ? 1 / this.size : 0);
        batch(m, this.queue);
        g.enable(g.BLEND);
        g.depthMask(false);
        batch(m, this.over);
        g.depthMask(true);
        g.disable(g.BLEND);
      }
    }
    this.over.length = this.queue.length = 0;
  }
  project(p: Vec3): [number, number, number] | null {
    const a = this.cam,
      b = sub(p, a.eye),
      z = dot(a.f, b);
    if (z < 0.12) return null;
    return [
      innerWidth * 0.5 + (innerHeight * 0.5 * dot(b, a.r) * a.zoom) / z,
      innerHeight * 0.5 - (innerHeight * 0.5 * dot(b, a.u) * a.zoom) / z,
      z,
    ];
  }
}
