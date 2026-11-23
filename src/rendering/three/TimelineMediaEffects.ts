import {
  FramebufferTexture,
  GLSL3,
  NearestFilter,
  NoBlending,
  NoColorSpace,
  UnsignedByteType,
  Vector2,
  Vector4,
  type Mesh,
  type RawShaderMaterial,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { VegaMediaGrade, VegaMediaMask, VegaStageMediaClip } from "@haneoka/vega-protocol";
import { AdvColorGradingLut } from "../post/AdvColorGradingLut";
import { createDefaultAdvUrpVolumeState } from "../post/AdvVolumeStack";
import type { AdvRenderFullscreen } from "../post/AdvUrpBloom";

const decimal = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const v2 = (x: number, y: number) => `vec2(${decimal(x)},${decimal(y)})`;
const rgb = (hex: string) =>
  `vec3(${[1, 3, 5].map((i) => decimal(parseInt(hex.slice(i, i + 2), 16) / 255)).join(",")})`;
function vertices(mask: VegaMediaMask): readonly (readonly number[])[] {
  if (mask.shape === "polygon") return mask.points!.map(([x, y]) => [x * 2, y * 2]);
  if (mask.shape === "triangle")
    return [
      [0, -1],
      [1, 1],
      [-1, 1],
    ];
  if (mask.shape === "star")
    return Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI) / 5 - Math.PI / 2,
        r = i % 2 ? 0.42 : 1;
      return [r * Math.cos(a), r * Math.sin(a)];
    });
  if (mask.shape === "heart") {
    const r = Math.sqrt(1 / 8),
      maxX = 0.25 + r,
      maxY = 0.75 + r;
    const right = Array.from({ length: 25 }, (_, i) => {
      const a = Math.PI * (0.75 - i / 24);
      return [(0.25 + r * Math.cos(a)) / maxX, 1 - (2 * (0.75 + r * Math.sin(a))) / maxY];
    });
    return [
      ...right,
      [0, 1],
      ...right
        .slice()
        .reverse()
        .map(([x, y]) => [-x!, y!]),
    ];
  }
  return [];
}
function maskShader(mask: VegaMediaMask) {
  let shape: string;
  switch (mask.shape) {
    case "rectangle":
      shape =
        "float radius=uMaskShape.z*min(b.x,b.y);vec2 edge=abs(p)-b+radius;d=length(max(edge,0.0))+min(max(edge.x,edge.y),0.0)-radius;";
      break;
    case "ellipse":
      shape = `vec2 a=max(b,vec2(0.00001));vec2 point=abs(p);float t=atan(point.y*a.x+0.000001,point.x*a.y+0.000001);
      for(int i=0;i<5;i++){vec2 q=a*vec2(cos(t),sin(t));vec2 tangent=a*vec2(-sin(t),cos(t));float slope=dot(tangent,tangent)-dot(q-point,q);if(abs(slope)>0.000001)t=clamp(t-dot(q-point,tangent)/slope,0.0,1.57079633);}
      d=sign(length(p/a)-1.0)*distance(point,a*vec2(cos(t),sin(t)));`;
      break;
    case "half-plane":
      shape = "d=p.y;";
      break;
    case "band":
      shape = "d=abs(p.y)-b.y;";
      break;
    default: {
      const points = vertices(mask);
      shape = `float best=1e12;bool inside=false;vec2 last=b*${v2(points.at(-1)![0]!, points.at(-1)![1]!)};
      ${points.map(([x, y]) => `{vec2 q=b*${v2(x!, y!)};vec2 edge=q-last;float t=clamp(dot(p-last,edge)/max(dot(edge,edge),1.e-12),0.0,1.0);best=min(best,length(p-last-t*edge));if((last.y>p.y)!=(q.y>p.y)){if(p.x<(q.x-last.x)*(p.y-last.y)/(q.y-last.y)+last.x)inside=!inside;}last=q;}`).join("\n")}
      d=inside?-best:best;`;
    }
  }
  return `float aspect=uMediaSize.x/uMediaSize.y;vec2 offset=(vStageUv-uMaskExtent.xy)*vec2(aspect,1.);
    vec2 p=mat2(uMaskShape.x,-uMaskShape.y,uMaskShape.y,uMaskShape.x)*offset;
    vec2 b=uMaskExtent.zw*vec2(aspect,1.);float d;${shape}
    float aa=max(0.75/uMediaSize.y,0.00001);float feather=max(aa,uMaskShape.w*min(aspect,1.0));
    float extent=${mask.shape === "half-plane" ? "1.0" : mask.shape === "band" ? "b.y" : "min(b.x,b.y)"};
    float hasExtent=smoothstep(0.,max(2.*aa,min(.015,feather)),extent);
    float fill=(1.0-smoothstep(-feather,feather,d))*hasExtent;${mask.invert ? "fill=1.-fill;" : ""}
    ${
      mask.strokePixels > 0
        ? `float stroke=(1.0-smoothstep(${decimal(mask.strokePixels / 2160)}-aa,${decimal(mask.strokePixels / 2160)}+aa,abs(d)))*hasExtent*color.a;
       float base=${mask.strokeOnly ? "0.0" : "fill*color.a"};float alpha=stroke+base*(1.-stroke);color.rgb=(${rgb(mask.strokeColor)}*stroke+color.rgb*base*(1.-stroke))/max(alpha,.00001);color.a=alpha;`
        : "color.a*=fill;"
    }`;
}

