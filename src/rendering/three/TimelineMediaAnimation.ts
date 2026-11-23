import { samplePropertyAnimation, type VegaStageMediaClip } from "@haneoka/vega/renderer-kit";

export function sampleTimelineMedia(clip: VegaStageMediaClip, seconds: number): VegaStageMediaClip {
  const animation = clip.visualAnimation;
  if (!animation) return clip;
  const values = samplePropertyAnimation(animation, Math.min(animation.durationSeconds, seconds));
  const read = (channel: string, base: number, min: number, max: number) =>
    Math.min(max, Math.max(min, values[channel] ?? base));
  const width = clip.width * read("scaleX", 1, 0.001, 100);
  const height = clip.height * read("scaleY", 1, 0.001, 100);
  const mask = clip.mask;
  const grade = clip.colorGrade;
  return {
    ...clip,
    x: read("x", clip.x, -4, 4) + (clip.width - width) / 2,
    y: read("y", clip.y, -4, 4) + (clip.height - height) / 2,
    width,
    height,
    rotationDegrees: read("rotationDegrees", clip.rotationDegrees ?? 0, -36000, 36000),
    flipHorizontal: (values.flipHorizontal ?? Number(clip.flipHorizontal === true)) >= 0.5,
    flipVertical: (values.flipVertical ?? Number(clip.flipVertical === true)) >= 0.5,
    opacity: read("opacity", clip.opacity, 0, 1),
    blurRadius: read("blurRadius", clip.blurRadius ?? 0, 0, 128),
    ...(mask
      ? {
          mask: {
            ...mask,
            centerX: read("mask.centerX", mask.centerX, -2, 3),
            centerY: read("mask.centerY", mask.centerY, -2, 3),
            width: read("mask.width", mask.width, 0, 4),
            height: read("mask.height", mask.height, 0, 4),
            rotationDegrees: read("mask.rotationDegrees", mask.rotationDegrees, -36000, 36000),
            radius: read("mask.radius", mask.radius, 0, 1),
            feather: read("mask.feather", mask.feather, 0, 1),
          },
        }
      : {}),
    ...(grade || animation.tracks.some(({ channel }) => channel.startsWith("colorGrade."))
      ? {
          colorGrade: {
            ...grade,
            strength: read("colorGrade.strength", grade?.strength ?? 1, 0, 1),
            exposure: read("colorGrade.exposure", grade?.exposure ?? 0, -16, 16),
            contrast: read("colorGrade.contrast", grade?.contrast ?? 0, -100, 100),
            saturation: read("colorGrade.saturation", grade?.saturation ?? 0, -100, 100),
            temperature: read("colorGrade.temperature", grade?.temperature ?? 0, -100, 100),
            tint: read("colorGrade.tint", grade?.tint ?? 0, -100, 100),
          },
        }
      : {}),
  };
}
