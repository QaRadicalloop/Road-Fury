import * as T from "three";
import { windows } from "./city";
import { clamp } from "./config";
import { hash, inTunnel } from "./route";

export const weatherNames = ["Dynamic", "Sunset", "Clear", "Rain"];
function smooth(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}
export function forecast(mode: number, s: number, t: number) {
  const automatic = mode === 0;
  const wave = automatic
    ? smooth((s - 1840) / 850) * (1 - smooth((s - 3890) / 1150))
    : 0;
  const storm = mode === 3 ? 1 : wave;
  const day = mode === 2 ? 1 : 0;
  const wet =
    mode === 2
      ? 0
      : mode === 3
        ? 1
        : automatic
          ? 0.42 +
            0.58 * smooth((s - 1780) / 1060) * (1 - smooth((s - 4050) / 1800))
          : 0.5;
  const tunnel = inTunnel(s);
  return {
    storm,
    day,
    wet: tunnel ? 0 : wet,
    rain: tunnel ? 0 : storm * (0.88 + 0.12 * Math.sin(t * 0.53)),
    tunnel,
  };
}
const skyUniforms = {
  sunset: { value: null as T.Texture | null },
  daylight: { value: null as T.Texture | null },
  uDay: { value: 0 },
  uStorm: { value: 0 },
  uCity: { value: 0 },
  uWindows: { value: null as T.Texture | null },
  uTime: { value: 0 },
  uWet: { value: 0 },
};
const atmosphere = `
 uniform sampler2D sunset,daylight,uWindows;
 uniform float uDay,uStorm,uTime,uWet,uCity;
 vec3 skyColor(vec3 d){
  float az=d.x*inversesqrt(max(dot(d.xz,d.xz),1.e-9))*.34;
  vec2 st=vec2(.5+az*.87,.393+d.y*1.27);
  // Mirrored lateral extension keeps the mountain seam behind the camera.
  st.x=clamp(st.x,.01,.99);
  float drift=smoothstep(.46,.71,st.y);
  st.x+=drift*(sin(uTime*.019)*.029+.003*sin(st.y*27.+uTime*.036));
  st.y+=drift*.003*sin(18.*st.x+uTime*.059);
  if(uDay==1.)return mix(texture2D(daylight,st+vec2(0.,-.061)).rgb,vec3(.15,.162,.193),smoothstep(.95,1.39,st.y));
  vec3 evening=texture2D(sunset,st).rgb;
  vec3 noon=vec3(0.);
  if(uStorm>0.)noon=texture2D(daylight,st+vec2(0.,-.061)).rgb;
  vec3 dusk=mix(vec3(1.,.45,.247),vec3(.125,.085,.24),smoothstep(-.04,.43,d.y));
  evening=mix(evening,dusk+evening*.19,uCity*.87);
  vec3 clear=mix(evening,noon,uDay);
  float overcast=dot(noon,vec3(.23,.67,.1))*.47+dot(evening,vec3(.16,.31,.07))*.21;
  vec3 cloud=mix(vec3(.027,.05,.083),vec3(.58,.69,.79),overcast);
  vec3 air=mix(clear,cloud,uStorm);
  return mix(air,vec3(.15,.162,.193),smoothstep(.95,1.39,st.y));
 }
`;
export function roadFinish(m: T.MeshStandardMaterial) {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, skyUniforms);
    shader.vertexShader =
      "varying vec3 tarmac;\n" +
      shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\ntarmac = (modelMatrix*vec4(transformed,1.)).xyz;",
      );
    shader.fragmentShader =
      atmosphere +
      "varying vec3 tarmac;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
   vec3 incident=normalize(tarmac-cameraPosition);
   vec3 wn=inverseTransformDirection(normal,viewMatrix);
   vec3 reflected=reflect(incident,normalize(mix(vec3(0.,1.,0.),wn,.24)));
   vec2 t=vMapUv*6.;
   float track=abs(fract(t.x/3.5+.5+.009*sin(t.y*.14))-.5);
   float rubber=1.-smoothstep(.025,.13,abs(track-.245));
   if(uWet>0.){
   float grit=texture2D(roughnessMap,vMapUv*.39).g;
   float puddle=smoothstep(.29,.68,grit*.64+.33*sin(t.x*1.91+sin(t.y*.57))+.13*sin(t.y*1.7));
   float fresnel=pow(1.-clamp(dot(-incident,wn),0.,1.),3.);
   float sheen=clamp(uWet*(.14+puddle*.58+fresnel*.73),0.,.8);
   vec3 bounce=skyColor(reflected);
   float sunTrail=pow(max(0.,dot(reflected,normalize(vec3(.41,.178,-1.)))),190.);
   vec3 gleam=vec3(1.,.43,.095)*sunTrail*(1.-uStorm)*(1.-uDay)*1.45;
   outgoingLight=outgoingLight*(1.-.095*rubber)*(1.-uWet*.36)+sheen*(bounce*.43+gleam)*(.44+grit);
   // Wet pavement samples the tower atlas along the reflected ray.
   // Work in road coordinates to keep the lights stable through bends.
   if(uCity>.01 && uWet>.01){
     float sideRay=abs(reflected.x);
     float rayDist=(32.-t.x*sign(reflected.x))/max(.01,sideRay);
     float along=(t.y-reflected.z*rayDist)/29.;
     float top=20.+36.*fract(sin(floor(along)*91.32)*223.62);
     float floorY=reflected.y*rayDist/top;
     float mirror=uCity*uWet*(.18+.64*puddle)*(1.-smoothstep(.72,1.,floorY))*smoothstep(.035,.16,sideRay);
     vec3 facade=texture2D(uWindows,vec2(fract(along),clamp(floorY,.01,.99))).rgb;
     outgoingLight=mix(outgoingLight,facade*.69+vec3(.028,.035,.065),clamp(mirror,0.,.75));
     float railDist=(8.-t.x*sign(reflected.x))/max(.02,sideRay);
     float rail=1.-smoothstep(.03,.21,abs(reflected.y*railDist-.64));
     float led=smoothstep(.17,.31,fract((t.y-reflected.z*railDist)/6.));
     outgoingLight+=vec3(.03,.39,.54)*rail*led*sheen*uCity;
   }
   }else outgoingLight*=1.-.095*rubber;
   #include <opaque_fragment>`,
      );
  };
  return m;
}