function gradeState(grade: VegaMediaGrade) {
  const state = createDefaultAdvUrpVolumeState();
  const strength = grade.strength ?? 1;
  Object.assign(state.colorAdjustments, {
    contrast: grade.contrast * strength,
    saturation: grade.saturation * strength,
  });
  Object.assign(state.whiteBalance, { temperature: grade.temperature * strength, tint: grade.tint * strength });
  const mix = (from: number, to: number) => from + (to - from) * strength;
  const rgba = (from: { r?: number; g?: number; b?: number; a?: number }, v: readonly number[]) => ({
    r: mix(from.r ?? 1, v[0]!),
    g: mix(from.g ?? 1, v[1]!),
    b: mix(from.b ?? 1, v[2]!),
    a: mix(from.a ?? 1, v[3] ?? 1),
  });
  if (grade.colorFilter)
    state.colorAdjustments.colorFilter = rgba(state.colorAdjustments.colorFilter, grade.colorFilter);
  for (const k of ["lift", "gamma", "gain"] as const)
    if (grade[k]) state.liftGammaGain[k] = rgba(state.liftGammaGain[k], grade[k]!);
  for (const k of ["shadows", "midtones", "highlights"] as const)
    if (grade[k]) state.shadowsMidtonesHighlights[k] = rgba(state.shadowsMidtonesHighlights[k], grade[k]!);
  if (grade.splitShadows) state.splitToning.shadows = rgba(state.splitToning.shadows, grade.splitShadows);
  if (grade.splitHighlights) state.splitToning.highlights = rgba(state.splitToning.highlights, grade.splitHighlights);
  if (grade.splitBalance !== undefined) state.splitToning.balance = grade.splitBalance * strength;
  return state;
}

const gradeFunctions = `
float toLinear(float v){return v<=.04045?v/12.92:pow((v+.055)/1.055,2.4);}
float toGamma(float v){return v<=.0031308?v*12.92:1.055*pow(max(0.,v),1./2.4)-.055;}
vec3 graded(sampler2D lut,vec3 rgb,float exposure){
 vec3 c=clamp(vec3(toLinear(rgb.r),toLinear(rgb.g),toLinear(rgb.b))*exposure,0.,1.)*15.;
 float slice=floor(c.b);vec2 uv=(vec2(16.*slice+c.r,c.g)+.5)/vec2(256.,16.);
 vec3 linear=mix(texture(lut,uv).rgb,texture(lut,uv+vec2(min(1.,15.-slice)/16.,0.)).rgb,fract(c.b));
 return vec3(toGamma(linear.r),toGamma(linear.g),toGamma(linear.b));
}`;

