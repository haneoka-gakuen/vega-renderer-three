import type { StoryFilterContext, StoryScreenFilterController, VegaStageAdjustment } from "@haneoka/vega/renderer-kit";
import type { Texture } from "three";

const vertex = `
attribute vec2 aVertexPosition;
attribute vec2 aTextureCoord;
uniform mat3 projectionMatrix;
varying vec2 vTextureCoord;
void main() {
  gl_Position = vec4((projectionMatrix * vec3(aVertexPosition, 1.0)).xy, 0.0, 1.0);
  vTextureCoord = aTextureCoord;
}`;

const fragment = `
precision highp float;
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
uniform vec2 uExtent;
uniform vec2 uCenter;
uniform vec2 uRadii;
uniform float uShape;
uniform float uFeather;
uniform float uInvert;
uniform float uMask;
uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform float uOpacity;
uniform sampler2D uMaskTexture;
uniform float uHasMaskTexture;
uniform float uMaskLuma;
uniform float uAngle;
uniform float uCornerRadius;
uniform float uAspect;
void main() {
  vec4 sampleColor = texture2D(uSampler, vTextureCoord);
  vec2 position = vTextureCoord / uExtent;
  float a = cos(uAngle), b = sin(uAngle);
  vec2 aspect = vec2(uAspect, 1.0);
  vec2 radii = uRadii * aspect;
  vec2 localPixels = mat2(a, -b, b, a) * ((position - uCenter) * aspect);
  vec2 local = localPixels / radii;
  vec2 maskPosition = uShape < 0.5 ? position : local * 0.5 + 0.5;
  float radius = min(radii.x, radii.y);
  float corner = radius * uCornerRadius;
  vec2 rect = abs(localPixels) - radii + corner;
  float rectangleEdge = (length(max(rect, 0.0)) + min(max(rect.x, rect.y), 0.0) - corner) / radius;
  float edge = uShape < 1.5 ? rectangleEdge : length(local) - 1.0;
  float coverage = uShape < 0.5 ? 1.0 : 1.0 - smoothstep(-max(uFeather, fwidth(edge)), 0.0, edge);
  if (uHasMaskTexture > 0.5) {
    vec4 matte = texture2D(uMaskTexture, vec2(maskPosition.x, 1.0 - maskPosition.y));
    coverage *= matte.a * mix(1.0, dot(matte.rgb, vec3(0.2126, 0.7152, 0.0722)), uMaskLuma);
  }
  coverage = mix(coverage, 1.0 - coverage, uInvert);
  if (uMask > 0.5) {
    gl_FragColor = sampleColor * mix(1.0, coverage, uOpacity);
  } else {
    vec3 color = sampleColor.rgb / max(sampleColor.a, 0.0001);
    color *= uExposure;
    color = mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, uSaturation);
    color = max(vec3(0.0), (color - 0.5) * uContrast + 0.5);
    gl_FragColor = vec4(mix(sampleColor.rgb, color * sampleColor.a, coverage * uOpacity), sampleColor.a);
  }
}`;

const program = {};

export class StageAdjustment implements StoryScreenFilterController {
  readonly padding = 0;
  get active(): boolean {
    return this.layer.opacity > 0;
  }

  constructor(
    private readonly layer: VegaStageAdjustment,
    private readonly texture?: Texture,
  ) {}

  render(context: StoryFilterContext): void {
    const layer = this.layer;
    context.draw(
      {
        program,
        vertex,
        fragment,
        legacy: true,
        blend: false,
        uniforms: {
          uExtent: [context.frameWidth / context.input.width, context.frameHeight / context.input.height],
          uCenter: [layer.x, layer.y],
          uRadii: [layer.width / 2, layer.height / 2],
          uShape: { full: 0, rectangle: 1, ellipse: 2 }[layer.shape],
          uFeather: layer.feather,
          uInvert: Number(layer.invert),
          uMask: Number(layer.mode === "mask"),
          uExposure: 2 ** layer.exposure,
          uContrast: layer.contrast,
          uSaturation: layer.saturation,
          uOpacity: layer.opacity,
          uMaskTexture: this.texture ?? null,
          uHasMaskTexture: Number(!!this.texture),
          uMaskLuma: Number(layer.maskChannel === "luma"),
          uAngle: (layer.rotationDegrees * Math.PI) / 180,
          uCornerRadius: layer.cornerRadius,
          uAspect: context.frameWidth / context.frameHeight,
        },
      },
      context.input,
      context.output,
    );
  }

  configure(): void {}
  snapshot(): unknown {
    return this.layer;
  }
  restore(): void {}
  dispose(): void {}
}