const blueSky = new T.Color(0xb7d7ef),
  rainSky = new T.Color(0x8292a4),
  dayFill = new T.Color(0xe8f6ff),
  daySun = new T.Color(0xfff5dc),
  rainSun = new T.Color(0xd0d9ff);
export class Weather {
  private scratch = new T.Vector3();
  private rainSeeds: Float64Array;
  sky: T.Mesh<T.SphereGeometry, T.ShaderMaterial>;
  drops: T.LineSegments<T.BufferGeometry, T.LineBasicMaterial>;
  fill = new T.HemisphereLight();
  spray: T.Points<T.BufferGeometry, T.PointsMaterial>;
  rearGlow = new T.Mesh(
    new T.PlaneGeometry(1, 2.7),
    new T.MeshBasicMaterial({
      color: 0xff1606,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  fog = new T.FogExp2(0xdfb597, 0.0048);
  constructor(
    public group: T.Group,
    evening: T.Texture,
    daytime: T.Texture,
    mist: T.Texture,
    quality: number,
  ) {
    skyUniforms.uWindows.value = windows();
    skyUniforms.sunset.value = evening;
    skyUniforms.daylight.value = daytime;
    this.sky = new T.Mesh(
      new T.SphereGeometry(540, 48, 24),
      new T.ShaderMaterial({
        depthWrite: false,
        side: T.BackSide,
        uniforms: skyUniforms,
        vertexShader: `varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
        fragmentShader:
          atmosphere +
          `varying vec3 ray;
   void main(){
    gl_FragColor=vec4(skyColor(normalize(ray)),1.);
    #include <colorspace_fragment>
   }`,
      }),
    );
    // Draw the panorama only into pixels that are still uncovered.
    this.sky.renderOrder = 100;
    this.drops = new T.LineSegments(
      new T.BufferGeometry(),
      new T.LineBasicMaterial({
        color: 0xc4e0fe,
        transparent: true,
        depthWrite: false,
      }),
    );
    // Random offsets are constant for the lifetime of each streak.
    this.rainSeeds = new Float64Array((700 + quality * 440) * 3);
    for (let i = 0, k = 0; i < this.rainSeeds.length; i += 3, k += 2) {
      this.rainSeeds[i] = hash(k) * 26;
      this.rainSeeds[i + 1] = hash(k + 41) * 11;
      this.rainSeeds[i + 2] = hash(k + 29) * 26;
    }
    this.drops.geometry.setAttribute(
      "position",
      new T.BufferAttribute(
        new Float32Array((700 + quality * 440) * 6),
        3,
      ).setUsage(T.DynamicDrawUsage),
    );
    this.spray = new T.Points(
      new T.BufferGeometry(),
      new T.PointsMaterial({
        map: mist,
        size: 0.47,
        color: 0xd7edff,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.spray.geometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(120 * 3), 3).setUsage(
        T.DynamicDrawUsage,
      ),
    );
    this.drops.frustumCulled = this.spray.frustumCulled = false;
    this.rearGlow.material.map = mist;
    this.rearGlow.rotation.x = -Math.PI / 2;
    group.add(this.fill, this.sky, this.spray, this.drops);
  }
  frame(
    c: T.PerspectiveCamera,
    scene: T.Scene,
    sun: T.DirectionalLight,
    mode: number,
    s: number,
    t: number,
    v: number,
    bikes: T.Object3D[],
    brake: number,
  ) {
    const { rain, wet, storm, day, tunnel } = forecast(mode, s, t);
    this.sky.position.copy(c.position);
    scene.fog = this.fog;
    this.fog.color.set(0xcf9875).lerp(blueSky, day).lerp(rainSky, storm);
    this.fog.density = 0.00475 + storm * 0.009;
    skyUniforms.uCity.value = 1 - smooth((s - 1540) / 470);
    skyUniforms.uTime.value = t;
    skyUniforms.uWet.value = wet * (1 + skyUniforms.uCity.value * 0.52);
    skyUniforms.uDay.value = day;
    skyUniforms.uStorm.value = storm;
    this.fill.color.set(0xd7ddff).lerp(dayFill, day);
    this.fill.groundColor.set(0x594640);
    this.fill.intensity = tunnel ? 0.16 : 0.63 + day * 0.24 + storm * 0.58;
    sun.color.set(0xffb86a).lerp(daySun, day).lerp(rainSun, storm);
    sun.position
      .copy(sun.target.position)
      .add(this.scratch.set(17 - 37 * day, 19 + 18 * day, -39));
    sun.intensity = tunnel ? 0.12 : (3.52 + day * 0.32) * (1 - 0.91 * storm);
    scene.environmentIntensity = tunnel
      ? 0.32
      : 0.74 + day * 0.28 - storm * 0.14;
    this.drops.visible = rain > 0.01;
    if (this.drops.visible) {
      const a = this.drops.geometry.getAttribute(
        "position",
      ) as T.BufferAttribute;
      this.drops.position.copy(c.position);
      this.drops.material.opacity = 0.31 * rain;
      for (let k = 0, i = 0; k < a.count; k += 2, i += 3) {
        const x = ((this.rainSeeds[i] + t * 1.24) % 26) - 13,
          y = (this.rainSeeds[i + 1] + t * 14) % 11,
          z = ((this.rainSeeds[i + 2] + s) % 26) - 13;
        a.setXYZ(k, x, 8 - y, z);
        a.setXYZ(k + 1, x + 0.02, 7.74 - y, z + 0.009 * v);
      }
      a.needsUpdate = true;
    }
    this.spray.visible = wet > 0.65 && v > 3;
    if (this.spray.visible) {
      const a = this.spray.geometry.getAttribute(
        "position",
      ) as T.BufferAttribute;
      let n = 0;
      for (const obj of bikes) {
        if (!obj.visible || obj.position.distanceTo(c.position) > 36) continue;
        for (let j = 0; j < (obj === bikes[0] ? 20 : 10) && n < a.count; j++) {
          const u = (hash(n + 41) + t * 1.8) % 1;
          const p = this.scratch
            .set(
              -0.93 - u * 1.56,
              0.08 + u * hash(n + 3) * 0.72,
              (hash(n + 5) - 0.5) * u * 1.5,
            )
            .applyQuaternion(obj.quaternion)
            .add(obj.position);
          a.setXYZ(n++, p.x, p.y, p.z);
        }
      }
      this.spray.geometry.setDrawRange(0, n);
      a.needsUpdate = true;
      this.spray.material.opacity = clamp((wet - 0.65) * 0.44) * clamp(v / 20);
    }
    if (!this.rearGlow.parent) bikes[0].add(this.rearGlow);
    this.rearGlow.position.set(-1.64, 0.014, 0);
    this.rearGlow.rotation.z = Math.PI / 2;
    this.rearGlow.material.opacity = wet * (0.24 + 0.48 * brake);
  }
  dispose() {
    for (const o of [this.sky, this.drops, this.spray, this.rearGlow]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}