/** One compositing scratch texture per render pass, reused between ordered layers. */
export class TimelineMediaEffects {
  private backdrop?: FramebufferTexture;
  private readonly size = new Vector2();
  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly renderFullscreen: AdvRenderFullscreen,
  ) {}
  apply(mesh: Mesh, material: RawShaderMaterial, clip: VegaStageMediaClip) {
    const backdrop = clip.backdrop,
      mask = clip.mask,
      blend = clip.blendMode,
      grade = clip.colorGrade,
      blur = Boolean(clip.blurRadius || clip.visualAnimation?.tracks.some(({ channel }) => channel === "blurRadius"));
    const raster = clip.rasterFilters ?? [];
    const sampler = backdrop ? "uMediaBackdrop" : "uTexture";
    const blendRgb =
      blend === "multiply"
        ? "b*color.rgb"
        : blend === "screen"
          ? "1.-(1.-b)*(1.-color.rgb)"
          : blend === "overlay"
            ? "mix(2.*b*color.rgb,1.-2.*(1.-b)*(1.-color.rgb),step(vec3(.5),b))"
            : blend === "add"
              ? "min(vec3(1.),b+color.rgb)"
              : "color.rgb";
    const lut = grade && new AdvColorGradingLut("logc");
    material.uniforms.uMediaSize = { value: this.size };
    material.uniforms.uMediaGrade = { value: null };
    material.uniforms.uMediaBackdrop = { value: null };
    const exposure = { value: 1 },
      blurRadius = { value: 0 },
      maskExtent = new Vector4(),
      maskShape = new Vector4();
    material.uniforms.uMediaExposure = exposure;
    material.uniforms.uMediaBlur = blurRadius;
    material.uniforms.uMaskExtent = { value: maskExtent };
    material.uniforms.uMaskShape = { value: maskShape };
    let previousGrade: VegaMediaGrade | undefined;
    const update = (appearance: VegaStageMediaClip) => {
      blurRadius.value = (appearance.blurRadius ?? 0) / 1920;
      if (appearance.mask) {
        const { centerX, centerY, width, height, rotationDegrees, radius, feather } = appearance.mask;
        const angle = (rotationDegrees * Math.PI) / 180;
        maskExtent.set(centerX, centerY, width / 2, height / 2);
        maskShape.set(Math.cos(angle), Math.sin(angle), radius, feather / 4);
      }
      const nextGrade = appearance.colorGrade;
      if (!lut || !nextGrade) return;
      exposure.value = 2 ** (nextGrade.exposure * (nextGrade.strength ?? 1));
      if (
        previousGrade &&
        previousGrade.strength === nextGrade.strength &&
        previousGrade.contrast === nextGrade.contrast &&
        previousGrade.saturation === nextGrade.saturation &&
        previousGrade.temperature === nextGrade.temperature &&
        previousGrade.tint === nextGrade.tint
      )
        return;
      const previousTarget = this.renderer.getRenderTarget();
      try {
        material.uniforms.uMediaGrade!.value = lut.render(gradeState(nextGrade), this.renderFullscreen);
        previousGrade = nextGrade;
      } finally {
        this.renderer.setRenderTarget(previousTarget);
      }
    };
    try {
      update(clip);
    } catch (error) {
      lut?.dispose();
      throw error;
    }
    material.glslVersion = GLSL3;
    material.vertexShader = material.vertexShader.replaceAll("attribute ", "in ").replaceAll("varying ", "out ");
    material.fragmentShader = `precision highp float;in vec2 vUv;in vec2 vStageUv;out vec4 fragmentColor;
      uniform vec4 uColor;uniform sampler2D uTexture;uniform sampler2D uMediaGrade;uniform sampler2D uMediaBackdrop;uniform vec2 uMediaSize;
      uniform float uMediaBlur;uniform float uMediaExposure;uniform vec4 uMaskExtent;uniform vec4 uMaskShape;
      ${grade ? gradeFunctions : ""}
      ${
        blur
          ? `vec4 sampleMedia(vec2 uv,vec2 dx,vec2 dy){
          float radius=uMediaSize.x*uMediaBlur;
          if(radius<0.01)return texture(${sampler},uv);
          vec4 sum=vec4(0.);
          for(int y=-2;y<=2;++y){
            float wy=y==0?6.:abs(float(y))==1.?4.:1.;
            for(int x=-2;x<=2;++x){
              float wx=x==0?6.:abs(float(x))==1.?4.:1.;
              vec4 pixel=texture(${sampler},uv+radius*(float(x)*dx+float(y)*dy));
              sum+=${backdrop ? "pixel" : "vec4(pixel.rgb*pixel.a,pixel.a)"}*(wx*wy/256.);
            }
          }
          return ${backdrop ? "sum" : "vec4(sum.rgb/max(sum.a,0.000001),sum.a)"};
        }`
          : `vec4 sampleMedia(vec2 uv,vec2 dx,vec2 dy){return texture(${sampler},uv);}`
      }
      vec4 sourceColor(vec4 source){
        return ${backdrop ? "vec4(source.rgb/max(source.a,0.000001),1.)" : "source"}*uColor;
      }
      void main(){vec2 dx=dFdx(vUv);vec2 dy=dFdy(vUv);vec4 sampled=sampleMedia(vUv,dx,dy);vec4 color=sourceColor(sampled);
      ${raster
        .map((f) =>
          f.kind === "pixelate"
            ? `{float stepPx=max(1.,uMediaSize.y*${decimal(f.blockHeight)});vec2 pt=vStageUv*uMediaSize;vec2 shift=(floor(pt/stepPx)+.5)*stepPx-pt;
        vec4 pixel=sampleMedia(vUv+dx*shift.x-dy*shift.y,dx,dy);color=mix(color,sourceColor(pixel),${decimal(f.strength)});sampled=mix(sampled,pixel,${decimal(f.strength)});}`
            : "",
        )
        .join("\n")}
      ${grade ? "color.rgb=graded(uMediaGrade,color.rgb,uMediaExposure);" : ""}
      ${raster
        .map((f) =>
          f.kind === "posterize"
            ? `color.rgb=mix(color.rgb,floor(clamp(color.rgb,0.,1.)*${decimal(f.levels)}+.5)/${decimal(f.levels)},${decimal(f.strength)});`
            : f.kind === "scanlines"
              ? `if(mod(floor(vStageUv.y*uMediaSize.y/max(1.,floor(uMediaSize.y*${decimal(f.lineHeight)}+.5))),2.)<1.)color.rgb*=${decimal(1 - f.strength * f.darkness)};`
              : "",
        )
        .join("\n")}
      ${mask ? "{" + maskShader(mask) + "}" : ""}
      ${
        backdrop
          ? `vec4 bg=texture(uMediaBackdrop,gl_FragCoord.xy/uMediaSize);vec3 b=bg.rgb/max(bg.a,0.000001);
            vec3 colored=mix(color.rgb,${blendRgb},bg.a);
            fragmentColor=mix(bg,vec4(colored*sampled.a,sampled.a),color.a);`
          : blend
            ? `vec4 bg=texture(uMediaBackdrop,gl_FragCoord.xy/uMediaSize);vec3 b=bg.rgb/max(bg.a,0.000001);
        vec3 mixed=${blendRgb};
        ${blend === "add" ? "fragmentColor=min(vec4(1.),bg+vec4(color.rgb*color.a,color.a));" : "fragmentColor=vec4(bg.rgb*(1.-color.a)+color.a*mix(color.rgb,mixed,bg.a),bg.a+color.a*(1.-bg.a));"}`
            : "fragmentColor=color;"
      }
      }`;
    if (blend || backdrop) material.blending = NoBlending;
    material.needsUpdate = true;
    mesh.onBeforeRender = () => {
      const target = this.renderer.getRenderTarget();
      if (target) this.size.set(target.width, target.height);
      else this.renderer.getDrawingBufferSize(this.size);
      if (!blend && !backdrop) return;
      const type = target?.texture.type ?? UnsignedByteType,
        normalized = target?.texture.normalized ?? false;
      if (
        !this.backdrop ||
        this.backdrop.image.width !== this.size.x ||
        this.backdrop.image.height !== this.size.y ||
        this.backdrop.type !== type ||
        this.backdrop.normalized !== normalized
      ) {
        this.backdrop?.dispose();
        this.backdrop = new FramebufferTexture(this.size.x, this.size.y);
        this.backdrop.type = type;
        this.backdrop.normalized = normalized;
        this.backdrop.colorSpace = NoColorSpace;
        this.backdrop.minFilter = NearestFilter;
        this.backdrop.magFilter = NearestFilter;
        this.backdrop.needsUpdate = true;
      }
      this.renderer.copyFramebufferToTexture(this.backdrop);
      material.uniforms.uMediaBackdrop!.value = this.backdrop as Texture;
    };
    return {
      update,
      dispose: () => {
        mesh.onBeforeRender = () => {};
        lut?.dispose();
      },
    };
  }
  dispose() {
    this.backdrop?.dispose();
    this.backdrop = undefined;
  }
}
