import { spatialConfiguration, spatialInputSize } from "@haneoka/render-shaders/three";
import type { SpatialConfiguration } from "@haneoka/render-shaders/three";
import type { StoryPhysicalViewport } from "./StoryPhysicalViewport";
import { StageAdjustment } from "./StageAdjustment";
import { videoPresentedTime } from "./AdvVideoClock";
import { seekVideoTime, waitForVideo } from "./AdvVideoWait";
import { SceneAnimationClock, type SceneAnimationClockSnapshot } from "./SceneAnimationClock";
import { BackgroundRenderSnapshot } from "./BackgroundRenderSnapshot";
import { ScreenSpriteRenderer } from "./ScreenSpriteRenderer";
import {
  AdaptiveRenderQuality,
  PropertyAnimationPlayer,
  type PropertyAnimationClip,
  type PropertyAnimationOptions,
  STORY_SCREEN_FILTER_PROVIDER,
  StoryScreenEffects,
  STORY_FRAME_LAYOUT_PROVIDER,
  STORY_STILL_PRESENTATION_PROVIDER,
  resolveStoryPlaneLayout,
  resolveStoryStagePoint,
  resolveStoryFocusPoint,
  scenePlaneSize,
  scenePointFromPixels,
  type SceneCoordinateReference,
  type StoryPlaneLayout,
  isStoryScreenSpriteEffect,
  type StoryScreenEffectDefinition,
  AdvCamera,
  AdvQualityConfig,
  createAdvDotweenShakePath,
  createRendererCharacterModel,
  disposeRendererCharacterModel,
  isRendererAwareCharacterProvider,
  sampleAdvDotweenShake,
  registerCharacterItem,
  iterateAdvCommands,
  normalizeStoryResourceDeclarations,
  UNITY_CHARACTER_FADE_DELAY_FRAMES,
  UnityCharacterFadeCoordinator,
  advCharacterExpressions,
  advCharacterMotions,
  clampCameraDistance,
  FOCUS_DATA_BY_KEY,
  lerp,
  mergeAdvRuntime,
  resolveEase,
  tween,
  applyNativeTimelineSpan,
  type NativeTimelineSpan,
  type NativeTimelineSourceWindow,
  type AdvBackgroundEntry,
  type AdvCommand,
  type AdvEffectEntry,
  type AdvFocusDataRow,
  type AdvFrameEntry,
  type AdvPlayerState,
  type AdvPostEffectEntry,
  type AdvRuleTransitionEntry,
  type AdvRuntimeConfig,
  type AdvStillEntry,
  type AdvStory,
  type AdvStorySceneSeekSnapshot as PortableAdvStorySceneSeekSnapshot,
  type AdvVideoEntry,
  type StoryCharacterProvider,
  type RendererAwareStoryCharacterProvider,
  type StoryResourceResolver,
  type StoryCharacterPreloadRequest,
  type StoryCharacterRendererModelContext,
  type StoryRendererEffectContribution,
  type StoryRendererExtensionContext,
  type StoryRendererResourcePreparationContext,
  type StoryResourceDeclaration,
  type StoryScreenFilterController,
  type StoryScreenFilterProvider,
  type VegaDisposable,
  type VegaStageAdjustment,
  type VegaStageMediaClip,
  type StorySceneBackend,
  type StoryFrameCaptureContext,
  type StoryStageRaster,
  type StoryStageRasterFactory,
  type StorySceneBackendContext,
  type StoryScenePreviewOptions,
  type VegaVoiceAnalysisSource,
} from "@haneoka/vega/renderer-kit";
import {
  Color,
  DoubleSide,
  FrontSide,
  LinearFilter,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  NoColorSpace,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import {
  isThreeStoryCharacterModel,
  type ThreeCharacterParameterBlend,
  type ThreeCharacterBounds,
  type ThreeCharacterParameterFrame,
  type ThreeParameterLoopTimeline,
  type ThreeParameterLoopTimelineEvent,
  type ThreeRendererMultiplyTextureOptions,
  type ThreeStoryCharacterModel,
} from "../ThreeCharacterModel";
import { StaticPortraitModel } from "../portrait/StaticPortraitModel";
import { loadRendererImage } from "../ImageResource";
import { THREE_POST_TEXTURE_RESOLVER, storyPostTextureRequests } from "../PostTextureResolver";
import { evaluateAdvHarmonicMotion, type AdvHarmonicMotionData } from "../CharacterHarmonicMotion";
import {
  DEFAULT_UNITY_CHARACTER_LIGHTING,
  UNITY_CHARACTER_REFERENCE_FLAT_WHITE_SH,
  packUnityUrpAdditionalLights,
  packUnityUrpDirectionalLight,
  type UnityCharacterAdditionalLightLike,
  type UnityCharacterLightingState,
} from "../UnityCharacterLighting";
import { AdvPostPipeline, type AdvSceneLayer } from "./AdvPostPipeline";
import type { AdvColorGradingPipelineMode } from "../post/AdvUrpPostProcessor";
import { advVolumeProfileKey, type AdvVolumeLayer, type UnityVolumeProfile } from "../post/AdvVolumeStack";
import { StoryCharacter } from "./StoryCharacter";
import { TimelineAnimatedImage, timelineAnimatedImageType } from "./TimelineAnimatedImage";
import { TimelinePngMovie } from "./TimelinePngMovie";
import { sceneTransformMatrix } from "./SceneTransform";
import { ScreenFilterRunner, type ScreenFilterBounds } from "./ScreenFilterRunner";
import { UnityParticleEffectController } from "../particles/UnityParticleEffect";
import type { UnityEffectRuntimeDefinition } from "../particles/UnityParticleTypes";
import { resolveAdvEffectRoute, type AdvEffectRoute } from "../particles/AdvEffectRoute";
import { AdvRuleTransitionController } from "./transitions/AdvRuleTransition";
import { AdvRuleTransitionPass } from "./transitions/AdvRuleTransitionPass";
import { sampleVoiceMotionSyncInput, voiceRmsMouthOpening } from "./VoiceMotionSync";
import {
  SharedTextureResourceCache,
  type SharedTextureCacheStats,
  type SharedTextureLease,
} from "./SharedTextureResourceCache";
import { StoryDomOverlay } from "./StoryDomOverlay";
import { UnityTargetFrameClock } from "./UnityTargetFrameClock";
import { computeAdvCharacterHeadWorldPosition, computeAdvLookTarget } from "./AdvLookTarget";
import { createUnityAdvViewport, unityAdvOrientedTargetAspect } from "./UnityAdvViewport";
import { detectAdvFieldTargetFormat, detectAdvFieldTargetSamples } from "./AdvFieldTargetFormat";
import { threeVector3ToUnity, unityEulerDegrees, unityVector3 } from "./UnityTransform";
import {
  PendingCharacterCommands,
  type PendingCharacterAlphaEvent,
  type PendingCharacterAngleEvent,
  type PendingCharacterBrightness,
  type PendingCharacterDoF,
  type PendingCharacterDoFSet,
  type PendingCharacterLipSync,
  type PendingCharacterLookEvent,
  type PendingCharacterMotion,
  type PendingCharacterPauseEvent,
  type PendingCharacterPresentation,
  type PendingCharacterRimLightEvent,
} from "./PendingCharacterCommands";
import { advanceAdvHoldOpenPseudoLipSync, advanceAdvPseudoLipSync } from "../CharacterLipSyncMath";
import type {
  FieldRendererState,
  LipSyncState,
  StoryCharacterEntry,
  StoryCameraState,
  Vec2,
  Vec3,
  VoiceAnalysisSource,
} from "./StorySceneTypes";
import {
  STORY_SCENE_SEEK_SNAPSHOT_VERSION,
  isDetailedThreeStorySceneSeekSnapshot,
  type AdvSeekCharacterSnapshot,
  type AdvCharacterPresentationEvent,
  type AdvStorySceneSeekSnapshot,
  type SeekSnapshotSafety,
} from "./StorySceneSnapshot";

type MutableAdvSeekCharacterSnapshot = {
  -readonly [Key in keyof AdvSeekCharacterSnapshot]: AdvSeekCharacterSnapshot[Key];
};

/**
 * Model-free controller state used while the core builds seek checkpoints.
 * The shape deliberately follows the portable Three snapshot contract so
 * compilation and restore cannot drift into a second presentation schema.
 */
type LogicalCharacterState = Omit<MutableAdvSeekCharacterSnapshot, "lipSync"> & {
  lipSync: LipSyncState;
};

type CharacterGeometryModel = Pick<
  ThreeStoryCharacterModel,
  "canvasBounds" | "drawableBounds" | "pixelsPerUnit" | "framingAnchors"
>;
type CharacterLayout = Pick<
  StoryCharacter,
  "entry" | "positionType" | "target" | "offset" | "worldPosition" | "facing" | "roleAngle" | "node" | "surface"
> & { model: CharacterGeometryModel };

type BackgroundMesh = Mesh<PlaneGeometry, MeshBasicMaterial>;
type UnknownRecord = Record<string, unknown>;

interface CommandVolumeState {
  profile: UnityVolumeProfile;
  weight: number;
  enabled: boolean;
  version: number;
}

interface CommandEffectState {
  readonly sourceWindow?: NativeTimelineSourceWindow;
  elapsedSeconds: number;
  expired?: boolean;
  readonly key: string;
  readonly effect: AdvEffectEntry;
  readonly atOnce: boolean;
  readonly simulationSpeed: number;
  readonly positionType?: number;
  readonly targetName: string;
  readonly canvasLayers: readonly unknown[];
}

interface RendererExtensionEffectInstance {
  readonly key: string;
  readonly contribution: StoryRendererEffectContribution;
  readonly controller: AbortController;
  readonly detach: () => void;
  resource: VegaDisposable | null;
  stopRequested: boolean;
  resourceDisposed: boolean;
}

interface PendingStageCapture {
  readonly generation: number;
  readonly resolve: (generation: number | null) => void;
}

interface PendingCharacterPlacement {
  readonly token: number;
  readonly entry: StoryCharacterEntry;
  readonly positionType: number;
  readonly identity: string;
  readonly worldPosition: Vec3 | null;
  readonly fadeInDurationSeconds: number;
  fadeInStartedAtSeconds: number | null;
}

interface PendingCharacterWorldPosition {
  readonly token: number;
  readonly positionType: number;
  readonly position: Vec3;
}

interface StagedCharacterItem {
  readonly token: number;
  readonly item: StoryCharacter;
}

interface PendingCharacterLoadController {
  readonly token: number;
  readonly controller: AbortController;
  readonly detach: () => void;
}

interface CharacterPreloadState {
  readonly controller: AbortController;
  readonly detach: () => void;
  readonly promise: Promise<StoryCharacter | null>;
  readonly commandIndex: number;
}

interface CharacterRenderPrimeState {
  readonly item: StoryCharacter;
  readonly contextGeneration: number;
  readonly detach: () => void;
  readonly resolve: () => void;
  readonly reject: (error: unknown) => void;
  fence: WebGLSync | null;
}

interface CharacterGraphicsRestoreFailure {
  readonly item: StoryCharacter;
  readonly error: unknown;
}

interface CharacterModelRecoveryState {
  generation: number;
  attempts: number;
  retryAtSeconds: number;
  controller: AbortController | null;
  detach: (() => void) | null;
}

interface ContextRestoreController {
  readonly controller: AbortController;
  readonly detach: () => void;
}

interface SceneUpdateFailureState {
  failures: number;
  retryAtSeconds: number;
}

async function loadPngTexture(url: string, resources?: StoryResourceResolver, signal?: AbortSignal): Promise<Texture> {
  const image = await loadRendererImage(url, resources, signal);
  const texture = new Texture(image);
  // PlayerSettings.m_ActiveColorSpace=Gamma. Unity therefore samples
  // imported ADV textures without hardware sRGB decoding.
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function textureByteSize(texture: Texture): number {
  const source = record(texture.source);
  const image = record(texture.image || source.data);
  const width = positiveFinite(image.naturalWidth ?? image.videoWidth ?? image.width);
  const height = positiveFinite(image.naturalHeight ?? image.videoHeight ?? image.height);
  return width && height ? Math.ceil(width) * Math.ceil(height) * 4 : 0;
}

const defaultSharedTextureCache = new SharedTextureResourceCache<string, Texture>(
  (url, signal) => loadPngTexture(url, undefined, signal),
  (texture) => texture.dispose(),
  48,
  Number.POSITIVE_INFINITY,
  textureByteSize,
);
const resolverTextureCaches = new WeakMap<StoryResourceResolver, SharedTextureResourceCache<string, Texture>>();

const textureCacheFor = (resources?: StoryResourceResolver): SharedTextureResourceCache<string, Texture> => {
  if (!resources) return defaultSharedTextureCache;
  let cache = resolverTextureCaches.get(resources);
  if (!cache) {
    cache = new SharedTextureResourceCache<string, Texture>(
      (url, signal) => loadPngTexture(url, resources, signal),
      (texture) => texture.dispose(),
      48,
      Number.POSITIVE_INFINITY,
      textureByteSize,
    );
    resolverTextureCaches.set(resources, cache);
  }
  return cache;
};
const PSEUDO_LIP_UNIT_TIME = 0.14;
const PSEUDO_LIP_STOP_DURATION = 0.3;
const FLOAT_EPSILON = 1e-45;
const ADV_UI_REFERENCE_HEIGHT = 1080;
const CHARACTER_FRAME_FAILURE_REBUILD_THRESHOLD = 4;
const CHARACTER_MODEL_RECOVERY_MAX_DELAY_SECONDS = 30;
const CHARACTER_MODEL_RECOVERY_PREPARE_MAX_PASSES = 3;
const ZERO_VEC3: Readonly<Vec3> = { x: 0, y: 0, z: 0 };
const WHITE_CHARACTER_COLOR = [1, 1, 1, 1] as const;

interface MutableColor4 {
  r: number;
  g: number;
  b: number;
  a: number;
}

interface CharacterRenderGroup {
  readonly settings: {
    blur: number;
    alpha: number;
    brightness: number;
    radiusMax: number;
    filterTarget?: string;
    filter?: (target: WebGLRenderTarget) => void;
  };
  readonly items: StoryCharacter[];
}

export interface ThreeStorySceneOptions {
  /** Stable provider route. */
  readonly rendererId?: typeof VEGA_THREE_RENDERER_ID | typeof LEGACY_HANEOKA_THREE_RENDERER_ID;
  readonly profile?: "vega" | "unity-adv";
  readonly staticPortraitFallback?: boolean;
  /** LDR is the default; HDR bakes tone mapping into a logarithmic scene LUT. */
  readonly colorGradingMode?: AdvColorGradingPipelineMode;
  /** Reference host policy: disabled at0;1 applies authored grain intensity. */
  readonly filmGrainMultiplier?: number;
  /** Presentation cap; zero uses every browser animation frame. Defaults to the story's authored cap. */
  readonly frameRateLimit?: number;
}

export const VEGA_THREE_RENDERER_ID = "vega-three-webgl2" as const;
export const LEGACY_HANEOKA_THREE_RENDERER_ID = "haneoka-three-webgl2" as const;

export interface ThreeRendererEffectTarget {
  readonly sourceWindow?: NativeTimelineSourceWindow;
  readonly key: string;
  readonly route: AdvEffectRoute;
  readonly scene: Scene;
  readonly anchor: Object3D | null;
  readonly atOnce: boolean;
  readonly simulationSpeed: number;
}

export interface ThreeRendererContext {
  readonly gl: WebGL2RenderingContext;
  readonly threeRenderer: WebGLRenderer;
  readonly rendererId: typeof VEGA_THREE_RENDERER_ID | typeof LEGACY_HANEOKA_THREE_RENDERER_ID;
  readonly rendererAliases: readonly [typeof LEGACY_HANEOKA_THREE_RENDERER_ID];
  readonly profile: "vega" | "unity-adv";
  readonly runtime: AdvRuntimeConfig;
  readonly state: AdvPlayerState;
  /** Stable Three roots available to renderer-aware character and effect plugins. */
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly backgroundField: Object3D;
  readonly characterField: Object3D;
  readonly foregroundField: Object3D;
  /** Present only while constructing a command-effect contribution. */
  readonly effectTarget?: ThreeRendererEffectTarget;
}

type ThreeRendererId = typeof VEGA_THREE_RENDERER_ID | typeof LEGACY_HANEOKA_THREE_RENDERER_ID;

type ThreeCharacterProvider = StoryCharacterProvider<ThreeRendererId, ThreeRendererContext, ThreeStoryCharacterModel>;

type ThreeRendererAwareCharacterProvider = RendererAwareStoryCharacterProvider<
  ThreeRendererId,
  ThreeRendererContext,
  ThreeStoryCharacterModel
> & {
  readonly supportsRenderer?: (renderer: ThreeRendererId) => boolean;
};

type ThreeCharacterProviderContext = StoryCharacterRendererModelContext<ThreeRendererId, ThreeRendererContext>;

function finite(value: unknown, fallback = 0): number {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
}

function clamp(value: unknown, minimum = 0, maximum = 1): number {
  return Math.max(minimum, Math.min(maximum, finite(value, minimum)));
}

function sceneAbortError(message: string): Error {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

function waitForScenePromise<Value>(
  pending: Promise<Value>,
  signal: AbortSignal | undefined,
  message: string,
): Promise<Value> {
  if (!signal) return pending;
  if (signal.aborted) return Promise.reject(sceneAbortError(message));
  return new Promise<Value>((resolve, reject) => {
    let settled = false;
    const finish = (callback: () => void): void => {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", aborted);
      callback();
    };
    const aborted = (): void => finish(() => reject(sceneAbortError(message)));
    signal.addEventListener("abort", aborted, { once: true });
    if (signal.aborted) aborted();
    pending.then(
      (value) => finish(() => resolve(value)),
      (error: unknown) => finish(() => reject(error)),
    );
  });
}

function isVegaDisposable(value: unknown): value is VegaDisposable {
  if (typeof value === "function") return true;
  if (!value || typeof value !== "object") return false;
  const candidate = value as {
    dispose?: unknown;
    destroy?: unknown;
    close?: unknown;
  };
  return (
    typeof candidate.dispose === "function" ||
    typeof candidate.destroy === "function" ||
    typeof candidate.close === "function"
  );
}

async function disposeVegaDisposable(resource: VegaDisposable): Promise<void> {
  if (typeof resource === "function") {
    await resource();
    return;
  }
  if ("dispose" in resource) {
    await resource.dispose();
    return;
  }
  if ("destroy" in resource) {
    await resource.destroy();
    return;
  }
  await resource.close();
}

/** Mathf.Approximately, as in AdvFieldRenderPass character grouping. */
function unityApproximately(left: number, right: number): boolean {
  return Math.abs(left - right) < Math.max(0.000001 * Math.max(Math.abs(left), Math.abs(right)), 8 * FLOAT_EPSILON);
}

function hashSeed(value: unknown): number {
  let hash = 0x811c9dc5;
  for (const character of String(value || "")) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash || 0x9e3779b9;
}

function nextRandom(seed: { value: number }): number {
  seed.value = Math.imul(seed.value ^ (seed.value >>> 15), seed.value | 1) >>> 0;
  return seed.value / 4294967295;
}

function record(value: unknown): UnknownRecord {
  return value && typeof value === "object" ? (value as UnknownRecord) : {};
}

function clonePlain<T>(value: T): T {
  if (value == null) return value;
  try {
    return JSON.parse(JSON.stringify(value)) as T;
  } catch {
    return value;
  }
}

function vec3(value: unknown, fallback: Readonly<Vec3>, target: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  const source = record(value);
  target.x = finite(source.x, fallback.x);
  target.y = finite(source.y, fallback.y);
  target.z = finite(source.z, fallback.z);
  return target;
}

function worldPosition(value: unknown): Vec3 | null {
  const source = record(value);
  if (
    ![source.x, source.y, source.z].every((component) => typeof component === "number" && Number.isFinite(component))
  ) {
    return null;
  }
  return { x: source.x as number, y: source.y as number, z: source.z as number };
}

function positiveFinite(value: unknown): number | undefined {
  const result = Number(value);
  return Number.isFinite(result) && result > 0 ? result : undefined;
}

function textureAspect(texture: Texture, fallback = 16 / 9): number {
  const source = record(texture.source);
  const image = record(texture.image || source.data);
  const width = positiveFinite(image.naturalWidth ?? image.videoWidth ?? image.width);
  const height = positiveFinite(image.naturalHeight ?? image.videoHeight ?? image.height);
  return width && height ? width / height : fallback;
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    const text = typeof value === "string" ? value : "";
    if (text) return text;
  }
  return "";
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function nextPreloadPoll(signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise<void>((resolve) => {
    let settled = false;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      if (frame) cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    signal.addEventListener("abort", finish, { once: true });
    if (globalThis.document?.visibilityState !== "hidden") {
      frame = requestAnimationFrame(finish);
    }
    timer = setTimeout(finish, 16);
  });
}

function colorComponents(value: unknown): { r: number; g: number; b: number; a: number } {
  if (typeof value === "number" && Number.isFinite(value)) {
    const packed = Math.trunc(value) >>> 0;
    return {
      r: ((packed >>> 16) & 0xff) / 255,
      g: ((packed >>> 8) & 0xff) / 255,
      b: (packed & 0xff) / 255,
      a: packed > 0xffffff ? ((packed >>> 24) & 0xff) / 255 : 1,
    };
  }
  if (typeof value === "string") {
    const color = new Color(value || "#ffffff");
    return { r: color.r, g: color.g, b: color.b, a: 1 };
  }
  const source = record(value);
  return {
    r: clamp(source.r, 0, 2),
    g: clamp(source.g, 0, 2),
    b: clamp(source.b, 0, 2),
    a: clamp(source.a, 0, 1),
  };
}

function unityHtmlColor(value: unknown): { r: number; g: number; b: number; a: number } {
  const source = String(value ?? "")
    .trim()
    .toLowerCase();
  const hex = source.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
  if (hex) {
    const expanded = hex.length <= 4 ? [...hex].map((digit) => `${digit}${digit}`).join("") : hex;
    const hasAlpha = expanded.length === 8;
    return {
      r: Number.parseInt(expanded.slice(0, 2), 16) / 255,
      g: Number.parseInt(expanded.slice(2, 4), 16) / 255,
      b: Number.parseInt(expanded.slice(4, 6), 16) / 255,
      a: hasAlpha ? Number.parseInt(expanded.slice(6, 8), 16) / 255 : 1,
    };
  }
  const named = Color.NAMES[source as keyof typeof Color.NAMES];
  if (named != null) {
    return {
      r: ((named >>> 16) & 0xff) / 255,
      g: ((named >>> 8) & 0xff) / 255,
      b: (named & 0xff) / 255,
      a: 1,
    };
  }
  // AdvRimLightCommand initializes the out color to Color.white and ignores
  // TryParseHtmlString's false result.
  return { r: 1, g: 1, b: 1, a: 1 };
}

function stageSpriteTint(value: unknown, target: MutableColor4 = { r: 1, g: 1, b: 1, a: 1 }): MutableColor4 {
  const source = record(value);
  // AdvBackgroundField.SetStageInfo copies all four serialized floats directly
  // into SpriteRenderer.color; unlike public UI colors, this path performs no
  // clamp before ApplyBrightness multiplies RGB.
  target.r = finite(source.r, 1);
  target.g = finite(source.g, 1);
  target.b = finite(source.b, 1);
  target.a = finite(source.a, 1);
  return target;
}

/**
 * Three/WebGL2 implementation of the Vega ADV scene root.
 *
 * The class keeps the existing command-facing contract, but all field roots,
 * character stages and the camera are real 3D transforms. Character plugins
 * submit into the exact framebuffer owned by the Three post pipeline.
 */
export class ThreeStoryScene implements StorySceneBackend {
  readonly backend: string;
  readonly rendererId: typeof VEGA_THREE_RENDERER_ID | typeof LEGACY_HANEOKA_THREE_RENDERER_ID;
  readonly profile: "vega" | "unity-adv";
  runtime: AdvRuntimeConfig;
  state: AdvPlayerState;
  readonly scene = new Scene();
  readonly backgroundCaptureScene = new Scene();
  // SceneCamera.asset serializes near=.3 and far=5000; UniversalCamera only
  // replaces the authored ADV FOV/pose during setup.
  readonly camera = new PerspectiveCamera(45, 13 / 6, 0.3, 5000);
  readonly backgroundField = new Object3D();
  private readonly backgroundCaptureField = new Object3D();
  readonly characterField = new Object3D();
  readonly foregroundField = new Object3D();
  readonly screenTransformChannels: readonly string[];
  private readonly sceneTransforms = new Map<
    string,
    { current: Record<string, number>; planned: Record<string, number> }
  >();
  private readonly screenFilterProvider: StoryScreenFilterProvider | undefined;
  private screenFilterRunner: ScreenFilterRunner | undefined;
  private readonly adjustments = new Map<
    string,
    { layers: Set<StageAdjustment>; render: (target: WebGLRenderTarget) => void }
  >();
  private readonly screenFilters = new Map<
    string,
    {
      controller: StoryScreenFilterController;
      values: Readonly<Record<string, number>>;
      render: (target: WebGLRenderTarget) => void;
    }
  >();
  private readonly filterBoundsMatrix = new Matrix4();
  private readonly filterBoundsPoint = new Vector3();
  private readonly sceneTargetMatrix = new Matrix4();
  private readonly sceneParentMatrix = new Matrix4();
  private readonly sceneParentInverse = new Matrix4();
  private readonly scenePivot = new Vector3();
  private readonly sceneReferenceRotation = new Quaternion();
  private readonly spritePlaneMatrix = new Matrix4();
  private readonly spriteProjection = new Matrix4();
  private readonly sceneReferenceCache = new WeakMap<object, SceneCoordinateReference>();
  private readonly placementCache = new WeakMap<
    CharacterLayout,
    { stage: object; positions: Map<number, { position: Vec3; origin: Vec3; scale: number }> }
  >();
  private readonly portraitGeometry = new WeakMap<StoryCharacterEntry, CharacterGeometryModel>();
  private readonly nativeCharacterFraming = new WeakMap<
    CharacterGeometryModel,
    { head: Vec3; stomach: Vec3; eyeSpan?: number }
  >();

  private coordinateReference(): SceneCoordinateReference {
    const stage = this.runtime.stage;
    let reference = this.sceneReferenceCache.get(stage);
    if (!reference) {
      const rotation = vec3(stage.initialCameraRotation, ZERO_VEC3);
      reference = {
        width: Math.max(1, finite(record(stage).screenReferenceWidth, 1920)),
        height: Math.max(1, finite(record(stage).screenReferenceHeight, 1080)),
        fov: finite(stage.fov, 45),
        position: vec3(stage.initialCameraPosition, ZERO_VEC3),
        rotation: { x: -rotation.x, y: rotation.y, z: rotation.z },
      };
      this.sceneReferenceCache.set(stage, reference);
    }
    return reference;
  }

  private coordinateDepth(target: string): number {
    const reference = this.coordinateReference();
    const field =
      target === "bg-main"
        ? (this.runtime.stage.backgroundFieldPosition ?? ZERO_VEC3)
        : (this.runtime.stage.characterFieldPosition ?? ZERO_VEC3);
    return Math.max(0.001, field.z - reference.position.z);
  }

  readSceneTransform(target: string): { current: Record<string, number>; planned: Record<string, number> } | undefined {
    return this.sceneTransforms.get(target);
  }

  clearSceneTransform(target: string): void {
    if (target === "*") {
      this.propertyAnimations.cancel();
      for (const key of [...this.sceneTransforms.keys()]) this.clearSceneTransform(key);
      return;
    }
    if (target.startsWith("volume:")) this.commandVolumes.delete(target);
    this.propertyAnimations.cancel(target);
    this.sceneTransforms.delete(target);
    this.screenFilter(target);
  }

  clearScreenTransform(target: string): void {
    this.clearSceneTransform(target);
  }

  playPropertyAnimation(
    target: string,
    clip: PropertyAnimationClip,
    options?: PropertyAnimationOptions,
  ): Promise<void> {
    if (target === "scene-camera") {
      for (const { channel } of clip.tracks)
        this.cameraTweenVersions[channel] = (this.cameraTweenVersions[channel] ?? 0) + 1;
    }
    return this.propertyAnimations.play(target, clip, options);
  }

  cancelPropertyAnimations(target?: string, channels?: readonly string[]): void {
    this.propertyAnimations.cancel(target, channels);
  }

  private releasePropertyChannels(target: string, channels: readonly string[]): void {
    this.propertyAnimations.cancel(target, channels);
    const values = this.sceneTransforms.get(target);
    if (!values) return;
    const current = { ...values.current },
      planned = { ...values.planned };
    for (const channel of channels) {
      delete current[channel];
      delete planned[channel];
    }
    this.writeSceneTransform(target, { current, planned });
  }

  private adoptCharacterPropertyChannels(
    target: string,
    channels: readonly ("headAngle" | "bodyAngle" | "lookX" | "lookY")[],
  ): void {
    const current = this.sceneTransforms.get(target)?.current;
    if (!current) return;
    const item = this.seekIndexCompilationActive
      ? this.logicalCharacterByTarget(target)
      : this.cachedCharacterController(target);
    if (item)
      for (const channel of channels) {
        const value = current[channel];
        if (value === undefined) continue;
        if (channel === "headAngle") item.angle = value;
        else if (channel === "bodyAngle") item.bodyAngle = value;
        else item[channel] = value;
      }
    this.releasePropertyChannels(target, channels);
  }

  writeSceneTransform(
    target: string,
    value: { current: Readonly<Record<string, number>>; planned: Readonly<Record<string, number>> },
  ): void {
    this.sceneTransforms.set(target, { current: { ...value.current }, planned: { ...value.planned } });
    if (target === "scene-camera") {
      for (const key of [
        "baseX",
        "baseY",
        "baseZ",
        "angle",
        "zoomRatio",
        "rotationX",
        "rotationY",
        "panOffsetX",
        "panOffsetY",
      ] as const)
        if (value.current[key] !== undefined) this.cameraState[key] = value.current[key]!;
    } else if (target.startsWith("volume:")) {
      const components: Record<
        string,
        { active: boolean; fields: Record<string, { override: boolean; value: number }> }
      > = {};
      for (const [channel, parameter] of Object.entries(value.current)) {
        const parts = /^([A-Za-z]+)\.([A-Za-z]+)$/u.exec(channel);
        if (!parts) continue;
        const component = (components[parts[1]!] ??= { active: true, fields: {} });
        component.fields[parts[2]!] = { override: true, value: parameter };
      }
      const profile = { name: target, components };
      this.commandVolumes.set(target, { profile, weight: 1, enabled: true, version: 0 });
    } else {
      const item = this.characterItems.get(target) || this.cachedCharacterController(target);
      const logical = this.seekIndexCompilationActive ? this.logicalCharacterByTarget(target) : undefined;
      if (item || logical) {
        const position = item
          ? this.characterAuthoredWorldPosition(item)
          : (logical!.worldPosition ?? { x: 0, y: 0, z: 0 });
        if (["worldX", "worldY", "worldZ"].some((key) => value.current[key] !== undefined)) {
          const next = {
            x: value.current.worldX ?? position.x,
            y: value.current.worldY ?? position.y,
            z: value.current.worldZ ?? position.z,
          };
          if (logical) logical.worldPosition = next;
          if (item) {
            item.worldPosition = next;
            this.layoutCharacter(item);
          }
        }
      }
    }
    this.screenFilter(target);
  }

  readScreenTransform(
    target: string,
  ): { current: Record<string, number>; planned: Record<string, number> } | undefined {
    const value = this.readSceneTransform(target);
    if (!value) return undefined;
    const reference = this.coordinateReference(),
      unit = scenePlaneSize(reference, this.coordinateDepth(target)).height / reference.height;
    const convert = (v: Readonly<Record<string, number>>) => ({
      ...v,
      x: (v.x ?? 0) / unit,
      y: -(v.y ?? 0) / unit,
      rotation: -(v.rotation ?? 0),
    });
    return { current: convert(value.current), planned: convert(value.planned) };
  }

  writeScreenTransform(
    target: string,
    value: { current: Readonly<Record<string, number>>; planned: Readonly<Record<string, number>> },
  ): void {
    const reference = this.coordinateReference(),
      unit = scenePlaneSize(reference, this.coordinateDepth(target)).height / reference.height;
    const convert = (v: Readonly<Record<string, number>>) => ({
      ...v,
      x: (v.x ?? 0) * unit,
      y: -(v.y ?? 0) * unit,
      rotation: -(v.rotation ?? 0),
    });
    this.writeSceneTransform(target, { current: convert(value.current), planned: convert(value.planned) });
  }
  private screenFilter(target: string) {
    const values = this.readSceneTransform(target)?.current;
    const existing = this.screenFilters.get(target);
    if (!values || !this.screenFilterProvider) {
      if (existing) {
        existing.controller.dispose();
        this.screenFilters.delete(target);
      }
      return undefined;
    }
    if (existing?.values === values) return existing;
    const entry = existing ?? {
      controller: this.screenFilterProvider.create(target),
      values,
      render: (texture: WebGLRenderTarget) => this.renderScreenFilter(target, texture),
    };
    entry.controller.configure(values);
    entry.values = values;
    this.screenFilters.set(target, entry);
    return entry;
  }
  async beginStageAdjustment(adjustment: VegaStageAdjustment, signal?: AbortSignal): Promise<() => void> {
    const texture = adjustment.maskSource ? await this.acquireTexture(adjustment.maskSource, signal) : undefined;
    if (this.destroyed || signal?.aborted) {
      texture?.release();
      return () => {};
    }
    const target = adjustment.target;
    let entry = this.adjustments.get(target);
    if (!entry) {
      entry = { layers: new Set(), render: (texture) => this.renderScreenFilter(target, texture) };
      this.adjustments.set(target, entry);
    }
    const layer = new StageAdjustment(adjustment, texture?.value);
    const layers = entry.layers;
    layers.add(layer);
    return () => {
      layers.delete(layer);
      texture?.release();
      if (!layers.size && this.adjustments.get(target)?.layers === layers) this.adjustments.delete(target);
    };
  }

  private screenFilterRender(target: string): ((texture: WebGLRenderTarget) => void) | undefined {
    const adjustments = this.adjustments.get(target);
    if (adjustments) return adjustments.render;
    const filter = this.screenFilter(target);
    return filter?.controller.active ? filter.render : undefined;
  }

  private renderScreenFilter(target: string, texture: WebGLRenderTarget): void {
    const filter = this.screenFilter(target)?.controller;
    const adjustments = this.adjustments.get(target);
    if ((!filter?.active && !adjustments) || !this.renderer) return;
    this.screenFilterRunner ??= new ScreenFilterRunner(this.renderer);
    const resolution = this.renderer.getPixelRatio();
    const bounds = this.screenFilterBounds(target, texture.width, texture.height);
    if (filter?.active) this.screenFilterRunner.render(filter, texture, resolution, bounds);
    if (adjustments) {
      for (const adjustment of adjustments.layers)
        this.screenFilterRunner.render(adjustment, texture, resolution, bounds);
    }
  }
  async createActorAudition(target: string, signal: AbortSignal) {
    const item = this.characterItems.get(target);
    if (!item) throw new Error("Character is not on stage");
    const clone = await this.createCharacterModel(target, item.entry, signal);
    if (!clone) throw new Error("Character preview is unavailable");
    const dispose = () => this.disposeCharacterModelSafely(clone, "actor preview closed", target);
    try {
      signal.throwIfAborted();
      await this.configureModelMultiplyTexture(clone, this.stageMultiplyTextureVersion);
      clone.setPaused(false);
    } catch (error) {
      await dispose();
      throw error;
    }
    return {
      prepare: async (kind: "Motion" | "Expression", name: string) => {
        const motion = kind === "Motion" ? name : item.currentMotionName || item.entry.profile?.defaultMotionName;
        const face = kind === "Expression" ? name : item.activeExpressionName || item.entry.profile?.defaultExpressionName;
        if (motion && await clone.prepareMotion(motion)) clone.playMotion(motion, 0);
        if (face && await clone.prepareExpression(face)) clone.playExpression(face, 0);
      },
      render: async (delta: number, capture: () => Promise<HTMLCanvasElement>) => {
        if (this.characterItems.get(target) !== item) throw new Error("Character is not on stage");
        const original = item.model;
        const steps = Math.max(1, Math.ceil(delta * 60));
        const parameters = this.characterParameterFrame(item);
        for (let i = 0; i < steps; i++) clone.update(delta / steps, parameters);
        item.model = clone;
        try {
          return await capture();
        } finally {
          item.model = original;
        }
      },
      dispose,
    };
  }

  previewActors() {
    const reference = this.coordinateReference();
    const rotation = unityEulerDegrees(reference.rotation ?? { x: 0, y: 0, z: 0 }, new Quaternion());
    const right = new Vector3(1, 0, 0).applyQuaternion(rotation);
    const up = new Vector3(0, 1, 0).applyQuaternion(rotation);
    const project = (point: Vector3) => {
      point.applyMatrix4(this.scene.matrixWorld).project(this.camera);
      return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
    };
    const inverse = this.scene.matrixWorld.clone().invert();
    return [...this.characterItems].flatMap(([target, item]) => {
      if (!this.isCharacterShowing(target)) return [];
      const bounds = this.screenFilterBounds(target, 1, 1);
      if (!bounds || bounds.width <= 0 || bounds.height <= 0) return [];
      const center = new Vector3().setFromMatrixPosition(item.node.matrixWorld).applyMatrix4(inverse);
      const origin = project(center.clone());
      const u = project(center.clone().addScaledVector(right, 0.01));
      const v = project(center.clone().addScaledVector(up, 0.01));
      const unit = scenePlaneSize(reference, this.coordinateDepth(target)).height / reference.height;
      const pose = this.readScreenTransform(target)?.current;
      return [{
        target, left: bounds.x, top: 1 - bounds.y - bounds.height, width: bounds.width, height: bounds.height,
        pivotX: origin.x, pivotY: origin.y,
        xx: (u.x - origin.x) * 100 * unit, xy: (u.y - origin.y) * 100 * unit,
        yx: (origin.x - v.x) * 100 * unit, yy: (origin.y - v.y) * 100 * unit,
        x: pose?.x ?? 0, y: pose?.y ?? 0, rotation: pose?.rotation ?? 0,
        scaleX: pose?.scaleX ?? 1, scaleY: pose?.scaleY ?? 1,
      }];
    });
  }

  private screenFilterBounds(target: string, width: number, height: number): ScreenFilterBounds | undefined {
    if (target === "stage-main") return undefined;
    const item = this.characterItems.get(target);
    let bounds: { x: number; y: number; width: number; height: number };
    if (item) {
      bounds = Boolean(record(item.entry.profile).placement)
        ? this.characterCanvasBounds(item)
        : (item.model.drawableBounds() ?? item.model.canvasBounds());
      this.characterProjection(item, this.filterBoundsMatrix);
    } else if (target === "bg-main" && this.backgroundMesh) {
      const mesh = this.backgroundMesh;
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox;
      if (!box) return undefined;
      bounds = { x: box.min.x, y: box.min.y, width: box.max.x - box.min.x, height: box.max.y - box.min.y };
      this.filterBoundsMatrix
        .copy(this.camera.projectionMatrix)
        .multiply(this.camera.matrixWorldInverse)
        .multiply(mesh.matrixWorld);
    } else return undefined;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const point = this.filterBoundsPoint
        .set(bounds.x + x * bounds.width, bounds.y + y * bounds.height, 0)
        .applyMatrix4(this.filterBoundsMatrix);
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
    if (![minX, minY, maxX, maxY].every(Number.isFinite)) return undefined;
    return {
      x: ((minX + 1) * width) / 2,
      y: ((minY + 1) * height) / 2,
      width: ((maxX - minX) * width) / 2,
      height: ((maxY - minY) * height) / 2,
    };
  }
  readonly characterItems = new Map<string, StoryCharacter>();
  private readonly characterBlurIntensities = new Map<number, number>([1, 3, 5, 7, 9].map((slot) => [slot, 0]));
  private readonly characterControllerIdentities = new Map<string, string>();
  private readonly cachedCharacterControllers = new Map<string, StoryCharacter>();
  private readonly characterPreloads = new Map<string, CharacterPreloadState>();
  /** Controllers made ready ahead of, but not yet consumed by, their first In. */
  private readonly speculativeCharacterControllers = new Map<string, StoryCharacter>();
  /** One bounded logical record per authored TargetName+AssetIndex controller. */
  private readonly logicalCharacterStates = new Map<string, LogicalCharacterState>();
  private readonly discardedCharacterPreloadIdentities = new Set<string>();
  private readonly characterRenderPrimes = new Map<StoryCharacter, CharacterRenderPrimeState>();
  private readonly sortedCharacterItems: StoryCharacter[] = [];
  private readonly characterRenderGroupPool: CharacterRenderGroup[] = [];
  private readonly stagedCharacterItems = new Map<string, StagedCharacterItem>();
  private readonly pendingCharacterPlacements = new Map<string, PendingCharacterPlacement>();
  private readonly pendingCharacterWorldPositions = new Map<string, PendingCharacterWorldPosition>();
  private readonly pendingAngleWaitControllers = new Map<string, AbortController>();
  private readonly pendingLookWaitControllers = new Map<string, AbortController>();
  private readonly pendingCharacterLoadControllers = new Map<string, PendingCharacterLoadController>();
  readonly cameraState: StoryCameraState = {
    rotationY: 0,
    fieldRotationY: 0,
    stageRotationY: 0,
    rotationX: 0,
    angle: 0,
    zoomRatio: 1,
    baseX: 0,
    baseY: 0,
    baseZ: 0,
    panOffsetX: 0,
    panOffsetY: 0,
    focusPositionType: 5,
    focusTargetName: "",
  };
  readonly fieldRendererState: FieldRendererState = {
    distance: 0,
    blurRadiusMax: 0.75,
    curvedLensRate: 1,
    backgroundBlur: 0,
    characterBlur: 0,
    brightness: 1,
  };

  private readonly screenEffects: StoryScreenEffects;
  private screenSprites: ScreenSpriteRenderer | undefined;
  private readonly renderScreenBackground = (target: WebGLRenderTarget) =>
    this.screenSprites?.render("background", target, this.spritePlaneProjection("background"));
  private readonly renderScreenForeground = (target: WebGLRenderTarget) =>
    this.screenSprites?.render("foreground", target, this.spritePlaneProjection("foreground"));
  get screenEffectKeys(): readonly string[] {
    return this.screenEffects.keys;
  }
  async setScreenEffect(key: string, definition: StoryScreenEffectDefinition, signal?: AbortSignal): Promise<void> {
    await this.screenEffects.set(key, definition, signal);
  }
  clearScreenEffects(key?: string): void {
    this.screenEffects.clear(key);
  }
  private syncScreenEffects(): void {
    if (!this.renderer) return;
    if (this.screenEffects.batches.length) this.screenSprites ??= new ScreenSpriteRenderer(this.renderer);
    this.screenSprites?.sync(this.screenEffects.batches);
  }
  private renderer: WebGLRenderer | null = null;
  private spatialConfiguration = spatialConfiguration();
  setSpatialUpscaling(value: SpatialConfiguration): void {
    const next = spatialConfiguration(value);
    if (next.factor === this.spatialConfiguration.factor && next.sharpness === this.spatialConfiguration.sharpness)
      return;
    this.spatialConfiguration = next;
    this.resize();
    this.heldRenderPending = true;
  }
  private frameRateLimit: number | undefined;
  private displayFrameMs = 1000 / 60;
  private readonly displayFrameSamples = new Float64Array(32);
  private displayFrameSampleCount = 0;
  /** Zero renders on every browser animation frame. */
  setFrameRateLimit(limit: number): void {
    if (!Number.isSafeInteger(limit) || limit < 0) throw new RangeError("Invalid story frame rate limit");
    if (this.frameRateLimit === limit) return;
    this.frameRateLimit = limit;
    this.targetFrameClock.reset();
    this.updateAdaptiveFrameTarget();
  }
  private updateAdaptiveFrameTarget(): void {
    const limit = this.frameRateLimit ?? this.runtime.targetFrameRate;
    const displayRate = 1000 / this.displayFrameMs;
    const targetFps = limit === 0 ? displayRate : Math.min(limit, displayRate);
    this.adaptiveRenderQuality.setTargetFps(targetFps);
  }
  private sampleDisplayFrameInterval(elapsedMs: number): void {
    if (elapsedMs <= 0 || elapsedMs > 100) return;
    this.displayFrameSamples[this.displayFrameSampleCount++] = elapsedMs;
    if (this.displayFrameSampleCount < this.displayFrameSamples.length) return;
    this.displayFrameSampleCount = 0;
    this.displayFrameSamples.sort();
    const interval = this.displayFrameSamples[8];
    if (Math.abs(interval - this.displayFrameMs) < this.displayFrameMs * 0.1) return;
    this.displayFrameMs = interval;
    this.updateAdaptiveFrameTarget();
  }
  private pipeline: AdvPostPipeline | null = null;
  private overlay: StoryDomOverlay | null = null;
  private videoPlaybackFailed = false;
  private ruleTransitionPass: AdvRuleTransitionPass | null = null;
  private mount: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private animationFrame = 0;
  private previousFrameTime = 0;
  private lastRenderedTimeSeconds = 0;
  private readonly animationClock = new SceneAnimationClock();
  private readonly propertyAnimations = new PropertyAnimationPlayer(this.animationClock, (target, current, planned) => {
    const previous = this.readScreenTransform(target);
    this.writeScreenTransform(target, {
      current: { ...previous?.current, ...current },
      planned: { ...previous?.planned, ...planned },
    });
  });
  private clockMode: "owned" | "legacy-wall" = "owned";
  private frameCaptureContext?: StoryFrameCaptureContext;
  private readonly timelineMedia = new Map<
    string,
    {
      clip: VegaStageMediaClip;
      element?: HTMLVideoElement;
      raster?: StoryStageRaster;
      started: number;
      close: () => void;
      sampling?: boolean;
    }
  >();
  private frameCaptureVideo?: {
    element: HTMLVideoElement;
    started: number;
    offset: number;
    stopAudio: () => void;
  };
  private sceneClockStarted = false;
  private previousClockHeld = true;
  private heldRenderPending = false;
  private pendingSeekHistoryRebase = false;
  private physicalViewport: StoryPhysicalViewport | undefined;
  private readonly measuredDrawingBuffer = new Vector2();
  private snapshotRestoreOwner: AbortController | null = null;
  private readonly targetFrameClock = new UnityTargetFrameClock();
  private backgroundMesh: BackgroundMesh | null = null;
  private readonly backgroundSnapshot = new BackgroundRenderSnapshot();
  private readonly backgroundCacheKey = (): number | undefined => {
    if (this.rendererExtensionEffects.size || this.renderer?.clippingPlanes.length) return undefined;
    return this.backgroundSnapshot.capture(this.scene, this.camera, this.backgroundBaseMesh, this.backgroundMesh);
  };
  private backgroundCaptureMesh: BackgroundMesh | null = null;
  private backgroundTextureLease: SharedTextureLease<Texture> | null = null;
  private readonly backgroundGeometry = new PlaneGeometry(1, 1);
  private readonly backgroundBaseMaterial = new MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 1,
    depthTest: true,
    depthWrite: false,
    side: FrontSide,
    toneMapped: false,
  });
  private readonly backgroundCaptureBaseMaterial = this.backgroundBaseMaterial.clone();
  private readonly backgroundBaseMesh = new Mesh(this.backgroundGeometry, this.backgroundBaseMaterial);
  private readonly backgroundCaptureBaseMesh = new Mesh(this.backgroundGeometry, this.backgroundCaptureBaseMaterial);
  private readonly stageNodes = new Map<number, Object3D>();
  private readonly stageOffsets = new Map<number, Vec3>();
  private readonly characterFadeCoordinator = new UnityCharacterFadeCoordinator();
  private readonly commandEffects: UnityParticleEffectController;
  private readonly stageEffects: UnityParticleEffectController;
  private readonly commandEffectStates = new Map<string, CommandEffectState>();
  private readonly rendererExtensionEffects = new Map<string, RendererExtensionEffectInstance>();
  private readonly pendingRendererEffectOperations = new Set<Promise<void>>();
  private readonly commandAdvBackScene = new Scene();
  private readonly commandAdvFrontScene = new Scene();
  private readonly commandUiScene = new Scene();
  private readonly commandCharacterScenes = new Map<number, Scene>();
  private readonly stageParticleKeys = new Set<string>();
  private stageParticleWindow?: NativeTimelineSourceWindow;
  private stageParticleElapsed = 0;
  private readonly ruleTransition = new AdvRuleTransitionController();
  private ruleTransitionTextureLease: SharedTextureLease<Texture> | null = null;
  private ruleTransitionSource = "";
  private ruleTransitionVersion = 0;
  private readonly textureCacheKeys = new Set<string>();
  // AdvFieldRendererManager owns one cancellation source per renderer entry.
  // Focus and DoF therefore cancel/replace one another instead of combining.
  private backgroundBlurTweenVersion = 0;
  private readonly characterBlurTweenVersions = new Map<number, number>();
  private backgroundBlurTweenController: AbortController | null = null;
  private readonly characterBlurTweenControllers = new Map<number, AbortController>();
  private readonly characterBrightnessTweenControllers = new Map<string, AbortController>();
  private readonly renderMvp = new Matrix4();
  private readonly characterDrawState = {
    objectToWorld: this.renderMvp,
    timeSeconds: 0,
  };
  private readonly renderWorldPosition = new Vector3();
  private readonly renderUnityPosition = new Vector3();
  private readonly placementUnityPosition = new Vector3();
  private readonly scratchBackgroundPosition: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly scratchCharacterPosition: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly scratchStagePosition: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly scratchCharacterBasePosition: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly scratchEuler: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly scratchTint: MutableColor4 = { r: 1, g: 1, b: 1, a: 1 };
  private readonly stageNodeKeys = new Set<number>([1, 3, 5, 7, 9]);
  private readonly sceneLayerCache = new Map<Scene, AdvSceneLayer>();
  private readonly postBeginOptions: {
    backgroundCacheKey: () => number | undefined;
    clearColor: number;
    clearAlpha: number;
    captureStage: boolean;
    stageCaptureScene: Scene;
    advBackEffects: AdvSceneLayer | null;
    filterBackground?: (target: WebGLRenderTarget) => void;
  };
  private readonly postFinishOptions: {
    timeSeconds: number;
    frameStamp?: number;
    foreground: AdvSceneLayer | null;
    commandEffects: AdvSceneLayer | null;
    uiEffects: AdvSceneLayer | null;
    filterStage?: (target: WebGLRenderTarget) => void;
    beforePostProcessing?: (target: WebGLRenderTarget) => void;
  } = { timeSeconds: 0, foreground: null, commandEffects: null, uiEffects: null };
  private adaptiveRenderQuality: AdaptiveRenderQuality;
  private readonly qualityConfig: AdvQualityConfig;
  private readonly cameraTweenVersions: Record<string, number> = {};
  private backgroundShake: Vec2 = { x: 0, y: 0 };
  private characterShake: Vec2 = { x: 0, y: 0 };
  private readonly commandShakeControllers = new Map<"background" | "character" | "still" | "talk", AbortController>();
  private cameraShake: Vec2 = { x: 0, y: 0 };
  private cameraShakeMode: "idle" | "playing" | "stopping" = "idle";
  private cameraShakeCycleElapsed = 0;
  private cameraShakeFadeElapsed = 0;
  private cameraShakeFadeSeconds = 0;
  private cameraShakeWeight = 0;
  private cameraShakeStrength = 0;
  private cameraShakeCycleSeconds = 1;
  private cameraShakeVibrato = 2;
  private cameraShakeRandomness = 60;
  private cameraShakePath: ReturnType<typeof createAdvDotweenShakePath> | null = null;
  private cameraShakeCycleStart: Vec2 = { x: 0, y: 0 };
  private cameraShakeWaitNextCycle = false;
  private cameraShakeFadeController: AbortController | null = null;
  private cameraShakeStopPromise: Promise<void> | null = null;
  private timelineCameraShake?: Omit<NonNullable<AdvStorySceneSeekSnapshot["cameraShake"]["timeline"]>, "age"> & {
    age: number;
  };
  private timelineCameraShakeCycle = -1;
  private commandPostEffect: unknown = null;
  private readonly commandVolumes = new Map<string, CommandVolumeState>();
  private stagePostEffect: UnknownRecord | null = null;
  private stageLightState: UnknownRecord | null = null;
  private characterLightingState: UnityCharacterLightingState = DEFAULT_UNITY_CHARACTER_LIGHTING;
  private stageMultiplyTextureVersion = 0;
  private stageMultiplyTextureUrl = "";
  private stageMultiplyTextureOptions: ThreeRendererMultiplyTextureOptions = {};
  private focusDataSettingsKey = "Settings-Default";
  private frameEpoch = 0;
  private pendingStageCapture: PendingStageCapture | null = null;
  private stageCaptureAlpha = 0;
  private stageCaptureGeneration = 0;
  private deterministicReplayActive = false;
  private contextLost = false;
  private softwareRendering = false;
  private contextRestoreGeneration = 0;
  private contextRestoreController: ContextRestoreController | null = null;
  private seekIndexCompilationActive = false;
  private contextRestoreWatchdog: ReturnType<typeof setTimeout> | undefined;

  /**
   * A restore whose model rebuild never settles would leave the controller
   * set forever; the character update loop breaks on it every frame, so every
   * character turns into a permanent static image while the rest of the scene
   * keeps rendering. Complete a stale restore so characters can recover.
   */
  private armContextRestoreWatchdog(controller: ContextRestoreController): void {
    this.clearContextRestoreWatchdog();
    this.contextRestoreWatchdog = setTimeout(() => {
      this.contextRestoreWatchdog = undefined;
      if (this.destroyed || this.contextRestoreController !== controller) return;
      console.error("[ThreeStoryScene] WebGL context restore did not complete; releasing the character gate");
      this.completeContextRestore(controller);
    }, 30_000);
  }

  private clearContextRestoreWatchdog(): void {
    if (this.contextRestoreWatchdog !== undefined) {
      clearTimeout(this.contextRestoreWatchdog);
      this.contextRestoreWatchdog = undefined;
    }
  }
  private contextRestoreRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly contextReadyWaiters = new Set<(ready: boolean) => void>();
  private readonly characterModelRecoveryStates = new Map<StoryCharacter, CharacterModelRecoveryState>();
  private readonly sceneUpdateFailureStates = new Map<string, SceneUpdateFailureState>();
  private renderFailureCount = 0;
  private renderRetryAtSeconds = 0;
  private destroyed = false;
  private transitionController = new AbortController();
  private sceneGeneration = 0;
  private stillGeneration = 0;
  private readonly stillOperations = new Map<string, number>();
  private stillOperationSerial = 0;
  private readonly lifecycleController = new AbortController();
  // Global monotonic allocation prevents an ABA race when teardown or a target
  // replacement clears the map while an older provider load is still resolving.
  private characterLoadSequence = 0;
  private readonly characterLoadTokens = new Map<string, number>();
  private episodeCharacterControllerCap: number | undefined;
  private readonly pendingCharacterCommands = new PendingCharacterCommands();
  private readonly context: StorySceneBackendContext;
  private readonly resources: StoryResourceResolver;
  private readonly textureCache: SharedTextureResourceCache<string, Texture>;
  private readonly episodeVideoRenderables = new Map<string, { readonly url: string; readonly release: () => void }>();
  private readonly episodeVideoRenderableLoads = new Map<
    string,
    Promise<{ readonly url: string; readonly release: () => void }>
  >();
  /** Resolver leases held by an in-flight preload or show operation. */
  private readonly pendingVideoSources = new Map<string, number>();
  private readonly characterProviders: readonly ThreeCharacterProvider[];
  private readonly characterModelDisposers = new WeakMap<ThreeStoryCharacterModel, () => Promise<void>>();
  private readonly disposedCharacterModels = new WeakSet<ThreeStoryCharacterModel>();
  private readonly pendingCharacterDisposals = new Set<Promise<void>>();
  private readonly staticPortraitFallback: boolean;
  private readonly colorGradingMode: AdvColorGradingPipelineMode;
  private readonly filmGrainMultiplier: number;
  private readonly resolveGrainPixelScale = (width: number): number => {
    const limit = this.runtime.resolutionBaseLengthMaxByQuality?.[this.runtime.baseQualityMode];
    if (limit === undefined) return 1;
    if (!(Number.isFinite(limit) && limit > 0 && Number.isFinite(width) && width > 0))
      throw new TypeError("Invalid grain resolution source");
    const scale = Math.fround(Math.min(Math.fround(limit / width), 1));
    return Math.max(1, Math.trunc(Math.fround(width * scale))) / width;
  };
  private detachHostAbort: () => void = () => undefined;
  private characterAlphaOperationSequence = 0;
  private readonly characterAlphaOperations = new Map<string, number>();
  private readonly characterPresentationHistory = new Map<string, AdvCharacterPresentationEvent[]>();
  private characterPriorityOrder: number[] = [4, 0, 3, 1, 2];
  private playbackSpeedRate = 1;
  private readonly playbackSpeedEvents: Array<{ readonly rate: number; readonly queuedAtSeconds: number }> = [];

  constructor(context: StorySceneBackendContext, options: ThreeStorySceneOptions = {}) {
    this.context = context;
    this.screenEffects = new StoryScreenEffects(
      context.signal,
      async (definition, signal) => {
        const contribution = context.rendererExtensions?.effects.find(
          (effect) => effect.effectType === definition.effectType,
        );
        if (!contribution) throw new Error(`Screen effect provider is unavailable: ${definition.effectType}`);
        const renderer = this.renderer;
        if (!renderer) throw new Error("The renderer is not ready for screen effects");
        const effect = await contribution.create(
          definition,
          {
            renderer: this.rendererId,
            rendererContext: this.createRendererContext(renderer, renderer.getContext() as WebGL2RenderingContext),
            runtime: this.runtime,
            state: this.state,
            resources: this.resources,
            signal,
            service: (key) => context.rendererExtensions?.service(key),
          },
          signal,
        );
        if (!isStoryScreenSpriteEffect(effect)) {
          await disposeVegaDisposable(effect);
          throw new TypeError("The effect provider does not expose screen sprites");
        }
        return effect;
      },
      () => this.syncScreenEffects(),
    );
    this.screenFilterProvider = context.rendererExtensions?.service(STORY_SCREEN_FILTER_PROVIDER);
    this.screenTransformChannels = Object.freeze([
      ...new Set([
        "x",
        "y",
        "scaleX",
        "scaleY",
        "rotation",
        "alpha",
        "brightness",
        "headAngle",
        "headPitch",
        "bodyAngle",
        "lookX",
        "lookY",
        "worldX",
        "worldY",
        "worldZ",
        "baseX",
        "baseY",
        "baseZ",
        "angle",
        "zoomRatio",
        "rotationX",
        "rotationY",
        "panOffsetX",
        "panOffsetY",
        ...(this.screenFilterProvider?.channels ?? []),
      ]),
    ]);
    this.rendererId = options.rendererId ?? VEGA_THREE_RENDERER_ID;
    this.backend = this.rendererId;
    this.profile = options.profile ?? "vega";
    this.runtime = mergeAdvRuntime(context.runtime);
    this.qualityConfig = new AdvQualityConfig(this.runtime.quality);
    this.adaptiveRenderQuality = new AdaptiveRenderQuality({
      enabled: this.runtime.adaptiveRenderScaleEnabled,
      initialScale: 1,
      minScale: finite(this.runtime.adaptiveRenderScaleMin, 0.72),
      maxScale: 1,
      targetFps: finite(this.runtime.targetFrameRate, 60),
    });
    this.state = context.state;
    if (options.frameRateLimit !== undefined) this.setFrameRateLimit(options.frameRateLimit);
    this.resources = context.resources;
    this.commandEffects = new UnityParticleEffectController({
      resources: this.resources,
      signal: this.lifecycleController.signal,
      onNaturalComplete: (key) => this.commandEffectStates.delete(key),
    });
    this.stageEffects = new UnityParticleEffectController({
      resources: this.resources,
      signal: this.lifecycleController.signal,
    });
    this.textureCache = textureCacheFor(this.resources);
    this.textureCache.configure(
      Math.max(8, Math.trunc(finite(this.runtime.textureCacheEntryMax, 48))),
      Math.max(0, finite(this.runtime.textureCacheMegabytes, 384)) * 1024 * 1024,
    );
    this.characterProviders = [...(context.characterProviders ?? [])] as unknown as readonly ThreeCharacterProvider[];
    this.staticPortraitFallback = options.staticPortraitFallback ?? true;
    this.colorGradingMode = options.colorGradingMode ?? "ldr";
    this.filmGrainMultiplier = options.filmGrainMultiplier ?? 0;
    const abortFromHost = () => this.lifecycleController.abort(context.signal.reason);
    if (context.signal.aborted) abortFromHost();
    else {
      context.signal.addEventListener("abort", abortFromHost, { once: true });
      this.detachHostAbort = () => context.signal.removeEventListener("abort", abortFromHost);
    }
    const initialCameraPosition = vec3(this.runtime.stage.initialCameraPosition, ZERO_VEC3);
    const initialCameraRotation = vec3(this.runtime.stage.initialCameraRotation, ZERO_VEC3);
    this.cameraState.baseX = initialCameraPosition.x;
    this.cameraState.baseY = initialCameraPosition.y;
    this.cameraState.baseZ = initialCameraPosition.z;
    this.cameraState.rotationX = -initialCameraRotation.x;
    this.cameraState.rotationY = initialCameraRotation.y;
    this.cameraState.angle = initialCameraRotation.z;
    this.postBeginOptions = {
      backgroundCacheKey: this.backgroundCacheKey,
      clearColor: 0x000000,
      clearAlpha: 0,
      captureStage: false,
      stageCaptureScene: this.backgroundCaptureScene,
      advBackEffects: null,
    };
    this.scene.name = "Unity ADV Scene";
    this.backgroundField.name = "AdvBackgroundField";
    this.backgroundCaptureScene.name = "Unity ADV AdvBack Capture Scene";
    this.backgroundCaptureField.name = "AdvBackgroundCaptureField";
    this.commandAdvBackScene.name = "Unity ADV Command AdvBack Effects";
    this.commandAdvFrontScene.name = "Unity ADV Command AdvFront Effects";
    this.commandUiScene.name = "Unity ADV Command UI Effects";
    this.characterField.name = "AdvCharacterField";
    this.foregroundField.name = "AdvForegroundField";
    this.scene.add(this.backgroundField, this.characterField, this.foregroundField);
    this.backgroundCaptureScene.add(this.backgroundCaptureField);
    this.backgroundField.visible = false;
    this.backgroundCaptureField.visible = false;
    // AdvBackgroundField/BaseRenderer is Unity's built-in 10x10 Plane at
    // local (0, 0, +1), rotated -90 degrees and scaled by five. Converting
    // Unity Z to Three puts the opaque black 50x50 backing plane at -1,
    // immediately behind the stage sprite. ScreenCaptureRenderPass redraws
    // this renderer together with the sprite because both are on AdvBack.
    for (const [mesh, field] of [
      [this.backgroundBaseMesh, this.backgroundField],
      [this.backgroundCaptureBaseMesh, this.backgroundCaptureField],
    ] as const) {
      mesh.name = "AdvBackgroundBaseRenderer";
      mesh.position.set(0, 0, -1);
      mesh.scale.setScalar(50);
      mesh.renderOrder = 0;
      field.add(mesh);
    }
    this.camera.matrixAutoUpdate = true;
  }

  async setup(mount: HTMLElement): Promise<void> {
    if (this.renderer) return;
    if (this.destroyed) throw sceneAbortError("A destroyed story scene cannot be set up again");
    this.mount = mount;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", {
      alpha: true,
      // Offscreen character buffers select their own capability-probed MSAA.
      antialias: false,
      depth: true,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
      stencil: false,
    });
    if (!context) throw new Error("The Three story player requires WebGL2");
    const driver = context.getExtension("WEBGL_debug_renderer_info");
    this.softwareRendering = /SwiftShader|llvmpipe|softpipe|Microsoft Basic Render/iu.test(
      String(context.getParameter(driver?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER)),
    );
    const fieldTargetFormat = detectAdvFieldTargetFormat(context);
    canvas.dataset.advFieldTargetFormat = fieldTargetFormat.precision;
    this.renderer = new WebGLRenderer({ canvas, context, antialias: false, alpha: true });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.autoClear = false;
    canvas.className = "adv-story-canvas adv-story-canvas-three";
    Object.assign(canvas.style, { display: "block", width: "100%", height: "100%", background: "black" });
    canvas.addEventListener("webglcontextlost", this.handleContextLost, false);
    canvas.addEventListener("webglcontextrestored", this.handleContextRestored, false);
    mount.appendChild(canvas);
    this.pipeline = new AdvPostPipeline(this.renderer, {
      finalPostFxaaEnabled: this.qualityConfig.isCameraAntiAliasingEnabled(),
      fieldTargetFormat,
      fieldTargetSamples: this.qualityConfig.isCameraAntiAliasingEnabled()
        ? detectAdvFieldTargetSamples(context, fieldTargetFormat)
        : 0,
      colorGradingMode: this.colorGradingMode,
      filmGrainMultiplier: this.filmGrainMultiplier,
      resolveGrainPixelScale: this.resolveGrainPixelScale,
      resolvePostTexture: (reference, usage) =>
        this.context.rendererExtensions?.service(THREE_POST_TEXTURE_RESOLVER)?.resolve(reference, usage) ?? null,
    });
    this.overlay = new StoryDomOverlay(
      mount,
      this.renderer,
      (source, signal) => this.acquireTexture(source, signal),
      this.context.rendererExtensions?.service(STORY_FRAME_LAYOUT_PROVIDER),
      {
        onVideoResidencyReleased: (source) => this.releaseEpisodeVideoRenderable(source),
        postCamera: this.runtime.screenCamera,
        colorGradingMode: this.colorGradingMode,
        filmGrainMultiplier: this.filmGrainMultiplier,
        resolveGrainPixelScale: this.resolveGrainPixelScale,
        resolvePostTexture: (reference, usage) =>
          this.context.rendererExtensions?.service(THREE_POST_TEXTURE_RESOLVER)?.resolve(reference, usage) ?? null,
      },
    );
    this.overlay.canvasPass.setStillSpeed(this.playbackSpeedRate);
    this.ruleTransitionPass = new AdvRuleTransitionPass(this.renderer);
    // Always observe: fullscreen, rotation, and mobile browser chrome
    // changes resize the mount. Without this the WebGL canvas keeps its
    // pre-change dimensions and renders a black surface on Android.
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(mount);
    this.resize();
    this.previousFrameTime = performance.now();
    this.targetFrameClock.reset();
    this.settleContextReadyWaiters(true);
    this.animationFrame = requestAnimationFrame(this.onAnimationFrame);
  }

  private rendererResourcePreparationContext(
    story: AdvStory,
    signal: AbortSignal,
  ): StoryRendererResourcePreparationContext {
    return {
      renderer: this.rendererId,
      story,
      runtime: this.runtime,
      state: this.state,
      resources: this.resources,
      signal,
      service: (key) => this.context.rendererExtensions?.service(key),
    };
  }

  private storyRendererEffects(story: AdvStory): readonly {
    readonly contribution: StoryRendererEffectContribution;
    readonly definition: Readonly<Record<string, unknown>>;
  }[] {
    const effects: Array<{
      readonly contribution: StoryRendererEffectContribution;
      readonly definition: Readonly<Record<string, unknown>>;
    }> = [];
    for (const command of iterateAdvCommands(story.commands ?? [])) {
      const effect = command.effect;
      if (!effect) continue;
      const contribution = this.effectContribution(effect);
      if (!contribution) continue;
      effects.push({
        contribution,
        definition:
          effect.runtime && typeof effect.runtime === "object"
            ? effect.runtime
            : (effect as Readonly<Record<string, unknown>>),
      });
    }
    return effects;
  }

  async prepareStoryResources(story: AdvStory, signal: AbortSignal = this.lifecycleController.signal): Promise<void> {
    if (signal.aborted) throw signal.reason;
    await this.context.rendererExtensions
      ?.service(THREE_POST_TEXTURE_RESOLVER)
      ?.preload?.(storyPostTextureRequests(story), signal);
    const effects = this.storyRendererEffects(story);
    const contributions = [...new Set(effects.map(({ contribution }) => contribution))];
    const context = this.rendererResourcePreparationContext(story, signal);
    await Promise.all(contributions.map((contribution) => contribution.prepareStoryResources?.(context)));
    if (signal.aborted) throw signal.reason;
  }

  async enumerateStoryResources(
    story: AdvStory,
    signal: AbortSignal = this.lifecycleController.signal,
  ): Promise<readonly StoryResourceDeclaration[]> {
    if (signal.aborted) throw signal.reason;
    const context = this.rendererResourcePreparationContext(story, signal);
    const groups = await Promise.all(
      this.storyRendererEffects(story).map(async ({ contribution, definition }) => {
        if (!contribution.enumerateEffectResources) return [] as const;
        const resources = await contribution.enumerateEffectResources(definition, context);
        return normalizeStoryResourceDeclarations(resources, `renderer effect ${contribution.id}`);
      }),
    );
    if (signal.aborted) throw signal.reason;
    return Object.freeze(groups.flat());
  }

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    if (this.destroyed) return;
    this.contextLost = true;
    this.contextRestoreGeneration += 1;
    this.discardAllSpeculativeCharacters("WebGL context lost");
    this.cancelContextRestoreRetry();
    this.cancelContextRestore();
    this.cancelAllCharacterModelRecoveries();
    this.sceneUpdateFailureStates.clear();
    this.renderFailureCount = 0;
    this.renderRetryAtSeconds = 0;
    this.pipeline?.abortFrame();
    this.targetFrameClock.reset();
  };

  private readonly handleContextRestored = (): void => {
    this.beginContextRestore(1);
  };

  private beginContextRestore(attempt: number): void {
    const renderer = this.renderer;
    if (this.destroyed || !renderer) return;
    this.cancelContextRestoreRetry();
    const generation = ++this.contextRestoreGeneration;
    this.contextLost = true;
    this.cancelContextRestore();
    this.cancelAllCharacterModelRecoveries();
    const controller = new AbortController();
    const restoreController: ContextRestoreController = {
      controller,
      detach: this.bindControllerToSignal(controller, this.lifecycleController.signal),
    };
    this.contextRestoreController = restoreController;
    this.armContextRestoreWatchdog(restoreController);
    void (async () => {
      let ownedItems: readonly StoryCharacter[] = [];
      let failures: readonly CharacterGraphicsRestoreFailure[] = [];
      let infrastructureError: unknown = null;
      try {
        ownedItems = await this.releaseInvalidCharacterGraphics();
        this.renderFailureCount = 0;
        this.renderRetryAtSeconds = 0;
        this.previousFrameTime = performance.now();
        this.targetFrameClock.reset();
        // The framebuffer and shared shader context are usable again. Resume
        // healthy scene layers immediately while character GPU resources rebuild
        // independently; one slow model must not blank the entire story surface.
        this.contextLost = false;
        this.resize();
        this.syncPostPipeline();
        failures = await this.restoreCharacterGraphics(generation, ownedItems, controller.signal);
      } catch (error) {
        if (!controller.signal.aborted) {
          this.contextLost = true;
          infrastructureError = error;
          console.error(`[ThreeStoryScene] WebGL context restore failed (attempt ${attempt}); retrying`, error);
        }
      } finally {
        const current =
          !this.destroyed &&
          !controller.signal.aborted &&
          generation === this.contextRestoreGeneration &&
          this.contextRestoreController === restoreController;
        this.completeContextRestore(restoreController);
        if (!current) return;
        if (infrastructureError) {
          this.scheduleContextRestoreRetry(attempt + 1);
          return;
        }
        this.contextLost = false;
        this.previousFrameTime = performance.now();
        this.targetFrameClock.reset();
        const now = this.monotonicSeconds();
        for (const failure of failures) {
          if (!this.ownsCharacterController(failure.item)) continue;
          this.requestCharacterModelRecovery(failure.item, failure.error, now, true);
        }
        this.settleContextReadyWaiters(true);
      }
    })();
  }

  private isRenderableContextReady(): boolean {
    const renderer = this.renderer;
    return Boolean(
      renderer &&
      !this.destroyed &&
      !this.contextLost &&
      !this.contextRestoreController &&
      !renderer.getContext().isContextLost(),
    );
  }

  private isRenderableContextGenerationCurrent(generation: number): boolean {
    return generation === this.contextRestoreGeneration && this.isRenderableContextReady();
  }

  private waitForRenderableContext(signal: AbortSignal): Promise<boolean> {
    if (this.isRenderableContextReady()) return Promise.resolve(true);
    if (this.destroyed || signal.aborted) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ready: boolean): void => {
        if (settled) return;
        settled = true;
        this.contextReadyWaiters.delete(finish);
        signal.removeEventListener("abort", abort);
        resolve(ready && this.isRenderableContextReady());
      };
      const abort = (): void => finish(false);
      this.contextReadyWaiters.add(finish);
      signal.addEventListener("abort", abort, { once: true });
      // Avoid missing a restore that completed between the initial check and
      // waiter registration in this same task turn.
      if (signal.aborted) abort();
      else if (this.isRenderableContextReady()) finish(true);
    });
  }

  private settleContextReadyWaiters(ready: boolean): void {
    for (const settle of [...this.contextReadyWaiters]) settle(ready);
  }

  private scheduleContextRestoreRetry(attempt: number): void {
    if (this.destroyed) return;
    this.cancelContextRestoreRetry();
    const delayMilliseconds = Math.min(4000, 125 * 2 ** Math.min(5, Math.max(0, attempt - 2)));
    this.contextRestoreRetryTimer = setTimeout(() => {
      this.contextRestoreRetryTimer = null;
      if (!this.destroyed && this.contextLost) this.beginContextRestore(attempt);
    }, delayMilliseconds);
  }

  private cancelContextRestoreRetry(): void {
    if (this.contextRestoreRetryTimer == null) return;
    clearTimeout(this.contextRestoreRetryTimer);
    this.contextRestoreRetryTimer = null;
  }

  private cancelContextRestore(): void {
    const active = this.contextRestoreController;
    if (!active) return;
    this.contextRestoreController = null;
    active.detach();
    active.controller.abort();
  }

  private completeContextRestore(active: ContextRestoreController): void {
    this.clearContextRestoreWatchdog();
    active.detach();
    if (this.contextRestoreController === active) this.contextRestoreController = null;
  }

  private async releaseInvalidCharacterGraphics(): Promise<StoryCharacter[]> {
    const ownedItems = new Set<StoryCharacter>(this.cachedCharacterControllers.values());
    for (const item of this.characterItems.values()) ownedItems.add(item);
    for (const { item } of this.stagedCharacterItems.values()) ownedItems.add(item);
    // Release all owners before any replacement acquires context-keyed GPU
    // resources. Hidden and
    // staged TargetName+Asset controllers keep their logical state: native Out
    // unregisters only the renderer entry, while the Web staging layer bridges
    // the browser-only asynchronous resource window before Show can commit.
    await Promise.all([...ownedItems].map((item) => this.releaseCharacterModelSafely(item, "WebGL context restore")));
    return [...ownedItems];
  }

  private releaseCharacterModelSafely(item: StoryCharacter, reason: string): Promise<void> {
    return this.disposeCharacterModelSafely(item.model, reason, item.target);
  }

  private disposeCharacterModelSafely(
    model: ThreeStoryCharacterModel,
    reason: string,
    target = model.modelUrl,
  ): Promise<void> {
    if (this.disposedCharacterModels.has(model)) return Promise.resolve();
    this.disposedCharacterModels.add(model);
    const providerDisposer = this.characterModelDisposers.get(model);
    this.characterModelDisposers.delete(model);
    let operation: Promise<void>;
    try {
      if (providerDisposer) {
        operation = Promise.resolve(providerDisposer());
      } else {
        operation = Promise.resolve(model.release());
      }
    } catch (error) {
      console.warn(`[ThreeStoryScene] character ${target} release failed during ${reason}`, error);
      return Promise.resolve();
    }
    const settled = operation.catch((error: unknown) => {
      console.warn(`[ThreeStoryScene] character ${target} async disposal failed during ${reason}`, error);
    });
    this.pendingCharacterDisposals.add(settled);
    void settled.finally(() => this.pendingCharacterDisposals.delete(settled));
    return settled;
  }

  private async restoreCharacterGraphics(
    generation: number,
    ownedItems: readonly StoryCharacter[],
    signal: AbortSignal,
  ): Promise<readonly CharacterGraphicsRestoreFailure[]> {
    const failures: CharacterGraphicsRestoreFailure[] = [];
    await Promise.all(
      ownedItems.map(async (item) => {
        let replacement: ThreeStoryCharacterModel | null = null;
        const expectedModel = item.model;
        // WebGL restores the context object, not its user-created textures,
        // programs, VAOs or provider-owned renderer objects.
        try {
          replacement = await this.createCharacterModel(item.target, item.entry, signal);
          if (!replacement) throw new Error(`Unable to restore character model ${item.target}`);
          if (
            this.destroyed ||
            signal.aborted ||
            generation !== this.contextRestoreGeneration ||
            !this.ownsCharacterController(item) ||
            item.model !== expectedModel
          ) {
            this.disposeCharacterModelSafely(replacement, "stale context restore", item.target);
            return;
          }
          await this.prepareReplacementCharacterModel(item, replacement, signal);
          if (
            this.destroyed ||
            signal.aborted ||
            generation !== this.contextRestoreGeneration ||
            !this.ownsCharacterController(item) ||
            item.model !== expectedModel
          ) {
            this.disposeCharacterModelSafely(replacement, "stale context restore preparation", item.target);
            return;
          }

          item.model = replacement;
          item.model.setClockSuspended?.(this.authoredClockHeld());
          this.placementCache.delete(item);
          replacement = null;
          item.updateFailureCount = 0;
          item.updateRetryAtSeconds = 0;
          item.stalledUpdateCount = 0;
          item.drawFailureCount = 0;
          item.drawRetryAtSeconds = 0;
          item.stalledDrawCount = 0;
        } catch (error) {
          if (replacement) {
            this.disposeCharacterModelSafely(replacement, "failed context restore", item.target);
          }
          if (!signal.aborted && generation === this.contextRestoreGeneration) failures.push({ item, error });
        }
      }),
    );
    return failures;
  }

  private async prepareReplacementCharacterModel(
    item: StoryCharacter,
    replacement: ThreeStoryCharacterModel,
    signal: AbortSignal,
  ): Promise<void> {
    await this.configureModelMultiplyTexture(replacement, this.stageMultiplyTextureVersion);
    if (signal.aborted) throw sceneAbortError(`Character ${item.target} recovery was aborted`);
    await Promise.all([
      ...[...item.warmedMotionNames].map((name) => replacement.prepareMotion(name)),
      ...[...item.warmedExpressionNames].map((name) => replacement.prepareExpression(name)),
    ]);
    if (signal.aborted) {
      throw sceneAbortError(`Character ${item.target} recovery was aborted`);
    }
    const desiredChannels = (): { motionName: string; expressionName: string; loopNames: string[] } => {
      const presentation = this.characterPresentationHistory.get(item.target) || [];
      const latestMotion = [...presentation].reverse().find((event) => event.kind === "motion")?.name;
      const latestExpression = [...presentation].reverse().find((event) => event.kind === "expression")?.name;
      return {
        motionName: firstString(
          item.currentMotionName,
          latestMotion,
          item.entry.profile?.defaultMotionName,
          record(item.entry.runtime).defaultMotionName,
        ),
        expressionName: firstString(
          item.activeExpressionName,
          latestExpression,
          item.entry.profile?.defaultExpressionName,
          record(item.entry.runtime).defaultExpressionName,
        ),
        loopNames: [
          ...new Set([
            ...(item.parameterLoopTimeline?.events.flatMap((event) =>
              event.kind === "loop" && event.name ? [event.name] : [],
            ) ?? []),
            ...(item.parameterLoopName ? [item.parameterLoopName] : []),
          ]),
        ],
      };
    };
    let prepared = desiredChannels();
    for (let pass = 0; pass < CHARACTER_MODEL_RECOVERY_PREPARE_MAX_PASSES; pass += 1) {
      await Promise.all([
        prepared.motionName ? replacement.prepareMotion(prepared.motionName) : Promise.resolve(false),
        prepared.expressionName ? replacement.prepareExpression(prepared.expressionName) : Promise.resolve(false),
        ...prepared.loopNames.map((name) => replacement.prepareMotion(name)),
      ]);
      if (signal.aborted) throw sceneAbortError(`Character ${item.target} recovery was aborted`);
      const latest = desiredChannels();
      const stable =
        latest.motionName === prepared.motionName &&
        latest.expressionName === prepared.expressionName &&
        latest.loopNames.length === prepared.loopNames.length &&
        latest.loopNames.every((name, i) => name === prepared.loopNames[i]);
      prepared = latest;
      if (!stable) continue;

      // Prepared channel resources make this commit synchronous. New commands
      // can replace intent while loading, so sample the latest plain timeline
      // only after the final await; never query the failed provider's Core.
      replacement.setMotionSpeed(this.playbackSpeedRate);
      replacement.setPaused(item.paused);
      if (prepared.motionName) replacement.playMotion(prepared.motionName, item.currentMotionFadeInSeconds ?? 0);
      replacement.setEyeBlinkStopped?.(item.eyeBlinkStopped, 0);
      if (prepared.expressionName)
        replacement.playExpression(prepared.expressionName, item.activeExpressionFadeInSeconds ?? 0);
      if (item.parameterLoopTimeline && replacement.restoreParameterLoopTimeline) {
        const projection = replacement.restoreParameterLoopTimeline(
          this.captureParameterLoopTimeline(item.parameterLoopTimeline),
        );
        if (projection && typeof projection.then === "function") {
          // The replacement is still private. Re-enter preparation rather than
          // installing a model whose deferred projection could overwrite a
          // command issued after this attempt.
          await projection;
          if (signal.aborted) throw sceneAbortError(`Character ${item.target} recovery was aborted`);
          prepared = desiredChannels();
          continue;
        }
      } else if (item.parameterLoopName) replacement.playParameterLoopMotion?.(item.parameterLoopName, 0);
      replacement.primeInitialFrame(this.characterParameterFrame(item, replacement));
      return;
    }
    throw new Error(`Character ${item.target} recovery presentation did not settle`);
  }

  async destroy(options: { releaseTextures?: boolean } = {}): Promise<void> {
    if (this.destroyed) {
      // Natural story completion tears the scene down with retention enabled;
      // a later route unmount must still be able to upgrade that decision.
      if (options.releaseTextures !== false) {
        if (this.resources) this.textureCache.disposeAllWhenIdle();
        else this.textureCache.disposeWhenIdle(this.textureCacheKeys);
        this.textureCacheKeys.clear();
      }
      await Promise.all([...this.pendingCharacterDisposals]);
      await Promise.all([...this.pendingRendererEffectOperations]);
      return;
    }
    this.destroyed = true;
    this.detachHostAbort();
    this.detachHostAbort = () => undefined;
    this.settleContextReadyWaiters(false);
    this.sceneGeneration += 1;
    this.resetShakeState();
    this.cancelContextRestoreRetry();
    this.cancelContextRestore();
    this.cancelAllCharacterModelRecoveries();
    this.sceneUpdateFailureStates.clear();
    this.lifecycleController.abort();
    for (const layer of this.timelineMedia.values()) layer.close();
    this.snapshotRestoreOwner?.abort();
    this.snapshotRestoreOwner = null;
    this.animationClock.dispose();
    this.cancelPendingStageCapture(true);
    this.characterLoadTokens.clear();
    cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.cancelBackgroundBlurTween();
    this.clearCharacters();
    const pendingParticleCreations = Promise.all([
      this.commandEffects.waitForPending(),
      this.stageEffects.waitForPending(),
    ]);
    this.commandEffects.dispose();
    this.stageEffects.dispose();
    this.stopRendererExtensionEffects("scene destroy");
    this.screenEffects.dispose();
    this.screenSprites?.dispose();
    this.screenSprites = undefined;
    this.commandEffectStates.clear();
    this.backgroundMesh?.material.dispose();
    this.backgroundMesh = null;
    this.backgroundSnapshot.clear();
    this.backgroundCaptureMesh?.removeFromParent();
    this.backgroundCaptureMesh?.material.dispose();
    this.backgroundCaptureMesh = null;
    this.backgroundTextureLease?.release();
    this.backgroundTextureLease = null;
    this.backgroundBaseMaterial.dispose();
    this.backgroundCaptureBaseMaterial.dispose();
    this.backgroundGeometry.dispose();
    // Character providers and renderer extensions are allowed to release
    // GPU-owned resources asynchronously. Drain all work initiated by the
    // teardown before disposing the pipeline or losing the context; the final
    // drain below still covers late races that resolve after this boundary.
    await Promise.all([
      pendingParticleCreations,
      Promise.all([...this.pendingCharacterDisposals]),
      Promise.all([...this.pendingRendererEffectOperations]),
    ]);
    this.pipeline?.dispose();
    this.screenFilterRunner?.dispose();
    this.screenFilterRunner = undefined;
    for (const entry of this.screenFilters.values()) entry.controller.dispose();
    this.screenFilters.clear();
    this.adjustments.clear();
    this.pipeline = null;
    this.clearRuleTransition();
    this.ruleTransitionPass?.dispose();
    this.ruleTransitionPass = null;
    this.overlay?.destroy();
    this.overlay = null;
    this.releaseEpisodeVideoRenderables();
    const renderer = this.renderer;
    const canvas = renderer?.domElement;
    canvas?.removeEventListener("webglcontextlost", this.handleContextLost, false);
    canvas?.removeEventListener("webglcontextrestored", this.handleContextRestored, false);
    renderer?.dispose();
    // Story surfaces are never reused after destroy. Explicitly release the
    // browser context so repeated backward seeks cannot accumulate inactive
    // WebGL contexts until the browser's global limit is reached.
    renderer?.forceContextLoss();
    this.renderer = null;
    canvas?.remove();
    this.mount = null;
    if (options.releaseTextures !== false) {
      // A host resolver is the texture-cache lifetime boundary. Successive
      // scenes created for restart/seek share it, so the final owner must also
      // release preload-only entries recorded by an earlier retained scene.
      if (this.resources) this.textureCache.disposeAllWhenIdle();
      else this.textureCache.disposeWhenIdle(this.textureCacheKeys);
      this.textureCacheKeys.clear();
    }
    await Promise.all([...this.pendingCharacterDisposals]);
    await Promise.all([...this.pendingRendererEffectOperations]);
  }

  detachState(state: AdvPlayerState): void {
    this.state = state;
  }

  resize(): void {
    if (!this.mount || !this.renderer || !this.pipeline) return;
    // CSS rotation changes getBoundingClientRect() to the transformed AABB.
    // Rendering must follow the mount's untransformed layout box instead.
    const surfaceWidth = Math.max(1, Math.round(this.mount.clientWidth || 1));
    const surfaceHeight = Math.max(1, Math.round(this.mount.clientHeight || surfaceWidth / (13 / 6)));
    const displayPortrait =
      globalThis.matchMedia?.("(orientation: portrait)").matches ??
      (globalThis.innerHeight || surfaceHeight) > (globalThis.innerWidth || surfaceWidth);
    const targetAspect = this.videoCaptureSize
      ? this.videoCaptureSize.width / this.videoCaptureSize.height
      : unityAdvOrientedTargetAspect(
          displayPortrait,
          surfaceWidth,
          surfaceHeight,
          finite(this.runtime.layout.designViewportAspect, 16 / 9),
          finite(this.runtime.layout.portraitTargetAspect, 16 / 9),
          positiveFinite(this.runtime.layout.landscapeTargetAspect),
        );
    const captureWidthRatio = targetAspect / (surfaceWidth / surfaceHeight);
    const viewport =
      this.videoCaptureSize && captureWidthRatio < 1
        ? { x: (1 - captureWidthRatio) / 2, y: 0, width: captureWidthRatio, height: 1 }
        : createUnityAdvViewport(surfaceWidth, surfaceHeight, targetAspect);
    const x = viewport.x * surfaceWidth;
    const y = viewport.y * surfaceHeight;
    const width = Math.max(1, viewport.width * surfaceWidth);
    const height = Math.max(1, viewport.height * surfaceHeight);
    const requestedDpr = this.videoCaptureSize
      ? Math.max(this.videoCaptureSize.width / width, this.videoCaptureSize.height / height)
      : Math.min(
          Math.max(1, globalThis.devicePixelRatio || 1) *
            clamp(this.runtime.rendererResolutionScale, 0.5, 2) *
            this.adaptiveRenderQuality.scale,
          Math.max(1, finite(this.runtime.rendererResolutionMax, 3)),
        );
    const pixelCountMax = Math.max(1, finite(this.runtime.rendererPixelCountMax, 10_000_000));
    const pixelLimitedDpr = Math.sqrt(pixelCountMax / Math.max(1, width * height));
    // Software rasterization is fill-rate bound. Leave offline output and fixed-size captures alone.
    const adaptiveSoftware = this.softwareRendering && this.adaptiveRenderQuality.enabled && !this.videoCaptureSize;
    const limit = adaptiveSoftware
      ? Math.min(pixelLimitedDpr, Math.sqrt((1280 * 720) / (width * height)) * this.adaptiveRenderQuality.scale)
      : pixelLimitedDpr;
    const dpr = Math.max(adaptiveSoftware ? 0.25 : 0.5, Math.min(requestedDpr, limit));
    const previousFramebufferWidth = this.pipeline.framebufferWidth;
    const previousFramebufferHeight = this.pipeline.framebufferHeight;
    const previousCameraAspect = this.camera.aspect;
    const maximum = Math.max(1, this.renderer.capabilities.maxTextureSize);
    const effectiveDpr = Math.min(dpr, maximum / width, maximum / height);
    this.renderer.setPixelRatio(effectiveDpr);
    this.renderer.setSize(width, height, false);
    this.renderer.getDrawingBufferSize(this.measuredDrawingBuffer);
    const physical = Object.freeze({ width: this.measuredDrawingBuffer.x, height: this.measuredDrawingBuffer.y });
    if (
      ![physical.width, physical.height].every((value) => Number.isSafeInteger(value) && value > 0 && value <= maximum)
    )
      throw new Error("Story renderer has no usable measured drawing buffer");
    this.physicalViewport = Object.freeze({
      css: Object.freeze({ x, y, width, height }),
      physical,
      cssToPhysical: Object.freeze({ x: physical.width / width, y: physical.height / height }),
      selectedPixelRatio: dpr,
      effectivePixelRatio: effectiveDpr,
      hardwareOverride: effectiveDpr < dpr,
    });
    Object.assign(this.renderer.domElement.style, {
      position: "absolute",
      left: `${x}px`,
      top: `${y}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    this.pipeline.setSpatialUpscaling(this.spatialConfiguration, physical);
    const world = spatialInputSize(physical.width, physical.height, this.spatialConfiguration.factor);
    this.pipeline.setSize(width, height, effectiveDpr / this.spatialConfiguration.factor, world);
    this.overlay?.setViewport(x, y, width, height, physical);
    this.camera.aspect = physical.width / physical.height;
    this.camera.updateProjectionMatrix();
    const physicalAspectChanged =
      this.clockMode === "owned"
        ? Math.fround(previousCameraAspect) !== Math.fround(this.camera.aspect)
        : Math.abs(previousCameraAspect - this.camera.aspect) > 0.000001;
    const bufferChanged =
      previousFramebufferWidth !== this.pipeline.framebufferWidth ||
      previousFramebufferHeight !== this.pipeline.framebufferHeight;
    if (physicalAspectChanged || (this.clockMode === "legacy-wall" && bufferChanged)) {
      this.pipeline.resetTemporalHistory();
      this.overlay?.canvasPass.resetTemporalHistory();
    }
    Object.assign(this.state.viewport, {
      x,
      y,
      width,
      height,
      surfaceWidth,
      surfaceHeight,
    });
    this.heldRenderPending = true;
  }

  reservePreloadedTextures(count: number): void {
    this.textureCache.configure(
      Math.max(8, Math.trunc(finite(this.runtime.textureCacheEntryMax, 48)), Math.trunc(finite(count))),
      Math.max(0, finite(this.runtime.textureCacheMegabytes, 384)) * 1024 * 1024,
    );
  }

  get textureCacheStats(): SharedTextureCacheStats {
    return this.textureCache.stats;
  }

  async preloadTexture(url: string, signal?: AbortSignal): Promise<Texture> {
    // Episode preload warms the GPU cache briefly, but never becomes an
    // episode-wide active owner. Backgrounds, stills and transitions acquire
    // their own active leases and therefore survive warm-entry eviction.
    const lease = await this.acquireTexture(url, signal, "warm");
    try {
      await this.uploadPreloadedTexture(lease.value, signal);
      return lease.value;
    } finally {
      lease.release();
    }
  }

  async preloadVideo(url: string, signal?: AbortSignal): Promise<void> {
    const overlay = this.overlay;
    if (!overlay) throw sceneAbortError("Video preload overlay is unavailable");
    this.retainPendingVideoSource(url);
    try {
      const renderable = await this.resolveEpisodeVideoRenderable(url, signal);
      await overlay.preloadVideo(url, renderable.url, signal);
    } finally {
      this.releasePendingVideoSource(url);
    }
  }

  async preloadResource(url: string, signal?: AbortSignal): Promise<boolean> {
    if (!this.resources?.canLoad(url)) return false;
    if (this.resources.loadSharedBytes) {
      await this.resources.loadSharedBytes(url, signal);
    } else {
      await this.resources.load(url, signal);
    }
    return true;
  }

  async preloadCharacter(request: StoryCharacterPreloadRequest, signal?: AbortSignal): Promise<boolean> {
    if (this.seekIndexCompilationActive) return false;
    const cmd = request.command;
    const target = firstString(cmd.targetName, cmd.targets?.[0]?.target, cmd.characterKey);
    const entry = cmd.characterModel as StoryCharacterEntry | undefined;
    if (!target || !entry) return false;
    const identity = firstString(record(cmd).controllerIdentity, `${target}\u0000${Number(cmd.targetAssetIndex) || 0}`);
    const episodeControllerCount = Math.floor(finite(request.episodeControllerCount, 0));
    if (episodeControllerCount > 0) this.episodeCharacterControllerCap = episodeControllerCount;
    // CharacterIn synchronously registers its pending ownership before its
    // first await. Do not start a competing speculative construction in the
    // small interval between the loader pump and the command-owned load.
    for (const pending of this.pendingCharacterPlacements.values()) {
      if (pending.identity === identity) return false;
    }
    if (this.cachedCharacterControllers.has(identity)) return true;
    const active = this.characterPreloads.get(identity);
    if (active) {
      return Boolean(await active.promise);
    }
    // Overflow is handled on demand at In. Waiting for an idle controller
    // here would block the episode preload pump behind visible owners.
    const cacheCap = this.characterCacheLimit();
    if (this.cachedCharacterControllers.size + this.characterPreloads.size >= cacheCap) {
      this.trimIdleResidentControllers(identity);
      if (this.cachedCharacterControllers.size + this.characterPreloads.size >= cacheCap) {
        console.info("[ThreeStoryScene] character preload deferred at capacity:", identity);
        return true;
      }
    }
    for (const pending of this.pendingCharacterPlacements.values()) {
      if (pending.identity === identity) return false;
    }

    const controller = new AbortController();
    const detachLifecycle = this.bindControllerToSignal(controller, this.lifecycleController.signal);
    const detachCaller = this.bindControllerToSignal(controller, signal);
    const detach = () => {
      detachCaller();
      detachLifecycle();
    };
    const promise = this.createPreloadedCharacter(
      cmd,
      target,
      identity,
      request.positionType,
      request.motions,
      request.expressions,
      controller.signal,
    ).finally(() => {
      detach();
      if (this.characterPreloads.get(identity) === state) {
        this.characterPreloads.delete(identity);
      }
      this.trimIdleResidentControllers(identity);
    });
    const state: CharacterPreloadState = {
      controller,
      detach,
      promise,
      commandIndex: Math.max(0, Math.floor(finite(request.commandIndex))),
    };
    this.characterPreloads.set(identity, state);
    return Boolean(await promise);
  }

  advanceCharacterPreload(_commandIndex: number, _retainBehindCommands: number): readonly string[] {
    // Only lifecycle losses require a preload repair. Capacity evictions stay
    // deferred until In; feeding them back to the loader would cycle the LRU.
    const discarded = [...this.discardedCharacterPreloadIdentities];
    this.discardedCharacterPreloadIdentities.clear();
    return discarded;
  }

  async loadTexture(url: string, signal?: AbortSignal): Promise<Texture> {
    if (!url) throw new Error("Cannot load an empty ADV texture URL");
    this.textureCacheKeys.add(url);
    return this.withTextureRequestSignal(signal, (requestSignal) => this.textureCache.warm(url, requestSignal));
  }

  private acquireTexture(
    url: string,
    signal?: AbortSignal,
    kind: "active" | "warm" = "active",
  ): Promise<SharedTextureLease<Texture>> {
    if (!url) return Promise.reject(new Error("Cannot load an empty ADV texture URL"));
    this.textureCacheKeys.add(url);
    const resource = this.withTextureRequestSignal(signal, (requestSignal) =>
      this.textureCache.acquire(url, requestSignal, kind),
    );
    return kind === "active" && this.frameCaptureContext ? this.frameCaptureContext.hold(resource) : resource;
  }

  private async uploadPreloadedTexture(texture: Texture, signal?: AbortSignal): Promise<void> {
    const requestSignal = signal ?? this.lifecycleController.signal;
    if (!(await this.waitForRenderableContext(requestSignal))) {
      throw sceneAbortError("Texture preload was aborted");
    }
    if (requestSignal.aborted) throw sceneAbortError("Texture preload was aborted");
    const renderer = this.renderer;
    if (!renderer || this.destroyed) {
      throw sceneAbortError("Texture preload renderer is unavailable");
    }
    // Character providers share this context and may upload textures between
    // frames. Reconcile Three's cached bindings and pixel-store state before
    // the explicit upload, just as the render passes do before drawing.
    renderer.resetState();
    renderer.initTexture(texture);
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== "function" || typeof gl.clientWaitSync !== "function") {
      return;
    }
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    try {
      while (!requestSignal.aborted && !this.destroyed) {
        const status = gl.clientWaitSync(fence, 0, 0);
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
          return;
        }
        if (status === gl.WAIT_FAILED) {
          throw new Error("Texture preload GPU fence failed");
        }
        await nextPreloadPoll(requestSignal);
      }
      throw sceneAbortError("Texture preload was aborted");
    } finally {
      gl.deleteSync(fence);
    }
  }

  private async resolveEpisodeVideoRenderable(
    source: string,
    signal?: AbortSignal,
  ): Promise<{ readonly url: string; readonly release: () => void }> {
    const resident = this.episodeVideoRenderables.get(source);
    if (resident) {
      return waitForScenePromise(Promise.resolve(resident), signal, "Video preload was aborted");
    }
    const pending = this.episodeVideoRenderableLoads.get(source);
    if (pending) {
      return waitForScenePromise(pending, signal, "Video preload was aborted");
    }
    const load = this.resources
      .resolveRenderable(source, this.lifecycleController.signal)
      .then((renderable) => {
        if (this.destroyed) {
          renderable.release();
          throw sceneAbortError("Video preload was aborted");
        }
        const existing = this.episodeVideoRenderables.get(source);
        if (existing) {
          renderable.release();
          return existing;
        }
        if (!this.hasVideoSourceOwner(source)) {
          renderable.release();
          throw sceneAbortError("Video preload was superseded");
        }
        this.episodeVideoRenderables.set(source, renderable);
        return renderable;
      })
      .finally(() => {
        if (this.episodeVideoRenderableLoads.get(source) === load) {
          this.episodeVideoRenderableLoads.delete(source);
          this.releaseEpisodeVideoRenderable(source);
        }
      });
    this.episodeVideoRenderableLoads.set(source, load);
    return waitForScenePromise(load, signal, "Video preload was aborted");
  }

  private retainPendingVideoSource(source: string): void {
    if (!source) return;
    this.pendingVideoSources.set(source, (this.pendingVideoSources.get(source) || 0) + 1);
  }

  private releasePendingVideoSource(source: string): void {
    if (!source) return;
    const count = this.pendingVideoSources.get(source) || 0;
    if (count <= 1) this.pendingVideoSources.delete(source);
    else this.pendingVideoSources.set(source, count - 1);
    this.releaseEpisodeVideoRenderable(source);
  }

  private activeVideoSource(): string {
    return firstString(this.overlay?.videoElement?.dataset.vegaSource);
  }

  private hasVideoSourceOwner(source: string): boolean {
    return Boolean(
      source &&
      (this.pendingVideoSources.has(source) ||
        this.activeVideoSource() === source ||
        this.overlay?.ownsVideoSource(source)),
    );
  }

  private releaseEpisodeVideoRenderable(source: string): void {
    if (!source || this.hasVideoSourceOwner(source)) return;
    if (this.episodeVideoRenderableLoads.has(source)) return;
    const renderable = this.episodeVideoRenderables.get(source);
    if (!renderable) return;
    this.episodeVideoRenderables.delete(source);
    renderable.release();
  }

  private releaseEpisodeVideoRenderables(): void {
    for (const renderable of this.episodeVideoRenderables.values()) {
      renderable.release();
    }
    this.episodeVideoRenderables.clear();
    this.episodeVideoRenderableLoads.clear();
    this.pendingVideoSources.clear();
  }

  private withTextureRequestSignal<Value>(
    callerSignal: AbortSignal | undefined,
    request: (signal: AbortSignal) => Promise<Value>,
  ): Promise<Value> {
    const lifecycleSignal = this.lifecycleController.signal;
    if (!callerSignal || callerSignal === lifecycleSignal) return request(lifecycleSignal);
    const linked = new AbortController();
    const abort = (): void => linked.abort();
    if (callerSignal.aborted || lifecycleSignal.aborted) linked.abort();
    else {
      callerSignal.addEventListener("abort", abort, { once: true });
      lifecycleSignal.addEventListener("abort", abort, { once: true });
      if (callerSignal.aborted || lifecycleSignal.aborted) linked.abort();
    }
    return Promise.resolve()
      .then(() => request(linked.signal))
      .finally(() => {
        callerSignal.removeEventListener("abort", abort);
        lifecycleSignal.removeEventListener("abort", abort);
      });
  }

  setSeekIndexCompilationActive(active: boolean): void {
    if (this.seekIndexCompilationActive === Boolean(active)) return;
    this.seekIndexCompilationActive = Boolean(active);
    if (active) {
      for (const preload of this.characterPreloads.values()) {
        preload.detach();
        preload.controller.abort();
      }
      this.characterPreloads.clear();
      this.logicalCharacterStates.clear();
      this.characterControllerIdentities.clear();
      this.characterLoadTokens.clear();
    }
  }

  setDeterministicReplayActive(active: boolean): void {
    if (this.deterministicReplayActive === active) return;
    this.deterministicReplayActive = active;
    for (const item of new Set(this.cachedCharacterControllers.values()))
      item.model.setClockSuspended?.(this.authoredClockHeld() || this.characterItems.get(item.target) !== item);
    this.overlay?.setFrameParticlesPaused(active);
    this.previousFrameTime = performance.now();
    this.targetFrameClock.reset();
  }

  private nativeTimelineSpan?: NativeTimelineSpan;

  withNativeTimelineSpan<T>(span: NativeTimelineSpan | undefined, invoke: () => T): T {
    if (!span) return invoke();
    const previous = this.nativeTimelineSpan;
    this.nativeTimelineSpan = span;
    try {
      return invoke();
    } finally {
      this.nativeTimelineSpan = previous;
    }
  }

  private runTween(options: Parameters<typeof tween>[0], span = this.nativeTimelineSpan ?? null): Promise<void> {
    const lifecycleSignal = this.lifecycleController.signal;
    const transitionSignal = this.transitionController.signal;
    const callerSignal = options.signal;
    const linked = new AbortController();
    const abort = (): void => linked.abort();
    const parents = new Set([lifecycleSignal, transitionSignal, ...(callerSignal ? [callerSignal] : [])]);
    if ([...parents].some((signal) => signal.aborted)) linked.abort();
    else {
      for (const signal of parents) signal.addEventListener("abort", abort, { once: true });
    }
    const parameters = {
      ...options,
      signal: linked.signal,
      ...(this.clockMode === "owned" ? { clock: this.animationClock } : {}),
    };
    return tween(applyNativeTimelineSpan(parameters, span ?? undefined)).finally(() => {
      for (const signal of parents) signal.removeEventListener("abort", abort);
    });
  }

  cancelTransitionsForSeek(): void {
    this.pendingSeekHistoryRebase = true;
    // Retire shake's dedicated fade owner before the frozen scene clock
    // strands a stopping cycle and blocks checkpoint restoration.
    this.resetShakeState();
    // Rule fades advance on the scene clock, which is suspended during seek.
    // Settle that command before the playback loop waits to restore its target.
    this.clearRuleTransition();
    this.stillGeneration++;
    this.overlay?.canvasPass.cancelStillLoad();
    this.stillOperations.clear();
    this.overlay?.canvasPass.cancelPendingStills();
    this.transitionController.abort();
    this.transitionController = new AbortController();
  }

  presentSeekSnapshot(): void {
    if (!this.renderer || !this.pipeline || this.destroyed || this.contextLost) return;
    if (this.pendingSeekHistoryRebase) {
      this.pipeline.resetTemporalHistory();
      this.overlay?.canvasPass.resetTemporalHistory();
      this.pendingSeekHistoryRebase = false;
    }
    this.render(this.authoredSeconds());
  }

  private replaceCharacterTweenController<K>(controllers: Map<K, AbortController>, target: K): AbortController {
    controllers.get(target)?.abort();
    const controller = new AbortController();
    controllers.set(target, controller);
    return controller;
  }

  private releaseCharacterTweenController<K>(
    controllers: Map<K, AbortController>,
    target: K,
    controller: AbortController,
  ): void {
    if (controllers.get(target) === controller) controllers.delete(target);
  }

  private cancelCharacterOwnedTweens(target: string): void {
    this.characterBrightnessTweenControllers.get(target)?.abort();
    this.characterBrightnessTweenControllers.delete(target);
  }

  private cancelCharacterBlurTween(positionType: number): void {
    this.characterBlurTweenControllers.get(positionType)?.abort();
    this.characterBlurTweenControllers.delete(positionType);
  }

  private cancelAllCharacterOwnedTweens(): void {
    for (const controller of this.characterBrightnessTweenControllers.values()) controller.abort();
    this.characterBrightnessTweenControllers.clear();
    for (const controller of this.characterBlurTweenControllers.values()) controller.abort();
    this.characterBlurTweenControllers.clear();
  }

  private replaceBackgroundBlurTweenController(): AbortController {
    this.backgroundBlurTweenController?.abort();
    const controller = new AbortController();
    this.backgroundBlurTweenController = controller;
    return controller;
  }

  private bindControllerToSignal(controller: AbortController, signal?: AbortSignal): () => void {
    if (!signal) return () => {};
    const abort = (): void => controller.abort();
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", abort, { once: true });
    return () => signal.removeEventListener("abort", abort);
  }

  private cancelBackgroundBlurTween(): void {
    this.backgroundBlurTweenController?.abort();
    this.backgroundBlurTweenController = null;
  }

  private videoCaptureSize?: { width: number; height: number };
  get storyClock() {
    return this.animationClock;
  }

  capturePreview(options: StoryScenePreviewOptions): string | undefined {
    if (!this.renderer || !this.pipeline || this.destroyed || this.contextLost) return undefined;
    const resize = options.fullResolution === true && !this.videoCaptureSize;
    try {
      if (resize) {
        this.videoCaptureSize = { width: options.width, height: options.height };
        this.resize();
      }
      this.render(this.authoredSeconds());
      if (this.renderFailureCount || this.renderer.getContext().isContextLost()) return undefined;
      const source = this.renderer.domElement;
      if (!source.width || !source.height) return undefined;
      const preview = source.ownerDocument.createElement("canvas");
      preview.width = Math.max(1, Math.round(options.width));
      preview.height = Math.max(1, Math.round(options.height));
      const context = preview.getContext("2d");
      if (!context) return undefined;
      const scale = Math.max(preview.width / source.width, preview.height / source.height);
      const width = source.width * scale;
      const height = source.height * scale;
      context.fillStyle = "black";
      context.fillRect(0, 0, preview.width, preview.height);
      context.drawImage(source, (preview.width - width) / 2, (preview.height - height) / 2, width, height);
      return preview.toDataURL(options.format, options.quality);
    } catch {
      return undefined;
    } finally {
      if (resize) {
        this.videoCaptureSize = undefined;
        this.resize();
      }
    }
  }

  private stageCaptureSurface(options: { width: number; height: number; transparentBackground?: boolean }) {
    if (!this.renderer || this.destroyed || this.contextLost) throw new Error("Stage capture is unavailable");
    const source = this.renderer.domElement,
      canvas = source.ownerDocument.createElement("canvas");
    if (this.videoCaptureSize) throw new Error("Video recording already exists");
    canvas.width = options.width;
    canvas.height = options.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Stage capture is unavailable");
    let active = true;
    const dispose = () => {
      if (!active) return;
      active = false;
      canvas.width = canvas.height = 1;
      this.videoCaptureSize = undefined;
      this.resize();
    };
    const capture = () => {
      if (!active || this.destroyed || this.contextLost) throw new Error("Stage capture is unavailable");
      const showBackground = this.backgroundField.visible;
      const showBackdrop = this.backgroundCaptureField.visible;
      try {
        if (options.transparentBackground) {
          this.backgroundField.visible = false;
          this.backgroundCaptureField.visible = false;
        }
        this.render(this.authoredSeconds(), this.monotonicSeconds(), options.transparentBackground);
      } finally {
        this.backgroundField.visible = showBackground;
        this.backgroundCaptureField.visible = showBackdrop;
      }
      if (options.transparentBackground) context.clearRect(0, 0, canvas.width, canvas.height);
      else {
        context.fillStyle = "black";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      const scale = Math.min(canvas.width / source.width, canvas.height / source.height),
        width = source.width * scale,
        height = source.height * scale;
      context.drawImage(source, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    };
    try {
      this.videoCaptureSize = { width: options.width, height: options.height };
      this.resize();
      return { canvas, capture, dispose };
    } catch (error) {
      dispose();
      throw error;
    }
  }

  createFrameCapture(
    options: { width: number; height: number; transparentBackground?: boolean },
    context: StoryFrameCaptureContext,
  ) {
    const surface = this.stageCaptureSurface(options);
    this.frameCaptureContext = context;
    return {
      canvas: surface.canvas,
      capture: async () => {
        const media = this.frameCaptureVideo;
        if (media) await seekVideoTime(media.element, this.frameCaptureMediaTime(media), context.signal);
        await Promise.all(
          [...this.timelineMedia].map(async ([id, layer]) => {
            const elapsed = Math.max(0, context.nowSeconds() - layer.started);
            const time = layer.clip.offsetSeconds + elapsed * layer.clip.playbackRate;
            this.overlay?.canvasPass.updateTimelineMediaAppearance(id, elapsed);
            if (layer.element) {
              const position = layer.element.loop && layer.element.duration > 0 ? time % layer.element.duration : time;
              await seekVideoTime(layer.element, position, context.signal);
              this.overlay?.canvasPass.refreshTimelineMedia(id);
            } else if (await layer.raster?.sample(time, layer.clip.loop))
              this.overlay?.canvasPass.refreshTimelineMedia(id);
          }),
        );
        surface.capture();
      },
      advance: (deltaSeconds: number) => {
        if (deltaSeconds <= 0) return;
        const wallSeconds = this.monotonicSeconds();
        this.pollSceneResources(wallSeconds);
        if (!this.sceneClockStarted) {
          this.sceneClockStarted = true;
          this.syncProviderClockOwnership();
        }
        this.animationClock.step(deltaSeconds, () => this.update(deltaSeconds, wallSeconds));
      },
      dispose: () => {
        this.frameCaptureVideo?.stopAudio();
        this.frameCaptureVideo = undefined;
        this.frameCaptureContext = undefined;
        this.targetFrameClock.reset();
        surface.dispose();
      },
    };
  }

  createVideoCapture(options: { width: number; height: number; fps: number; transparentBackground?: boolean }) {
    const surface = this.stageCaptureSurface(options);
    let frame = 0;
    let stream: MediaStream | undefined;
    const dispose = () => {
      cancelAnimationFrame(frame);
      for (const track of stream?.getTracks() ?? []) track.stop();
      surface.dispose();
    };
    try {
      stream = surface.canvas.captureStream(options.fps);
      const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
      const interval = 1000 / options.fps;
      let next: number | undefined;
      const draw = (now: number) => {
        if (this.destroyed || this.contextLost) return;
        frame = requestAnimationFrame(draw);
        next ??= now;
        if (now + 0.5 < next) return;
        next += (Math.floor(Math.max(0, now - next) / interval) + 1) * interval;
        surface.capture();
        track?.requestFrame?.();
      };
      draw(performance.now());
      return { stream, canvas: surface.canvas, dispose };
    } catch (error) {
      dispose();
      throw error;
    }
  }

  private readonly onAnimationFrame = (time: number): void => {
    if (this.destroyed) return;
    try {
      const elapsedMs = time - this.previousFrameTime;
      this.previousFrameTime = time;
      const wallSeconds = time / 1000;
      this.pollSceneResources(wallSeconds);
      if (this.frameCaptureContext) {
        if (this.heldRenderPending || this.characterRenderPrimes.size) this.render(this.authoredSeconds(), wallSeconds);
        return;
      }
      if (this.clockMode === "owned" && this.state.playing) this.sceneClockStarted = true;
      const held = this.authoredClockHeld();
      if (held !== this.previousClockHeld) {
        this.previousClockHeld = held;
        this.targetFrameClock.reset();
        this.syncProviderClockOwnership();
        // The transition callback establishes a fresh wall baseline; it is not an authored tick.
        if (!held) return;
      }
      if (held) {
        if (!this.characterRenderPrimes.size && !this.contextRestoreController)
          this.sampleDisplayFrameInterval(elapsedMs);
        this.targetFrameClock.reset();
        if (this.heldRenderPending || this.characterRenderPrimes.size) this.render(this.authoredSeconds(), wallSeconds);
        return;
      }
      const targetFrameRate = this.frameRateLimit ?? Math.max(1, finite(this.runtime.targetFrameRate, 45));
      const deltaSeconds = this.targetFrameClock.advance(elapsedMs / 1000, targetFrameRate);
      if (deltaSeconds == null) return;
      if (this.adaptiveRenderQuality.sample(elapsedMs)) this.resize();
      try {
        if (this.clockMode === "owned" || !this.state.paused)
          this.animationClock.step(deltaSeconds, () => this.update(deltaSeconds, wallSeconds));
        else this.update(deltaSeconds, wallSeconds);
      } catch (error) {
        // Keep rendering the last coherent state even if an unforeseen update
        // path escapes its subsystem boundary. Otherwise one deterministic
        // effect fault can make every healthy character appear frozen.
        console.error("[ThreeStoryScene] scene update failed; rendering the current state", error);
      }
      this.render(this.authoredSeconds(), wallSeconds);
    } catch (error) {
      // A browser frame callback is not supervised like Unity's player loop: an
      // escaped exception would otherwise prevent every subsequent animation
      // frame from being scheduled and freeze all characters permanently.
      this.pipeline?.abortFrame();
      console.error("[ThreeStoryScene] animation frame failed; retrying on the next frame", error);
    } finally {
      if (!this.destroyed) this.animationFrame = requestAnimationFrame(this.onAnimationFrame);
    }
  };

  private characterParameterFrame(
    item: StoryCharacter,
    parameterSource: ThreeStoryCharacterModel = item.model,
  ): ThreeCharacterParameterFrame {
    const applyFallbackMouth = item.lipSync.enabled && !item.lipSync.motionSyncPcm;
    const frame = item.parameterFrame;
    const pose = this.readSceneTransform(item.target)?.current;
    frame.angleX = pose?.headAngle ?? (item.angleOverride ? item.angle : undefined);
    frame.angleY = pose?.headPitch;
    frame.bodyAngleX = pose?.bodyAngle ?? (item.angleOverride ? item.bodyAngle : undefined);
    frame.lookX = pose?.lookX ?? (item.lookOverride ? finite(item.lookX) : undefined);
    frame.lookY = pose?.lookY ?? (item.lookOverride ? finite(item.lookY) : undefined);
    frame.mouthOpenY = applyFallbackMouth ? item.lipSync.mouthOpenY : undefined;
    // RMS/timed fallback has no honest vowel classifier. Leave MouthForm
    // authored by the expression; ready MotionSync PCM drives it directly.
    frame.mouthForm = undefined;
    frame.motionSyncPcm = item.lipSync.motionSyncPcm;
    frame.motionSyncWeight = item.lipSync.multiplier;
    frame.blends = this.harmonicBlends(item, parameterSource);
    return frame;
  }

  private update(deltaSeconds: number, timeSeconds = this.monotonicSeconds()): void {
    this.runSceneUpdateSubsystem("screen effects", timeSeconds, () => {
      this.screenEffects.update(deltaSeconds);
      this.syncScreenEffects();
    });
    this.runSceneUpdateSubsystem("canvas layers", timeSeconds, () => this.overlay?.update(deltaSeconds));
    if (!this.frameCaptureContext && this.timelineMedia.size) this.updateTimelineMedia();
    this.runSceneUpdateSubsystem("rule transition", timeSeconds, () => this.ruleTransition.update(deltaSeconds));
    this.runSceneUpdateSubsystem("camera shake", timeSeconds, () => this.updatePersistentCameraShake(deltaSeconds));
    for (const item of this.characterItems.values()) {
      if (this.contextRestoreController) break;
      if (timeSeconds < item.updateRetryAtSeconds) continue;
      try {
        if (!item.model.isOperational) {
          // Released/uninitialized SDK wrappers intentionally no-op instead of
          // throwing. Detect that state explicitly so it cannot masquerade as
          // a healthy but motionless character forever.
          if (!this.contextRestoreController) {
            this.requestCharacterModelRecovery(
              item,
              new Error(`Character ${item.target} model is no longer operational`),
              timeSeconds,
              true,
            );
          }
          continue;
        }
        if (item.paused) {
          item.stalledUpdateCount = 0;
          continue;
        }
        this.updateLipSync(item, deltaSeconds);
        item.harmonicTime += deltaSeconds;
        const updateSerial = item.model.updateSerial;
        item.model.update(deltaSeconds, this.characterParameterFrame(item));
        if (item.model.updateSerial === updateSerial) {
          item.stalledUpdateCount += 1;
          if (item.stalledUpdateCount >= CHARACTER_FRAME_FAILURE_REBUILD_THRESHOLD) {
            item.stalledUpdateCount = 0;
            this.requestCharacterModelRecovery(
              item,
              new Error(`Character ${item.target} model accepted frames without advancing`),
              timeSeconds,
              true,
            );
          }
          continue;
        }
        item.stalledUpdateCount = 0;
        item.updateFailureCount = 0;
        item.updateRetryAtSeconds = 0;
      } catch (error) {
        this.recordCharacterFrameFailure(item, "update", error, timeSeconds);
      }
    }
    this.runSceneUpdateSubsystem("command effects", timeSeconds, () => {
      this.commandEffects.update(deltaSeconds);
      for (const state of this.commandEffectStates.values()) {
        if (state.expired) continue;
        state.elapsedSeconds += deltaSeconds * state.simulationSpeed;
        const limit = state.sourceWindow?.durationSeconds;
        if (!limit || state.elapsedSeconds < limit) continue;
        // Keep the toggle occupied until its authored stop arrives.
        this.commandEffects.stop(state.key, true);
        this.stopRendererExtensionEffect(state.key, "timeline cut");
        state.expired = true;
        this.commandEffectStates.set(state.key, state);
        if (this.state.effects) delete (this.state.effects as Record<string, unknown>)[state.key];
        if (this.state.effect === state.effect) this.state.effect = null;
      }
    });
    this.runSceneUpdateSubsystem("stage effects", timeSeconds, () => {
      const step = deltaSeconds * this.playbackSpeedRate;
      this.stageEffects.update(step);
      this.stageParticleElapsed += step;
      if (this.stageParticleWindow && this.stageParticleElapsed >= this.stageParticleWindow.durationSeconds &&
          this.stageParticleKeys.size) {
        for (const key of this.stageParticleKeys) this.stageEffects.stop(key, true);
        this.stageParticleKeys.clear();
        this.state.stageParticleEffects = null;
      }
    });
    this.runSceneUpdateSubsystem("video state", timeSeconds, () => {
      const video = this.overlay?.videoElement;
      if (!video) return;
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      this.state.video.currentTime = video.currentTime;
      this.state.video.duration = duration;
      this.state.video.progress = duration > 0 ? video.currentTime / duration : 0;
      this.state.video.ended = video.ended;
      this.state.video.playing = !video.paused && !video.ended;
    });
  }

  private runSceneUpdateSubsystem(name: string, timeSeconds: number, update: () => void): void {
    const previous = this.sceneUpdateFailureStates.get(name);
    if (previous && timeSeconds < previous.retryAtSeconds) return;
    try {
      update();
      if (previous) this.sceneUpdateFailureStates.delete(name);
    } catch (error) {
      const failures = (previous?.failures ?? 0) + 1;
      this.sceneUpdateFailureStates.set(name, {
        failures,
        retryAtSeconds: timeSeconds + Math.min(4, 0.125 * 2 ** Math.min(5, failures - 1)),
      });
      if (failures === 1 || (failures & (failures - 1)) === 0) {
        console.error(`[ThreeStoryScene] ${name} update failed (attempt ${failures}); retrying`, error);
      }
    }
  }

  private render(timeSeconds: number, wallSeconds = this.monotonicSeconds(), transparentBackground = false): void {
    if (!this.renderer || !this.pipeline) return;
    // A context loss is recoverable by the browser/Three and must not latch a
    // permanent scene fault. Other synchronous renderer/SDK failures are
    // deterministic, so retrying them every animation frame only burns CPU.
    if (this.contextLost || this.renderer.getContext().isContextLost() || wallSeconds < this.renderRetryAtSeconds)
      return;
    this.applyTransforms();
    this.commandEffects.syncAnchors();
    this.stageEffects.syncAnchors();
    const capture = transparentBackground ? null : this.pendingStageCapture;
    // pipeline.beginBackground renders the scene before any character plugin draw, and
    // WebGLRenderer updates both scene and camera matrices there. Explicitly
    // traversing the same trees here duplicated that work every frame; effect
    // anchors already update their own parent chain in syncAnchor().
    try {
      const characters = this.sortedCharacterItems;
      characters.length = 0;
      for (const item of this.characterItems.values()) characters.push(item);
      characters.sort(
        (left, right) =>
          right.sortingOrder - left.sortingOrder ||
          this.characterPriority(left.positionType) - this.characterPriority(right.positionType),
      );
      const canvasPass = this.overlay?.canvasPass;
      const hasTimelineComposition = canvasPass?.hasTimelineComposition ?? false;
      const groupCount = this.contextRestoreController
        ? 0
        : this.characterRenderGroups(characters, hasTimelineComposition);
      const beginOptions = this.postBeginOptions;
      beginOptions.captureStage = Boolean(capture);
      beginOptions.advBackEffects = this.effectLayer(this.commandAdvBackScene);
      beginOptions.filterBackground = this.screenFilterRender("bg-main");
      this.pipeline.beginBackground(this.scene, this.camera, beginOptions);
      if (capture && capture.generation === this.stageCaptureGeneration) {
        this.stageCaptureAlpha = 1;
        this.pendingStageCapture = null;
        capture.resolve(capture.generation);
      }
      if (!transparentBackground) this.pipeline.compositeStageCapture(this.stageCaptureAlpha);
      if (this.screenEffects.size) this.pipeline.renderBackgroundOverlay(this.renderScreenBackground);
      let compositedThrough = -Infinity;
      for (let groupIndex = 0; groupIndex < groupCount; groupIndex += 1) {
        const group = this.characterRenderGroupPool[groupIndex]!;
        if (hasTimelineComposition) {
          const order = -group.items[0]!.sortingOrder;
          if (order > compositedThrough) {
            this.pipeline.renderBackgroundOverlay((target) =>
              canvasPass?.renderTimelineComposition(target, compositedThrough, order),
            );
            compositedThrough = order;
          }
        }
        const frame = this.pipeline.beginCharacterGroup(group.settings);
        for (const item of group.items) {
          this.characterProjection(item, this.renderMvp);
          // Unity applies character Alpha/Brightness once in AlphaBlend.shader
          // after the whole adjacent group has been rendered into tempRT.
          this.characterDrawState.objectToWorld = item.surface.matrixWorld;
          this.characterDrawState.timeSeconds = timeSeconds;
          if (wallSeconds >= item.drawRetryAtSeconds) {
            try {
              this.pipeline.prepareCharacterDraw(frame);
              const drawSerial = item.model.drawSerial;
              item.model.draw(
                this.renderMvp,
                frame.framebuffer,
                frame.viewport,
                WHITE_CHARACTER_COLOR,
                this.characterDrawState,
              );
              if (item.model.drawSerial === drawSerial) {
                item.stalledDrawCount += 1;
                if (item.stalledDrawCount >= CHARACTER_FRAME_FAILURE_REBUILD_THRESHOLD) {
                  item.stalledDrawCount = 0;
                  this.requestCharacterModelRecovery(
                    item,
                    new Error(`Character ${item.target} model accepted draws without submitting`),
                    wallSeconds,
                    true,
                  );
                }
              } else {
                item.stalledDrawCount = 0;
                item.drawFailureCount = 0;
                item.drawRetryAtSeconds = 0;
              }
            } catch (error) {
              this.renderer.resetState();
              this.recordCharacterFrameFailure(item, "draw", error, wallSeconds);
            }
          }
          const routedEffects = this.commandCharacterScenes.get(item.positionType);
          const characterEffectLayer = routedEffects ? this.effectLayer(routedEffects) : null;
          if (characterEffectLayer) this.pipeline.renderCharacterLayer(characterEffectLayer);
        }
        this.pipeline.finishCharacterGroup(group.settings);
      }
      if (hasTimelineComposition)
        this.pipeline.renderBackgroundOverlay((target) =>
          canvasPass?.renderTimelineComposition(target, compositedThrough, Infinity),
        );
      if (!this.contextRestoreController) this.renderCharacterPrimes(timeSeconds);
      const finishOptions = this.postFinishOptions;
      finishOptions.timeSeconds = timeSeconds;
      finishOptions.frameStamp = this.clockMode === "owned" ? this.animationClock.frameStamp : undefined;
      finishOptions.foreground = this.stageEffects.layer(this.camera);
      finishOptions.commandEffects = this.effectLayer(this.commandAdvFrontScene);
      finishOptions.uiEffects = this.effectLayer(this.commandUiScene);
      finishOptions.beforePostProcessing = this.screenEffects.size ? this.renderScreenForeground : undefined;
      finishOptions.filterStage = this.screenFilterRender("stage-main");
      this.pipeline.finish(finishOptions);
      this.overlay?.render(finishOptions.frameStamp);
      this.ruleTransitionPass?.render(this.ruleTransition.renderState);
      this.lastRenderedTimeSeconds = timeSeconds;
      this.heldRenderPending = false;
      this.renderFailureCount = 0;
      this.renderRetryAtSeconds = 0;
    } catch (error) {
      const contextLost = this.renderer?.getContext().isContextLost() ?? false;
      if (!contextLost) {
        const count = ++this.renderFailureCount;
        this.renderRetryAtSeconds = wallSeconds + Math.min(4, 0.125 * 2 ** Math.min(5, count - 1));
        if (count === 1 || (count & (count - 1)) === 0) {
          console.error(`[ThreeStoryScene] scene render failed (attempt ${count}); retrying`, error);
        }
      }
      this.pipeline.abortFrame();
    }
  }

  /**
   * Submit one invisible draw for every newly prepared controller. Model
   * construction alone does not prove renderer readiness: Cubism masks and
   * shaders, Spine pipelines and portrait programs may all perform their last
   * GPU work on the first draw. The isolated alpha-zero group compiles/uploads
   * that work without changing the composed scene.
   */
  private renderCharacterPrimes(timeSeconds: number): void {
    if (!this.pipeline || !this.renderer || !this.characterRenderPrimes.size) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const candidates: CharacterRenderPrimeState[] = [];
    for (const state of [...this.characterRenderPrimes.values()]) {
      if (!this.isRenderableContextGenerationCurrent(state.contextGeneration)) {
        this.settleCharacterRenderPrime(state, new Error("Graphics context changed before character first draw"));
        continue;
      }
      if (state.fence) {
        const status = gl.clientWaitSync(state.fence, 0, 0);
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
          this.settleCharacterRenderPrime(state);
        } else if (status === gl.WAIT_FAILED) {
          this.settleCharacterRenderPrime(
            state,
            new Error(`Character ${state.item.target} renderer-ready fence failed`),
          );
        }
        continue;
      }
      candidates.push(state);
    }
    if (!candidates.length) return;

    const settings = {
      blur: 0,
      alpha: 0,
      brightness: 1,
      radiusMax: 0,
    };
    const frame = this.pipeline.beginCharacterGroup(settings);
    const completed: CharacterRenderPrimeState[] = [];
    const failed: Array<{
      readonly state: CharacterRenderPrimeState;
      readonly error: unknown;
    }> = [];
    for (const state of candidates) {
      try {
        const { item } = state;
        this.layoutCharacter(item);
        item.node.updateWorldMatrix(true, false);
        this.renderMvp
          .copy(this.camera.projectionMatrix)
          .multiply(this.camera.matrixWorldInverse)
          .multiply(item.node.matrixWorld);
        this.characterDrawState.objectToWorld = item.surface.matrixWorld;
        this.characterDrawState.timeSeconds = timeSeconds;
        this.pipeline.prepareCharacterDraw(frame);
        const drawSerial = item.model.drawSerial;
        item.model.draw(
          this.renderMvp,
          frame.framebuffer,
          frame.viewport,
          WHITE_CHARACTER_COLOR,
          this.characterDrawState,
        );
        if (item.model.drawSerial === drawSerial) {
          throw new Error(`Character ${item.target} did not submit its renderer-ready draw`);
        }
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (fence) state.fence = fence;
        else {
          // WebGL2 permits a null fence on allocation failure. A one-time
          // blocking fallback is preferable to falsely declaring readiness.
          gl.finish();
          completed.push(state);
        }
      } catch (error) {
        failed.push({ state, error });
      }
    }
    if (candidates.some((state) => state.fence)) gl.flush();
    this.pipeline.finishCharacterGroup(settings);
    for (const state of completed) this.settleCharacterRenderPrime(state);
    for (const { state, error } of failed) {
      this.settleCharacterRenderPrime(state, error);
    }
  }

  private recordCharacterFrameFailure(
    item: StoryCharacter,
    phase: "update" | "draw",
    error: unknown,
    timeSeconds: number,
  ): void {
    const countKey = phase === "update" ? "updateFailureCount" : "drawFailureCount";
    const retryKey = phase === "update" ? "updateRetryAtSeconds" : "drawRetryAtSeconds";
    const count = item[countKey] + 1;
    item[countKey] = count;
    // Retry transient SDK/GL faults, but cap repeated failures so one broken
    // model cannot consume the whole frame budget or block healthy characters.
    item[retryKey] = timeSeconds + Math.min(4, 0.125 * 2 ** Math.min(5, count - 1));
    if (count === 1 || (count & (count - 1)) === 0) {
      console.error(`[ThreeStoryScene] character ${item.target} ${phase} failed (attempt ${count})`, error);
    }
    if (count >= CHARACTER_FRAME_FAILURE_REBUILD_THRESHOLD) {
      this.requestCharacterModelRecovery(item, error, timeSeconds);
    }
  }

  private invokeCharacterModel<T>(
    item: StoryCharacter,
    operation: string,
    fallback: T,
    invoke: (model: ThreeStoryCharacterModel) => T,
  ): T {
    // Logical controller state continues to advance during context restore or
    // a single-flight rebuild. prepareReplacementCharacterModel commits that
    // latest state immediately before installation.
    if (
      this.destroyed ||
      this.contextLost ||
      this.contextRestoreController ||
      this.characterModelRecoveryStates.has(item)
    ) {
      return fallback;
    }
    try {
      return invoke(item.model);
    } catch (error) {
      const failure = new Error(`Character ${item.target} model command ${operation} failed`);
      Object.assign(failure, { cause: error });
      this.requestCharacterModelRecovery(item, failure, this.monotonicSeconds(), true);
      return fallback;
    }
  }

  private async invokeCharacterModelTask<T>(
    item: StoryCharacter,
    operation: string,
    fallback: T,
    invoke: (model: ThreeStoryCharacterModel) => Promise<T>,
  ): Promise<T> {
    if (
      this.destroyed ||
      this.contextLost ||
      this.contextRestoreController ||
      this.characterModelRecoveryStates.has(item)
    ) {
      return fallback;
    }
    try {
      return await invoke(item.model);
    } catch (error) {
      const failure = new Error(`Character ${item.target} model task ${operation} failed`);
      Object.assign(failure, { cause: error });
      this.requestCharacterModelRecovery(item, failure, this.monotonicSeconds(), true);
      return fallback;
    }
  }

  private requestCharacterModelRecovery(
    item: StoryCharacter,
    error: unknown,
    timeSeconds = this.monotonicSeconds(),
    immediate = false,
  ): void {
    if (this.destroyed || this.contextRestoreController || !this.ownsCharacterController(item)) {
      return;
    }
    let state = this.characterModelRecoveryStates.get(item);
    if (!state) {
      if (immediate) {
        console.error(
          `[ThreeStoryScene] character ${item.target} model fault detected; rebuilding independently`,
          error,
        );
      }
      state = {
        generation: 0,
        attempts: 0,
        retryAtSeconds: timeSeconds,
        controller: null,
        detach: null,
      };
      this.characterModelRecoveryStates.set(item, state);
    } else {
      if (immediate) state.retryAtSeconds = Math.min(state.retryAtSeconds, timeSeconds);
    }
    if (
      !this.contextLost &&
      !this.contextRestoreController &&
      !state.controller &&
      state.retryAtSeconds <= timeSeconds
    ) {
      this.startCharacterModelRecovery(item, state);
    }
  }

  private pumpCharacterModelRecoveries(timeSeconds: number): void {
    if (this.destroyed || this.contextLost || this.contextRestoreController) return;
    for (const [item, state] of this.characterModelRecoveryStates) {
      if (!this.ownsCharacterController(item)) {
        this.cancelCharacterModelRecovery(item);
        continue;
      }
      if (!state.controller && state.retryAtSeconds <= timeSeconds) this.startCharacterModelRecovery(item, state);
    }
  }

  private startCharacterModelRecovery(item: StoryCharacter, state: CharacterModelRecoveryState): void {
    if (
      this.destroyed ||
      this.contextLost ||
      this.contextRestoreController ||
      state.controller ||
      this.characterModelRecoveryStates.get(item) !== state ||
      !this.ownsCharacterController(item)
    ) {
      return;
    }
    const controller = new AbortController();
    const detach = this.bindControllerToSignal(controller, this.lifecycleController.signal);
    const generation = ++state.generation;
    const expectedModel = item.model;
    state.controller = controller;
    state.detach = detach;
    state.attempts += 1;
    const attempt = state.attempts;

    void (async () => {
      let replacement: ThreeStoryCharacterModel | null = null;
      try {
        replacement = await this.createCharacterModel(item.target, item.entry, controller.signal);
        if (!replacement) throw new Error(`Unable to rebuild character model ${item.target}`);
        if (!this.isCharacterModelRecoveryCurrent(item, state, generation, expectedModel, controller.signal)) {
          this.disposeCharacterModelSafely(replacement, "stale supervised recovery", item.target);
          return;
        }
        await this.prepareReplacementCharacterModel(item, replacement, controller.signal);
        if (!this.isCharacterModelRecoveryCurrent(item, state, generation, expectedModel, controller.signal)) {
          this.disposeCharacterModelSafely(replacement, "stale supervised recovery preparation", item.target);
          return;
        }

        item.model = replacement;
        item.model.setClockSuspended?.(this.authoredClockHeld());
        this.placementCache.delete(item);
        replacement = null;
        item.updateFailureCount = 0;
        item.updateRetryAtSeconds = 0;
        item.stalledUpdateCount = 0;
        item.drawFailureCount = 0;
        item.drawRetryAtSeconds = 0;
        item.stalledDrawCount = 0;
        this.characterModelRecoveryStates.delete(item);
        this.disposeCharacterModelSafely(expectedModel, "supervised recovery replacement", item.target);
        this.renderer?.resetState();
        console.info(`[ThreeStoryScene] character ${item.target} model recovered after ${attempt} rebuild attempt(s)`);
      } catch (recoveryError) {
        if (replacement) {
          this.disposeCharacterModelSafely(replacement, "failed supervised recovery", item.target);
        }
        if (!this.isCharacterModelRecoveryCurrent(item, state, generation, expectedModel, controller.signal)) return;
        state.retryAtSeconds =
          this.monotonicSeconds() +
          Math.min(CHARACTER_MODEL_RECOVERY_MAX_DELAY_SECONDS, 0.5 * 2 ** Math.min(6, attempt - 1));
        if (attempt === 1 || (attempt & (attempt - 1)) === 0) {
          console.error(
            `[ThreeStoryScene] character ${item.target} model rebuild failed (attempt ${attempt}); retrying`,
            recoveryError,
          );
        }
      } finally {
        detach();
        if (this.characterModelRecoveryStates.get(item) === state && state.generation === generation) {
          state.controller = null;
          state.detach = null;
        }
      }
    })();
  }

  private isCharacterModelRecoveryCurrent(
    item: StoryCharacter,
    state: CharacterModelRecoveryState,
    generation: number,
    expectedModel: ThreeStoryCharacterModel,
    signal: AbortSignal,
  ): boolean {
    return (
      !this.destroyed &&
      !this.contextLost &&
      !signal.aborted &&
      state.generation === generation &&
      this.characterModelRecoveryStates.get(item) === state &&
      item.model === expectedModel &&
      this.ownsCharacterController(item)
    );
  }

  private cancelCharacterModelRecovery(item: StoryCharacter): void {
    const state = this.characterModelRecoveryStates.get(item);
    if (!state) return;
    this.characterModelRecoveryStates.delete(item);
    state.detach?.();
    state.detach = null;
    state.controller?.abort();
    state.controller = null;
  }

  private cancelAllCharacterModelRecoveries(): void {
    for (const item of [...this.characterModelRecoveryStates.keys()]) this.cancelCharacterModelRecovery(item);
  }

  private characterRenderGroups(characters: readonly StoryCharacter[], splitByLayer: boolean): number {
    let groupCount = 0;
    for (const item of characters) {
      if (item.alpha <= 0.0001) continue;
      const blur = Math.max(0, item.blurIntensity);
      const globalTransform = this.screenFilterProvider ? undefined : this.readSceneTransform("stage-main")?.current;
      const transform = this.screenFilterProvider ? undefined : this.readSceneTransform(item.target)?.current;
      const filter = this.screenFilterRender(item.target);
      const filterTarget = filter ? item.target : undefined;
      const alpha = clamp(item.alpha * (globalTransform?.alpha ?? 1) * (transform?.alpha ?? 1));
      if (alpha <= 0.0001) continue;
      const brightness = Math.max(
        0,
        item.brightness * (globalTransform?.brightness ?? 1) * (transform?.brightness ?? 1),
      );
      const previous = groupCount > 0 ? this.characterRenderGroupPool[groupCount - 1]! : undefined;
      if (
        previous &&
        (!splitByLayer || previous.items[0]?.sortingOrder === item.sortingOrder) &&
        previous.settings.filterTarget === filterTarget &&
        unityApproximately(previous.settings.blur, blur) &&
        unityApproximately(previous.settings.alpha, alpha) &&
        unityApproximately(previous.settings.brightness, brightness)
      ) {
        previous.items.push(item);
      } else {
        let group = this.characterRenderGroupPool[groupCount];
        if (!group) {
          group = {
            settings: { blur: 0, alpha: 1, brightness: 1, radiusMax: 0 },
            items: [],
          };
          this.characterRenderGroupPool.push(group);
        }
        group.settings.blur = blur;
        group.settings.filterTarget = filterTarget;
        group.settings.filter = filter;
        group.settings.alpha = alpha;
        group.settings.brightness = brightness;
        group.settings.radiusMax = Math.max(0, this.fieldRendererState.blurRadiusMax);
        group.items.length = 0;
        group.items.push(item);
        groupCount += 1;
      }
    }
    for (let index = groupCount; index < this.characterRenderGroupPool.length; index += 1) {
      this.characterRenderGroupPool[index]!.items.length = 0;
    }
    return groupCount;
  }

  private effectLayer(scene: Scene): AdvSceneLayer | null {
    if (!scene.children.length) return null;
    let layer = this.sceneLayerCache.get(scene);
    if (!layer) {
      layer = { scene, camera: this.camera };
      this.sceneLayerCache.set(scene, layer);
    }
    return layer;
  }

  private commandCharacterScene(positionType: number): Scene {
    let scene = this.commandCharacterScenes.get(positionType);
    if (!scene) {
      scene = new Scene();
      scene.name = `Unity ADV Camera${(positionType + 1) / 2} Command Effects`;
      this.commandCharacterScenes.set(positionType, scene);
    }
    return scene;
  }

  private commandEffectScene(route: AdvEffectRoute): Scene {
    if (route.phase === "advBack") return this.commandAdvBackScene;
    if (route.phase === "ui") return this.commandUiScene;
    if (route.phase === "character") return this.commandCharacterScene(route.positionType ?? 5);
    return this.commandAdvFrontScene;
  }

  private harmonicBlends(
    item: StoryCharacter,
    parameterSource: ThreeStoryCharacterModel = item.model,
  ): ThreeCharacterParameterBlend[] {
    if (!this.qualityConfig.isCharacterBreathMotionEnabled()) {
      item.harmonicBlends.length = 0;
      return item.harmonicBlends;
    }
    const harmonic = item.entry.harmonicMotion || record(item.entry.runtime).harmonicMotion;
    return evaluateAdvHarmonicMotion(
      harmonic as AdvHarmonicMotionData | null | undefined,
      item.harmonicTime,
      parameterSource,
      item.harmonicBlends,
    );
  }

  private updateLipSync(item: StoryCharacter, deltaSeconds: number): void {
    const lip = item.lipSync;
    if (!lip.enabled) return;
    const pseudoPlaybackRate = lip.source === "timed" ? this.playbackSpeedRate : 1;
    if (lip.source === "voice") {
      if (!lip.sources.length && item.model.motionSyncStatus === "unconfigured") {
        // Native leaves Timed in LipMode 2 for one OnLateUpdate when no
        // MotionSync controller exists; that frame runs ResetLip.
        this.resetLipSync(item);
        return;
      }
      lip.voiceRemaining = Math.max(
        0,
        (lip.voiceExpiresAtSeconds - this.monotonicSeconds()) * Math.max(0.001, lip.voiceSpeed),
      );
      const motionSyncReady = item.model.motionSyncStatus === "ready";
      const input = sampleVoiceMotionSyncInput(lip.sources, motionSyncReady, item.voiceMotionSyncInput);
      lip.motionSyncPcm = motionSyncReady ? input.pcm : null;
      if (lip.motionSyncPcm) {
        // Core output controls both ParamMouthOpenY and ParamMouthForm. These
        // fallback fields must not be blended over the captured-base result.
        lip.mouthOpenY = 0;
        lip.mouthForm = 0;
      } else if (input.playing && !input.analyzable) {
        // Old WebViews and a Howler backend fallback may expose no decoded PCM
        // or analyser. Keep that rare path speech-like and aperiodic rather
        // than returning to a fixed 0.4 s triangle wave.
        const pseudo = advanceAdvPseudoLipSync(lip, {
          deltaSeconds,
          currentMouthOpening: lip.mouthOpenY,
          multiplier: lip.voiceMultiplier,
          random: () => nextRandom(lip.randomSeed),
        });
        lip.mouthOpenY = clamp(pseudo.rawOpening);
      } else {
        const target = input.playing ? voiceRmsMouthOpening(input.rms, lip.voiceMultiplier) : 0;
        lip.mouthOpenY +=
          (target - lip.mouthOpenY) * (1 - Math.exp(-deltaSeconds / (target > lip.mouthOpenY ? 0.025 : 0.075)));
      }
      if (!input.playing && !input.pending && lip.voiceRemaining <= 0 && lip.mouthOpenY < 0.001) {
        this.resetLipSync(item);
      }
      return;
    }

    this.advanceTimedLipSyncFrame(item, deltaSeconds, pseudoPlaybackRate);
  }

  private advanceTimedLipSyncFrame(item: StoryCharacter, deltaSeconds: number, playbackRate: number): void {
    const lip = item.lipSync;
    if (!lip.enabled || lip.source !== "timed") return;
    const rate = Math.max(0.001, finite(playbackRate, 1));
    const scaledDelta = Math.max(0, deltaSeconds) * Math.max(0.001, lip.speed) * rate;
    lip.motionSyncPcm = null;
    // OnLateUpdate updates the oscillator before decrementing the talk timer.
    // The frame that crosses zero only arms the 0.3 s close tail; subtraction
    // from that tail begins on the following frame.
    const stopping = lip.timedRemaining < 0;
    const pseudo =
      lip.timedMode === "hold-open"
        ? advanceAdvHoldOpenPseudoLipSync(lip, {
            deltaSeconds,
            speedMultiplier: rate,
            currentMouthOpening: lip.mouthOpenY,
            manualLevel: lip.holdOpenLevel,
            stopping,
            random: () => nextRandom(lip.randomSeed),
          })
        : advanceAdvPseudoLipSync(lip, {
            deltaSeconds,
            speedMultiplier: rate,
            currentMouthOpening: lip.mouthOpenY,
            multiplier: lip.multiplier,
            stopping,
            random: () => nextRandom(lip.randomSeed),
          });
    lip.mouthOpenY = clamp(pseudo.rawOpening);

    if (!stopping) {
      lip.timedRemaining -= scaledDelta;
      if (lip.timedRemaining <= 0) lip.stopRemaining = PSEUDO_LIP_STOP_DURATION;
    } else if (lip.stopRemaining >= 0) {
      lip.stopRemaining -= scaledDelta;
      if (lip.stopRemaining <= 0) this.finishTimedLipSync(item);
    }
  }

  private resetLipSync(item: StoryCharacter): void {
    Object.assign(item.lipSync, {
      enabled: false,
      source: "none",
      timedMode: "oscillating",
      holdOpenLevel: 0,
      timedRemaining: 0,
      voiceRemaining: 0,
      voiceSpeed: 1,
      voiceMultiplier: 1,
      voiceExpiresAtSeconds: 0,
      stopRemaining: 0,
      speed: 1,
      timer: 0,
      openScale: 0,
      isOpen: false,
      beforeLevel: 0,
      mouthOpenY: 0,
      mouthForm: 0,
      motionSyncPcm: null,
      dampVelocity: { value: 0 },
      sources: [],
    });
    this.invokeCharacterModel(item, "reset motion sync", undefined, (model) => model.resetMotionSync());
  }

  private finishTimedLipSync(item: StoryCharacter): void {
    this.leaveTimedLipSync(item);
  }

  private fieldPosition(kind: "background" | "character", target: Vec3): Vec3 {
    const stage = record(this.state.stage || this.runtime.stage);
    const key = kind === "background" ? "backgroundFieldPosition" : "characterFieldPosition";
    const fallback =
      (kind === "background"
        ? this.runtime.stage.backgroundFieldPosition
        : this.runtime.stage.characterFieldPosition) ?? ZERO_VEC3;
    return vec3(stage[key] ?? record(this.runtime.stage)[key], fallback, target);
  }

  private fieldScale(kind: "background" | "character"): number {
    const stage = record(this.state.stage || this.runtime.stage);
    const key = kind === "background" ? "backgroundFieldScale" : "characterFieldScale";
    return Math.max(0.001, finite(stage[key] ?? record(this.runtime.stage)[key], 1));
  }

  private stageFov(): number {
    return Math.max(1, finite(record(this.state.stage).fov, finite(this.runtime.stage.fov, 45)));
  }

  private applyTransforms(): void {
    const backgroundPosition = this.fieldPosition("background", this.scratchBackgroundPosition);
    backgroundPosition.x += this.backgroundShake.x;
    backgroundPosition.y += this.backgroundShake.y;
    unityVector3(backgroundPosition, this.backgroundField.position);
    this.backgroundCaptureField.position.copy(this.backgroundField.position);
    const characterPosition = this.fieldPosition("character", this.scratchCharacterPosition);
    characterPosition.x += this.characterShake.x;
    characterPosition.y += this.characterShake.y;
    unityVector3(characterPosition, this.characterField.position);
    // ApplyFieldScale obtains the SpriteRenderer transform from its parent
    // field. The shared _field root remains unscaled; in particular, the
    // fixed black BaseRenderer and its local Z offset never inherit this value.
    this.backgroundField.scale.setScalar(1);
    this.backgroundCaptureField.scale.copy(this.backgroundField.scale);
    const tint = stageSpriteTint(record(this.state.stage).backgroundColor, this.scratchTint);
    const backgroundBrightness = Math.max(0, this.fieldRendererState.brightness);
    this.applyBackgroundTint(this.backgroundMesh, tint, backgroundBrightness);
    this.applyBackgroundTint(this.backgroundCaptureMesh, tint, backgroundBrightness);
    this.scratchEuler.x = 0;
    this.scratchEuler.y = this.cameraState.fieldRotationY;
    this.scratchEuler.z = 0;
    unityEulerDegrees(this.scratchEuler, this.backgroundField.quaternion);
    this.backgroundCaptureField.quaternion.copy(this.backgroundField.quaternion);
    unityEulerDegrees(this.scratchEuler, this.characterField.quaternion);
    const cameraPosition = this.scratchStagePosition;
    cameraPosition.x = this.cameraState.baseX + this.cameraState.panOffsetX + this.cameraShake.x;
    cameraPosition.y = this.cameraState.baseY + this.cameraShake.y;
    cameraPosition.z = this.cameraState.baseZ + this.cameraState.panOffsetY;
    unityVector3(cameraPosition, this.camera.position);
    this.scratchEuler.x = this.cameraState.rotationX;
    this.scratchEuler.y = this.cameraState.rotationY;
    this.scratchEuler.z = this.cameraState.angle;
    unityEulerDegrees(this.scratchEuler, this.camera.quaternion);
    const fov = AdvCamera.effectiveFov(this.stageFov(), this.cameraState.zoomRatio);
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const globalTransform = this.readSceneTransform("stage-main")?.current;
    this.scene.matrixAutoUpdate = this.backgroundCaptureScene.matrixAutoUpdate = false;
    if (globalTransform)
      sceneTransformMatrix(
        globalTransform,
        this.coordinateReference(),
        this.coordinateDepth("stage-main"),
        this.scene.matrix,
      );
    else this.scene.matrix.identity();
    this.scene.matrixWorldNeedsUpdate = true;
    this.backgroundCaptureScene.matrix.copy(this.scene.matrix);
    this.backgroundCaptureScene.matrixWorldNeedsUpdate = true;
    this.characterField.updateMatrix();
    const backgroundTransform = this.readSceneTransform("bg-main")?.current;
    for (const field of [this.backgroundField, this.backgroundCaptureField]) {
      field.updateMatrix();
      field.matrixAutoUpdate = false;
      if (backgroundTransform)
        field.matrix.premultiply(
          sceneTransformMatrix(
            backgroundTransform,
            this.coordinateReference(),
            this.coordinateDepth("bg-main"),
            this.sceneTargetMatrix,
          ),
        );
    }
    const characterFieldScale = this.fieldScale("character");
    this.refreshStageNodes(characterFieldScale);
    for (const item of this.characterItems.values()) this.layoutCharacter(item, characterFieldScale);
  }

  private applyBackgroundTint(mesh: BackgroundMesh | null, tint: MutableColor4, brightness: number): void {
    if (!mesh) return;
    // AdvBackgroundField.ApplyBrightness multiplies only the stored
    // SpriteRenderer RGB by brightness and preserves tint alpha.
    const globalTransform = this.screenFilterProvider ? undefined : this.readSceneTransform("stage-main")?.current;
    const transform = this.screenFilterProvider ? undefined : this.readSceneTransform("bg-main")?.current;
    const value = brightness * (globalTransform?.brightness ?? 1) * (transform?.brightness ?? 1);
    mesh.material.color.setRGB(tint.r * value, tint.g * value, tint.b * value);
    mesh.material.opacity = tint.a * (globalTransform?.alpha ?? 1) * (transform?.alpha ?? 1);
  }

  stagePoint(positionType: unknown): Vec3 {
    const key = Number(positionType) || 5;
    return this.stagePointInto(key, { x: 0, y: 0, z: 0 });
  }

  private stagePointInto(key: number, target: Vec3): Vec3 {
    return resolveStoryStagePoint(this.runtime.stage, key, target);
  }

  private focusPointInternal(positionType: unknown): Vec3 {
    return resolveStoryFocusPoint(this.runtime.stage, positionType);
  }

  private stageOffsetInternal(positionType: number): Vec3 {
    const key = Number(positionType) || 0;
    this.stageNodeKeys.add(key);
    let value = this.stageOffsets.get(key);
    if (!value) {
      value = { x: 0, y: 0, z: 0 };
      this.stageOffsets.set(key, value);
    }
    return value;
  }

  private stageNode(positionType: number): Object3D {
    const key = Number(positionType) || 5;
    this.stageNodeKeys.add(key);
    let node = this.stageNodes.get(key);
    if (!node) {
      node = new Object3D();
      node.name = `AdvCharacterStage${key}`;
      this.stageNodes.set(key, node);
      this.characterField.add(node);
    }
    return node;
  }

  private refreshStageNodes(fieldScale = this.fieldScale("character")): void {
    this.scratchEuler.x = 0;
    this.scratchEuler.y = this.cameraState.stageRotationY;
    this.scratchEuler.z = 0;
    for (const key of this.stageNodeKeys) {
      const node = this.stageNode(key);
      const base = this.stagePointInto(key, this.scratchStagePosition);
      const offset = this.stageOffsetInternal(key);
      base.x += offset.x;
      base.y += offset.y;
      base.z += offset.z;
      unityVector3(base, node.position);
      unityEulerDegrees(this.scratchEuler, node.quaternion);
      // AdvCharacterField.ApplyFieldScale scales each of the five stage
      // transforms, not the character-field root.
      node.scale.setScalar(fieldScale);
    }
  }

  private layoutCharacter(item: CharacterLayout, fieldScale = this.fieldScale("character")): void {
    const profile = item.entry.profile || {};
    const placement = this.characterPlacement(item);
    const basePosition = vec3(
      profile.basePosition,
      this.runtime.stage.characterBasePosition ?? ZERO_VEC3,
      this.scratchCharacterBasePosition,
    );
    const framing = profile.framing ? this.characterFraming(item) : undefined;
    const framingScale =
      framing?.eyeSpan && profile.framing?.eyeSpan
        ? profile.framing.eyeSpan / framing.eyeSpan
        : framing && profile.framing
          ? (profile.framing.head.y - profile.framing.stomach.y) / Math.max(0.001, framing.head.y - framing.stomach.y)
          : 1;
    const scale = placement ? placement.scale : Math.max(0.001, finite(profile.baseScale, 1.6)) * framingScale;
    const authoredPosition = item.worldPosition ?? placement?.position;
    const expectedParent = this.stageNode(item.positionType);
    if (item.node.parent !== expectedParent) expectedParent.add(item.node);
    if (authoredPosition) {
      // Absolute adapter coordinates are resolved into the same authored ADV
      // field basis as native stage points. Dynamic field/stage transforms stay
      // on the parent nodes, so shake, tilt and camera movement affect both
      // placement modes through the regular scene graph.
      const fieldPosition = this.fieldPosition("character", this.scratchCharacterPosition);
      const stagePosition = this.stagePointInto(item.positionType, this.scratchStagePosition);
      basePosition.x = (authoredPosition.x + item.offset.x - fieldPosition.x - stagePosition.x) / fieldScale;
      basePosition.y = (authoredPosition.y + item.offset.y - fieldPosition.y - stagePosition.y) / fieldScale;
      basePosition.z = (authoredPosition.z + item.offset.z - fieldPosition.z - stagePosition.z) / fieldScale;
    } else {
      basePosition.x += item.offset.x / fieldScale;
      basePosition.y += item.offset.y / fieldScale;
      basePosition.z += item.offset.z / fieldScale;
    }
    unityVector3(basePosition, item.node.position);
    item.node.scale.set(scale * item.facing, scale, scale);
    this.scratchEuler.x = 0;
    this.scratchEuler.y = 0;
    this.scratchEuler.z = item.roleAngle;
    unityEulerDegrees(this.scratchEuler, item.node.quaternion);
    if (placement) {
      unityEulerDegrees(this.coordinateReference().rotation ?? ZERO_VEC3, this.sceneReferenceRotation);
      item.node.quaternion.premultiply(this.sceneReferenceRotation);
    }
    item.node.matrixAutoUpdate = false;
    item.node.updateMatrix();
    const transform = this.readSceneTransform(item.target)?.current;
    if (transform) {
      expectedParent.updateMatrix();
      this.characterField.updateMatrix();
      this.sceneParentMatrix.multiplyMatrices(this.characterField.matrix, expectedParent.matrix);
      this.sceneParentInverse.copy(this.sceneParentMatrix).invert();
      this.scenePivot.copy(item.node.position).applyMatrix4(this.sceneParentMatrix);
      sceneTransformMatrix(
        transform,
        this.coordinateReference(),
        this.coordinateDepth(item.target),
        this.sceneTargetMatrix,
        this.scenePivot,
      );
      item.node.matrix
        .premultiply(this.sceneParentMatrix)
        .premultiply(this.sceneTargetMatrix)
        .premultiply(this.sceneParentInverse);
    }
    item.node.matrixWorldNeedsUpdate = true;
    const origin =
      framing && profile.framing
        ? {
            x: framing.head.x - profile.framing.head.x / framingScale,
            y: framing.head.y - profile.framing.head.y / framingScale,
          }
        : placement?.origin;
    item.surface.position.set(-(origin?.x ?? 0), -(origin?.y ?? 0), 0);
    item.surface.updateMatrix();
  }

  private characterFraming(item: Pick<CharacterLayout, "model" | "entry">): {
    head: Vec3;
    stomach: Vec3;
    eyeSpan?: number;
  } {
    let value = this.nativeCharacterFraming.get(item.model);
    if (!value) {
      const anchors = item.model.framingAnchors?.();
      const authored = item.entry.profile?.anchors;
      const bounds = item.model.drawableBounds(true) ?? item.model.canvasBounds();
      const center = bounds.x + bounds.width / 2;
      value = {
        ...(anchors?.eyeSpan ? { eyeSpan: anchors.eyeSpan } : {}),
        head: vec3(authored?.head?.position ?? anchors?.head, { x: center, y: bounds.y + bounds.height * 0.84, z: 0 }),
        stomach: vec3(authored?.stomach?.position ?? anchors?.stomach, {
          x: center,
          y: bounds.y + bounds.height * 0.62,
          z: 0,
        }),
      };
      this.nativeCharacterFraming.set(item.model, value);
    }
    return value;
  }

  private spritePlaneProjection(layer: "background" | "foreground"): Matrix4 {
    const reference = this.coordinateReference(),
      depth = this.coordinateDepth(layer === "background" ? "bg-main" : "stage-main");
    const size = scenePlaneSize(reference, depth);
    unityEulerDegrees(reference.rotation ?? ZERO_VEC3, this.sceneReferenceRotation);
    unityVector3(reference.position, this.scenePivot);
    this.spritePlaneMatrix.compose(this.scenePivot, this.sceneReferenceRotation, this.renderWorldPosition.set(1, 1, 1));
    const aspect = finite(record(this.runtime.layout).designViewportAspect, this.camera.aspect);
    this.sceneTargetMatrix.makeScale((size.height * aspect) / 2, size.height / 2, 1).setPosition(0, 0, -depth);
    this.spritePlaneMatrix.multiply(this.sceneTargetMatrix);
    return this.spriteProjection
      .copy(this.camera.projectionMatrix)
      .multiply(this.camera.matrixWorldInverse)
      .multiply(this.scene.matrixWorld)
      .multiply(this.spritePlaneMatrix);
  }

  private characterProjection(item: StoryCharacter, matrix: Matrix4): void {
    matrix
      .copy(this.camera.projectionMatrix)
      .multiply(this.camera.matrixWorldInverse)
      .multiply(item.surface.matrixWorld);
  }

  private characterCanvasBounds(item: CharacterLayout): ThreeCharacterBounds {
    const bounds = item.model.canvasBounds(),
      base = record(record(item.entry.profile).placement);
    const layout = { ...base, ...record(record(base.positions)[String(item.positionType)]) };
    const padding = Array.isArray(layout.padding) ? layout.padding : [];
    if (!padding.length) return bounds;
    const unit = Math.max(0.000001, item.model.pixelsPerUnit);
    const top = finite(padding[0]) / unit,
      right = finite(padding[1]) / unit,
      bottom = finite(padding[2]) / unit,
      left = finite(padding[3]) / unit;
    return {
      x: bounds.x - left,
      y: bounds.y - bottom,
      width: Math.max(0.000001, bounds.width + left + right),
      height: Math.max(0.000001, bounds.height + top + bottom),
    };
  }

  private characterPlacement(item: CharacterLayout): { position: Vec3; origin: Vec3; scale: number } | undefined {
    const base = record(item.entry.profile).placement;
    if (!base || typeof base !== "object") return undefined;
    let cache = this.placementCache.get(item);
    if (!cache || cache.stage !== this.runtime.stage) {
      cache = { stage: this.runtime.stage, positions: new Map() };
      this.placementCache.set(item, cache);
    }
    let placement = cache.positions.get(item.positionType);
    if (!placement) {
      const layout = { ...record(base), ...record(record(record(base).positions)[String(item.positionType)]) };
      const bounds = this.characterCanvasBounds(item);
      const fit = resolveStoryPlaneLayout(layout as StoryPlaneLayout, bounds.width, bounds.height);
      const reference = { ...this.coordinateReference(), width: fit.referenceWidth, height: fit.referenceHeight };
      const depth = this.coordinateDepth(item.target),
        unit = scenePlaneSize(reference, depth).height / reference.height;
      const scale = fit.scale * unit,
        center = { ...scenePointFromPixels(reference, fit.x, fit.y, depth) };
      if (record(layout).anchor === "stage") {
        const slot = this.stagePoint(item.positionType);
        center.x += slot.x;
        center.y += slot.y;
        center.z += slot.z;
      }
      placement = {
        position: center,
        origin: { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2, z: 0 },
        scale: scale / Math.max(0.001, finite(this.runtime.stage.characterFieldScale, 1)),
      };
      cache.positions.set(item.positionType, placement);
    }
    return placement;
  }

  private characterAuthoredWorldPosition(item: StoryCharacter): Vec3 {
    const position = item.worldPosition ?? this.characterPlacement(item)?.position;
    if (position) return { ...position };
    const profile = item.entry.profile || {};
    const base = vec3(profile.basePosition, this.runtime.stage.characterBasePosition ?? ZERO_VEC3);
    const field = this.fieldPosition("character", { x: 0, y: 0, z: 0 });
    const stage = this.stagePoint(item.positionType);
    const fieldScale = this.fieldScale("character");
    return {
      x: field.x + stage.x + base.x * fieldScale + item.offset.x,
      y: field.y + stage.y + base.y * fieldScale + item.offset.y,
      z: field.z + stage.z + base.z * fieldScale + item.offset.z,
    };
  }

  private logicalCharacterByTarget(target: string, expectedIdentity?: string): LogicalCharacterState | null {
    const identity = expectedIdentity || this.characterControllerIdentities.get(target);
    return identity ? this.logicalCharacterStates.get(identity) || null : null;
  }

  private logicalCharacterAtPosition(positionType: number): LogicalCharacterState | null {
    for (const state of this.logicalCharacterStates.values()) {
      if (state.visible && state.positionType === positionType) return state;
    }
    return null;
  }

  private logicalCharacterPresentationDefaults(
    entry: StoryCharacterEntry,
    cmd: AdvCommand,
  ): {
    motionName: string;
    expressionName: string;
    fadeInSeconds: number;
  } {
    return {
      motionName: firstString(
        cmd.characterPresentation?.motionName,
        cmd.motionName,
        entry.profile?.defaultMotionName,
        record(entry.runtime).defaultMotionName,
      ),
      expressionName: firstString(
        cmd.characterPresentation?.expressionName,
        cmd.expressionName,
        entry.profile?.defaultExpressionName,
        record(entry.runtime).defaultExpressionName,
      ),
      fadeInSeconds: finite(
        cmd.characterPresentation?.fadeInSeconds,
        finite(entry.profile?.presentationFadeInSeconds, finite(record(entry.runtime).presentationFadeInSeconds)),
      ),
    };
  }

  private newLogicalCharacterState(
    cmd: AdvCommand,
    target: string,
    identity: string,
    positionType: number,
  ): LogicalCharacterState {
    const entry = cmd.characterModel as StoryCharacterEntry;
    const blurIntensities = this.characterBlurIntensities;
    const defaults = this.logicalCharacterPresentationDefaults(entry, cmd);
    const initialWorldPosition =
      worldPosition(cmd.characterWorldTransition?.from) ??
      worldPosition(cmd.characterWorldPosition) ??
      worldPosition(cmd.characterWorldTransition?.to);
    const presentation: AdvCharacterPresentationEvent[] = [];
    if (defaults.motionName) presentation.push({ kind: "motion", name: defaults.motionName });
    if (defaults.expressionName) presentation.push({ kind: "expression", name: defaults.expressionName });
    return {
      target,
      identity,
      controllerIdentity: identity,
      characterKey: String(cmd.characterKey || ""),
      visible: true,
      speculative: false,
      entry,
      positionType,
      worldPosition: initialWorldPosition ? { ...initialWorldPosition } : null,
      offset: { x: 0, y: 0, z: 0 },
      alpha: 1,
      brightness: 1,
      facing: 1,
      roleAngle: 0,
      angle: 0,
      bodyAngle: 0,
      angleOverride: false,
      lookX: 0,
      lookY: 0,
      lookOriginalX: 0,
      lookOriginalY: 0,
      lookOverride: false,
      get blurIntensity() {
        return blurIntensities.get(this.positionType) ?? 0;
      },
      set blurIntensity(value: number) {
        if (blurIntensities.has(this.positionType)) blurIntensities.set(this.positionType, value);
      },
      sortingOrder: Number.isFinite(Number(cmd.characterRenderOrder)) ? Number(cmd.characterRenderOrder) : 0,
      rimLight: {
        enabled: false,
        color: { r: 1, g: 1, b: 1, a: 1 },
        shadowIntensity: 0.8,
      },
      presentation,
      currentMotionName: defaults.motionName,
      parameterLoopName: "",
      parameterLoopTimeline: this.newParameterLoopTimeline(),
      currentMotionFadeInSeconds: defaults.motionName ? defaults.fadeInSeconds : undefined,
      currentExpressionName: defaults.expressionName,
      currentExpressionFadeInSeconds: defaults.expressionName ? defaults.fadeInSeconds : undefined,
      activeExpressionName: defaults.expressionName,
      activeExpressionFadeInSeconds: defaults.expressionName ? defaults.fadeInSeconds : undefined,
      pendingPausedMotion: null,
      pendingPausedExpression: null,
      lipSync: {
        enabled: false,
        source: "none",
        timedMode: "oscillating",
        holdOpenLevel: 0,
        timedRemaining: 0,
        voiceRemaining: 0,
        voiceSpeed: 1,
        voiceMultiplier: 1,
        voiceExpiresAtSeconds: 0,
        stopRemaining: 0,
        speed: 1,
        multiplier: 1,
        timer: 0,
        openScale: 0,
        isOpen: false,
        beforeLevel: 0,
        mouthOpenY: 0,
        mouthForm: 0,
        motionSyncPcm: null,
        dampVelocity: { value: 0 },
        randomSeed: { value: hashSeed(`${cmd.characterKey || ""}:${target}`) },
        sources: [],
      },
      paused: false,
    };
  }

  private resetLogicalCharacterForShow(
    state: LogicalCharacterState,
    cmd: AdvCommand,
    target: string,
    positionType: number,
  ): void {
    const wasShowing = state.visible;
    const defaults = this.logicalCharacterPresentationDefaults(state.entry, cmd);
    const initialWorldPosition =
      worldPosition(cmd.characterWorldTransition?.from) ??
      worldPosition(cmd.characterWorldPosition) ??
      worldPosition(cmd.characterWorldTransition?.to);
    state.target = target;
    state.characterKey = String(cmd.characterKey || state.characterKey);
    state.entry = cmd.characterModel as StoryCharacterEntry;
    state.visible = true;
    state.positionType = positionType;
    state.worldPosition = initialWorldPosition ? { ...initialWorldPosition } : null;
    state.alpha = 1;
    state.angle = 0;
    state.bodyAngle = 0;
    state.angleOverride = false;
    state.lookX = 0;
    state.lookY = 0;
    state.lookOriginalX = 0;
    state.lookOriginalY = 0;
    state.lookOverride = false;
    state.currentMotionName = defaults.motionName;
    state.currentMotionFadeInSeconds = defaults.motionName ? defaults.fadeInSeconds : undefined;
    state.currentExpressionName = defaults.expressionName;
    state.currentExpressionFadeInSeconds = defaults.expressionName ? defaults.fadeInSeconds : undefined;
    state.activeExpressionName = defaults.expressionName;
    state.activeExpressionFadeInSeconds = defaults.expressionName ? defaults.fadeInSeconds : undefined;
    delete state.modelState;
    if (wasShowing) this.recordParameterLoopEvent(state, { kind: "show", atSeconds: this.authoredSeconds() });
    else {
      state.parameterLoopName = "";
      state.parameterLoopTimeline = this.newParameterLoopTimeline();
    }
    state.pendingPausedMotion = null;
    state.pendingPausedExpression = null;
    state.paused = false;
    state.presentation = [
      ...(defaults.motionName ? [{ kind: "motion" as const, name: defaults.motionName }] : []),
      ...(defaults.expressionName ? [{ kind: "expression" as const, name: defaults.expressionName }] : []),
    ];
  }

  private logicalPresentationEvent(state: LogicalCharacterState, event: AdvCharacterPresentationEvent): void {
    state.presentation = [...state.presentation, { ...event }];
  }

  private recordParameterLoopEvent(
    state: { parameterLoopTimeline?: ThreeParameterLoopTimeline },
    event: ThreeParameterLoopTimelineEvent,
  ): void {
    state.parameterLoopTimeline = {
      events: [...(state.parameterLoopTimeline?.events ?? []), event],
      atSeconds: event.atSeconds,
    };
  }

  private newParameterLoopTimeline(): ThreeParameterLoopTimeline {
    const atSeconds = this.authoredSeconds();
    return { events: [{ kind: "speed", rate: this.playbackSpeedRate, atSeconds }], atSeconds };
  }

  private captureParameterLoopTimeline(timeline?: ThreeParameterLoopTimeline): ThreeParameterLoopTimeline {
    return { events: timeline?.events.map((event) => ({ ...event })) ?? [], atSeconds: this.authoredSeconds() };
  }

  private logicalCharacterSnapshot(state: LogicalCharacterState): AdvSeekCharacterSnapshot {
    return {
      ...state,
      entry: state.entry,
      offset: { ...state.offset },
      worldPosition: state.worldPosition ? { ...state.worldPosition } : null,
      rimLight: clonePlain(state.rimLight),
      presentation: state.presentation.map((event) => ({ ...event })),
      parameterLoopTimeline: this.captureParameterLoopTimeline(state.parameterLoopTimeline),
      lipSync: {
        ...state.lipSync,
        motionSyncPcm: null,
        sources: [],
        dampVelocity: { ...state.lipSync.dampVelocity },
        randomSeed: { ...state.lipSync.randomSeed },
      },
    };
  }

  private restoreLogicalCharacterState(snapshot: AdvSeekCharacterSnapshot): LogicalCharacterState {
    const blurIntensities = this.characterBlurIntensities;
    return {
      ...snapshot,
      get blurIntensity() {
        return blurIntensities.get(this.positionType) ?? 0;
      },
      set blurIntensity(value: number) {
        if (blurIntensities.has(this.positionType)) blurIntensities.set(this.positionType, value);
      },
      entry: snapshot.entry,
      offset: { ...snapshot.offset },
      worldPosition: snapshot.worldPosition ? { ...snapshot.worldPosition } : null,
      presentation: snapshot.presentation.map((event) => ({ ...event })),
      parameterLoopTimeline: snapshot.parameterLoopTimeline
        ? {
            ...snapshot.parameterLoopTimeline,
            events: snapshot.parameterLoopTimeline.events.map((event) => ({ ...event })),
          }
        : undefined,
      rimLight: clonePlain(snapshot.rimLight),
      lipSync: {
        ...snapshot.lipSync,
        motionSyncPcm: null,
        sources: [],
        dampVelocity: { ...snapshot.lipSync.dampVelocity },
        randomSeed: { ...snapshot.lipSync.randomSeed },
      },
    };
  }

  private beginCharacterLoad(target: string, cmd: AdvCommand): { scene: number; target: number; signal: AbortSignal } {
    this.cancelCharacterOwnedTweens(target);
    this.cancelPendingAngleWait(target);
    this.cancelPendingLookWait(target);
    this.cancelPendingCharacterLoadController(target);
    this.releaseStagedCharacter(target);
    this.pendingCharacterPlacements.delete(target);
    this.pendingCharacterWorldPositions.delete(target);
    const targetToken = ++this.characterLoadSequence;
    this.characterLoadTokens.set(target, targetToken);
    const entry = cmd.characterModel as StoryCharacterEntry | undefined;
    this.pendingCharacterCommands.begin(
      target,
      targetToken,
      firstString(entry?.profile?.defaultExpressionName, record(entry?.runtime).defaultExpressionName),
      this.playbackSpeedRate,
      this.authoredSeconds(),
    );
    this.characterPresentationHistory.set(target, []);
    const controller = new AbortController();
    const detach = this.bindControllerToSignal(controller, this.lifecycleController.signal);
    this.pendingCharacterLoadControllers.set(target, { token: targetToken, controller, detach });
    return { scene: this.sceneGeneration, target: targetToken, signal: controller.signal };
  }

  private invalidateCharacterLoad(target: string): void {
    this.cancelPendingAngleWait(target);
    this.cancelPendingLookWait(target);
    this.releaseStagedCharacter(target);
    this.pendingCharacterPlacements.delete(target);
    this.pendingCharacterWorldPositions.delete(target);
    this.pendingCharacterCommands.invalidate(target);
    this.cancelPendingCharacterLoadController(target);
    this.characterLoadTokens.set(target, ++this.characterLoadSequence);
  }

  private cancelPendingCharacterLoadController(target: string, token?: number): void {
    const pending = this.pendingCharacterLoadControllers.get(target);
    if (!pending || (token != null && pending.token !== token)) return;
    this.pendingCharacterLoadControllers.delete(target);
    pending.detach();
    pending.controller.abort();
  }

  private completePendingCharacterLoadController(target: string, token: number): void {
    const pending = this.pendingCharacterLoadControllers.get(target);
    if (!pending || pending.token !== token) return;
    this.pendingCharacterLoadControllers.delete(target);
    pending.detach();
  }

  private releaseStagedCharacter(target: string, expected?: StoryCharacter): void {
    const staged = this.stagedCharacterItems.get(target);
    if (!staged || (expected && staged.item !== expected)) return;
    this.stagedCharacterItems.delete(target);
    this.cancelCharacterModelRecovery(staged.item);
    staged.item.angleTweenController?.abort();
    staged.item.lookTweenController?.abort();
    staged.item.node.removeFromParent();
    this.releaseCharacterModelSafely(staged.item, "staged character release");
  }

  private stageCharacter(target: string, token: number, item: StoryCharacter): boolean {
    if (token !== this.characterLoadTokens.get(target)) return false;
    this.releaseStagedCharacter(target);
    this.stagedCharacterItems.set(target, { token, item });
    return true;
  }

  private commitStagedCharacter(target: string, token: number, item: StoryCharacter): boolean {
    const staged = this.stagedCharacterItems.get(target);
    if (!staged || staged.token !== token || staged.item !== item) return false;
    this.stagedCharacterItems.delete(target);
    const identity = this.pendingCharacterPlacements.get(target)?.identity;
    this.pendingCharacterPlacements.delete(target);
    this.registerVisibleCharacter(target, item);
    const resolvedIdentity =
      identity || firstString(item.characterKey, item.entry.url, record(item.entry.runtime).modelUrl, target);
    // CharacterIn captures the controller it started with, but a Costume can
    // change the loader's selected TargetName+AssetIndex while this browser
    // model is still loading. Preserve that newer selection just as the
    // native loader's asset-index map does.
    const selectedIdentity = this.characterControllerIdentities.get(target);
    if (!selectedIdentity || selectedIdentity === resolvedIdentity) {
      this.characterControllerIdentities.set(target, resolvedIdentity);
    }
    const existing = this.cachedCharacterControllers.get(resolvedIdentity);
    if (existing && existing !== item && this.speculativeCharacterControllers.get(resolvedIdentity) === existing) {
      // Episode warmup may have started just after CharacterIn checked the
      // single-flight map. The command-owned controller has already consumed
      // the live pending presentation, so it wins; dispose the never-visible
      // speculative duplicate before replacing the cache entry.
      this.speculativeCharacterControllers.delete(resolvedIdentity);
      this.cachedCharacterControllers.delete(resolvedIdentity);
      this.releaseUnownedPreloadedCharacter(existing, "speculative character superseded by CharacterIn");
    }
    this.cachedCharacterControllers.set(resolvedIdentity, item);
    this.trimIdleResidentControllers(resolvedIdentity);
    this.completePendingCharacterLoadController(target, token);
    return true;
  }

  /**
   * Keep the currently visible controller alive until its replacement is
   * renderer-ready. Replacing the map entry is the actual visibility switch;
   * cached controllers remain owned by their TargetName+AssetIndex identity.
   */
  private registerVisibleCharacter(target: string, item: StoryCharacter): void {
    const previous = this.characterItems.get(target);
    if (previous && previous !== item) {
      previous.model.setClockSuspended?.(true);
      this.characterFadeCoordinator.cancel(previous.positionType);
      this.characterItems.delete(target);
    }
    item.model.setClockSuspended?.(this.authoredClockHeld());
    registerCharacterItem(this.characterItems, target, item, () => this.layoutCharacter(item));
  }

  private cachedCharacterController(target: string): StoryCharacter | null {
    const identity = this.characterControllerIdentities.get(target);
    return this.cachedCharacterControllerByIdentity(identity);
  }

  private cachedCharacterControllerByIdentity(identity: string | undefined): StoryCharacter | null {
    if (!identity) return null;
    const item = this.cachedCharacterControllers.get(identity) || null;
    // The first authored command that addresses a prepared controller makes
    // it live. Stop counting it as speculative immediately so a concurrent
    // CharacterIn cannot race pool bookkeeping.
    if (item) {
      this.speculativeCharacterControllers.delete(identity);
    }
    return item;
  }

  private discardSpeculativeCharacter(identity: string, item: StoryCharacter, reason: string): void {
    if (this.speculativeCharacterControllers.get(identity) !== item) return;
    this.speculativeCharacterControllers.delete(identity);
    if (this.cachedCharacterControllers.get(identity) === item) {
      this.cachedCharacterControllers.delete(identity);
    }
    this.discardedCharacterPreloadIdentities.add(identity);
    this.cancelCharacterModelRecovery(item);
    item.angleTweenController?.abort();
    item.lookTweenController?.abort();
    item.node.removeFromParent();
    void this.releaseCharacterModelSafely(item, reason);
  }

  private releaseUnownedPreloadedCharacter(item: StoryCharacter, reason: string): void {
    this.cancelCharacterModelRecovery(item);
    item.angleTweenController?.abort();
    item.lookTweenController?.abort();
    item.node.removeFromParent();
    void this.releaseCharacterModelSafely(item, reason);
  }

  private characterCacheLimit(): number {
    const configured = Math.max(1, Math.floor(finite(this.runtime.characterPreloadCacheMax, 8)));
    const episodeLimit = this.episodeCharacterControllerCap;
    return episodeLimit == null ? configured : Math.max(1, Math.min(configured, episodeLimit));
  }

  private isProtectedCharacterController(identity: string, item: StoryCharacter, keepIdentity?: string): boolean {
    if (identity === keepIdentity) return true;
    if ([...this.characterItems.values()].some((visible) => visible === item)) return true;
    if (this.characterControllerIdentities.get(item.target) === identity) return true;
    if (this.stagedCharacterItems.get(item.target)?.item === item) return true;
    for (const pending of this.pendingCharacterPlacements.values()) {
      if (pending.identity === identity) return true;
    }
    return this.characterModelRecoveryStates.has(item);
  }

  /** Keep one total resident-controller budget for speculative and command In ownership. */
  private trimIdleResidentControllers(keepIdentity?: string): void {
    let overflow = this.cachedCharacterControllers.size + this.characterPreloads.size - this.characterCacheLimit();
    if (overflow <= 0) return;
    for (const [identity, item] of [...this.cachedCharacterControllers]) {
      if (overflow <= 0) break;
      if (this.isProtectedCharacterController(identity, item, keepIdentity)) continue;
      this.cachedCharacterControllers.delete(identity);
      this.speculativeCharacterControllers.delete(identity);
      this.releaseUnownedPreloadedCharacter(item, "character cache pressure");
      overflow -= 1;
    }
  }

  get characterCacheStats(): {
    readonly configuredCap: number;
    readonly residentControllers: number;
    readonly inFlightPreloads: number;
    readonly visibleControllers: number;
    readonly protectedControllers: number;
    readonly idleControllers: number;
  } {
    let protectedControllers = 0;
    for (const [identity, item] of this.cachedCharacterControllers) {
      if (this.isProtectedCharacterController(identity, item)) protectedControllers += 1;
    }
    return {
      configuredCap: this.characterCacheLimit(),
      residentControllers: this.cachedCharacterControllers.size,
      inFlightPreloads: this.characterPreloads.size,
      visibleControllers: this.characterItems.size,
      protectedControllers,
      idleControllers: this.cachedCharacterControllers.size - protectedControllers,
    };
  }

  private discardAllSpeculativeCharacters(reason: string): void {
    // In-flight builders already observe context generation and retry after
    // restoration. Keep their promise alive so a blocking initial warmup does
    // not turn a transient WebGL loss into a story-load failure.
    for (const [identity, item] of [...this.speculativeCharacterControllers]) {
      this.discardSpeculativeCharacter(identity, item, reason);
    }
  }

  private ownsCharacterController(item: StoryCharacter): boolean {
    if (this.characterItems.get(item.target) === item) return true;
    for (const cached of this.cachedCharacterControllers.values()) {
      if (cached === item) return true;
    }
    for (const staged of this.stagedCharacterItems.values()) {
      if (staged.item === item) return true;
    }
    return false;
  }

  private selectedPendingCharacterToken(target: string): number | null {
    const pending = this.pendingCharacterPlacements.get(target);
    const identity = this.characterControllerIdentities.get(target);
    if (
      !pending ||
      !identity ||
      pending.identity !== identity ||
      this.characterLoadTokens.get(target) !== pending.token
    ) {
      return null;
    }
    return pending.token;
  }

  private async markPendingCharacterFadeInStarted(target: string, placement: PendingCharacterPlacement): Promise<void> {
    if (placement.fadeInDurationSeconds <= 0) return;
    const transitionSignal = this.transitionController.signal;
    for (let frame = 0; frame < UNITY_CHARACTER_FADE_DELAY_FRAMES; frame += 1)
      if (!(await this.waitAuthoredFrame(transitionSignal))) return;
    if (
      this.ownsCharacterTransition(transitionSignal) &&
      this.pendingCharacterPlacements.get(target) === placement &&
      this.characterLoadTokens.get(target) === placement.token
    ) {
      placement.fadeInStartedAtSeconds = this.authoredSeconds();
    }
  }

  private pendingCharacterFadeInAlpha(target: string, token: number, atSeconds: number): number {
    const placement = this.pendingCharacterPlacements.get(target);
    if (!placement || placement.token !== token) return 1;
    const duration = Math.max(0, placement.fadeInDurationSeconds);
    if (duration <= 0) return 1;
    if (placement.fadeInStartedAtSeconds == null) return 0;
    return clamp((atSeconds - placement.fadeInStartedAtSeconds) / duration);
  }

  private readonly portraitReplacementGenerations = new WeakMap<StoryCharacter, number>();
  private portraitEntry(entry: StoryCharacterEntry, source: string): StoryCharacterEntry {
    return {
      ...entry,
      runtime: { ...this.normalizeCharacterModelEntry(entry).runtime, format: "static-portrait", imageUrl: source },
    };
  }
  private async replacePortrait(
    item: StoryCharacter,
    entry: StoryCharacterEntry,
    signal?: AbortSignal,
  ): Promise<boolean> {
    if (!(item.model instanceof StaticPortraitModel)) return false;
    const generation = (this.portraitReplacementGenerations.get(item) ?? 0) + 1;
    this.portraitReplacementGenerations.set(item, generation);
    const previous = item.model,
      contextGeneration = this.contextRestoreGeneration;
    const replacement = await this.createCharacterModel(item.target, entry, signal ?? new AbortController().signal);
    if (!replacement) return false;
    if (
      signal?.aborted ||
      this.destroyed ||
      this.contextLost ||
      contextGeneration !== this.contextRestoreGeneration ||
      this.portraitReplacementGenerations.get(item) !== generation ||
      item.model !== previous ||
      !this.ownsCharacterController(item)
    ) {
      await this.disposeCharacterModelSafely(replacement, "superseded portrait replacement", item.target);
      return false;
    }
    this.cancelCharacterModelRecovery(item);
    item.entry = entry;
    item.model = replacement;
    this.placementCache.delete(item);
    this.layoutCharacter(item);
    await this.disposeCharacterModelSafely(previous, "portrait replacement", item.target);
    return true;
  }
  async replaceCharacterImage(target: string, source: string, signal?: AbortSignal): Promise<boolean> {
    const identity = this.characterControllerIdentities.get(target);
    const logical = identity ? this.logicalCharacterStates.get(identity) : undefined;
    if (this.seekIndexCompilationActive) {
      if (!logical || !this.normalizeCharacterModelEntry(logical.entry).runtime?.imageUrl) return false;
      logical.entry = this.portraitEntry(logical.entry, source);
      return true;
    }
    const item = this.characterItems.get(target);
    if (!item) return false;
    const entry = this.portraitEntry(item.entry, source);
    const replaced = await this.replacePortrait(item, entry, signal);
    if (replaced && logical) logical.entry = entry;
    return replaced;
  }

  /** Mirror AdvEpisodeResourceLoader.SetCharacterAssetIndex for controller lookup. */
  selectCharacterAssetIndex(target: string, assetIndex: number): void {
    const name = String(target || "");
    if (!name) return;
    const previousIdentity = this.characterControllerIdentities.get(name);
    const nextIdentity = `${name}\u0000${Number(assetIndex) || 0}`;
    if (this.seekIndexCompilationActive && previousIdentity && previousIdentity !== nextIdentity) {
      const previous = this.logicalCharacterStates.get(previousIdentity);
      if (previous) previous.visible = false;
    }
    this.characterControllerIdentities.set(name, nextIdentity);
  }

  private cancelPendingLookWait(target: string): void {
    const controller = this.pendingLookWaitControllers.get(target);
    if (!controller) return;
    this.pendingLookWaitControllers.delete(target);
    controller.abort();
  }

  private cancelPendingAngleWait(target: string): void {
    const controller = this.pendingAngleWaitControllers.get(target);
    if (!controller) return;
    this.pendingAngleWaitControllers.delete(target);
    controller.abort();
  }

  private resetCharacterAngleLook(item: StoryCharacter): void {
    this.cancelPendingAngleWait(item.target);
    this.cancelPendingLookWait(item.target);
    item.angleTweenController?.abort();
    item.lookTweenController?.abort();
    item.angleTweenController = null;
    item.lookTweenController = null;
    item.angle = 0;
    item.bodyAngle = 0;
    item.angleOverride = false;
    item.lookX = 0;
    item.lookY = 0;
    item.lookOriginalX = 0;
    item.lookOriginalY = 0;
    item.lookOverride = false;
  }

  private recordCharacterPresentation(target: string, event: AdvCharacterPresentationEvent): void {
    const history = this.characterPresentationHistory.get(target) || [];
    history.push(event);
    this.characterPresentationHistory.set(target, history);
  }

  private hasCharacterPresentationResource(
    entry: StoryCharacterEntry | undefined,
    channel: "motions" | "expressions",
    name: string,
  ): boolean {
    if (!entry || !name) return false;
    const resources = entry[channel];
    // Some embedders provide only model3.json and let character plugin expose its own
    // resource index. A populated prepared catalogue, however, is the exact
    // equivalent of a provider's motion/expression resource maps and can
    // reject an authored typo synchronously before it overwrites pending Show
    // state.
    if (!Array.isArray(resources) || resources.length === 0) return true;
    return resources.some((resource) => String(record(resource).name || "") === name);
  }

  private isCharacterLoadCurrent(
    target: string,
    token: { scene: number; target: number; signal: AbortSignal },
  ): boolean {
    return (
      !this.destroyed &&
      !token.signal.aborted &&
      token.scene === this.sceneGeneration &&
      token.target === this.characterLoadTokens.get(target) &&
      Boolean(this.renderer)
    );
  }

  private normalizeCharacterModelEntry(entry: StoryCharacterEntry): StoryCharacterEntry {
    const source = record(entry);
    const runtime = record(source.runtime);
    const normalizedRuntime: Record<string, unknown> = { ...runtime };
    const aliases = {
      model: firstString(runtime.model, runtime.modelUrl, source.model, source.modelUrl),
      moc: firstString(runtime.moc, source.moc),
      physics: firstString(runtime.physics, source.physics),
      imageUrl: firstString(runtime.imageUrl, source.imageUrl),
      skeleton: firstString(runtime.skeleton, source.skeleton),
      skel: firstString(runtime.skel, source.skel),
      json: firstString(runtime.json, source.json),
      atlas: firstString(runtime.atlas, source.atlas),
      format: firstString(runtime.format, source.format),
    };
    for (const [field, value] of Object.entries(aliases)) {
      if (value) normalizedRuntime[field] = value;
    }
    const textures = Array.isArray(runtime.textures)
      ? runtime.textures
      : Array.isArray(source.textures)
        ? source.textures
        : undefined;
    if (textures) normalizedRuntime.textures = [...textures];
    return {
      ...entry,
      runtime: normalizedRuntime,
    } as StoryCharacterEntry;
  }

  private async createCharacterModel(
    target: string,
    entry: StoryCharacterEntry,
    signal?: AbortSignal,
    ancestry: readonly string[] = [],
  ): Promise<ThreeStoryCharacterModel | null> {
    const normalizedEntry = this.normalizeCharacterModelEntry(entry);
    const source = firstString(
      normalizedEntry.runtime?.model,
      normalizedEntry.runtime?.imageUrl,
      normalizedEntry.runtime?.modelUrl,
    );
    const identity = `${firstString(normalizedEntry.runtime?.format)}:${source}`;
    if (ancestry.length >= 32 || (source && ancestry.includes(identity)))
      throw new TypeError("Cyclic or excessively nested character model");
    const provider = this.characterProviders.find((candidate) => {
      if (!candidate.supports(normalizedEntry) || !isRendererAwareCharacterProvider(candidate)) {
        return false;
      }
      const rendererAware = candidate as ThreeRendererAwareCharacterProvider;
      return typeof rendererAware.supportsRenderer !== "function" || rendererAware.supportsRenderer(this.rendererId);
    }) as ThreeRendererAwareCharacterProvider | undefined;
    if (provider) {
      const renderer = this.renderer;
      if (!renderer) return null;
      const gl = renderer.getContext();
      if (!(gl instanceof WebGL2RenderingContext)) {
        throw new Error("Three character rendering requires WebGL2");
      }
      const providerSignal = signal ?? this.lifecycleController.signal;
      const providerContext: ThreeCharacterProviderContext = {
        renderer: this.rendererId,
        rendererContext: this.createRendererContext(renderer, gl),
        target,
        entry: normalizedEntry,
        resources: this.resources,
        signal: providerSignal,
        children: {
          create: async (id, child) => {
            const model = await this.createCharacterModel(
              `${target}/${id}`,
              child as StoryCharacterEntry,
              providerSignal,
              [...ancestry, identity],
            );
            if (!model) throw new Error(`No character provider accepts component ${id}`);
            return model;
          },
          dispose: (model) => {
            if (!isThreeStoryCharacterModel(model)) throw new TypeError("Invalid child character model");
            return this.disposeCharacterModelSafely(model, "composite component disposal");
          },
        },
      };
      const model = await createRendererCharacterModel(provider, providerContext);
      if (!isThreeStoryCharacterModel(model)) {
        await disposeRendererCharacterModel(provider, model, providerContext);
        throw new TypeError(`Character provider ${provider.id} returned an incompatible model for ${this.rendererId}`);
      }
      this.characterModelDisposers.set(model, () => disposeRendererCharacterModel(provider, model, providerContext));
      model.setMotionSpeed(this.playbackSpeedRate);
      model.setRendererLighting?.(this.characterLightingState);
      return model;
    }

    const portraitUrl = firstString(normalizedEntry.runtime?.imageUrl);
    if (!portraitUrl || !this.staticPortraitFallback) {
      const runtime = record(normalizedEntry.runtime);
      const hasDynamicSource = [
        runtime.model,
        runtime.moc,
        runtime.skeleton,
        runtime.skel,
        runtime.json,
        runtime.atlas,
        runtime.format,
      ].some((value) => firstString(value));
      if (hasDynamicSource) {
        throw new Error(`No renderer-aware character plugin supports model ${target}`);
      }
      return null;
    }
    const renderer = this.renderer;
    if (!renderer) return null;
    const gl = renderer.getContext();
    if (!(gl instanceof WebGL2RenderingContext)) {
      throw new Error("Three character rendering requires WebGL2");
    }
    const runtime = normalizedEntry.runtime;
    const activeStage = record(this.state.stage);
    const model = await StaticPortraitModel.create({
      gl,
      signal,
      imageUrl: portraitUrl,
      resources: this.resources,
      pixelsPerUnit:
        positiveFinite(runtime?.pixelsPerUnit) ??
        positiveFinite(activeStage.characterPixelsPerUnit) ??
        positiveFinite(this.runtime.stage.characterPixelsPerUnit),
      worldHeight:
        positiveFinite(runtime?.worldHeight) ??
        positiveFinite(activeStage.characterCanvasWorldHeight) ??
        positiveFinite(this.runtime.stage.characterCanvasWorldHeight),
      pivot: runtime?.pivot,
      anisotropy: positiveFinite(
        record(this.runtime).characterTextureMaxAnisotropy ?? record(this.runtime).live2dTextureMaxAnisotropy,
      ),
    });
    model?.setMotionSpeed(this.playbackSpeedRate);
    return model;
  }

  private async createPreloadedCharacter(
    cmd: AdvCommand,
    target: string,
    identity: string,
    positionType: number,
    motions: readonly string[],
    expressions: readonly string[],
    signal: AbortSignal,
  ): Promise<StoryCharacter | null> {
    const entry = cmd.characterModel as StoryCharacterEntry | undefined;
    if (!entry) return null;
    // Vega has already scanned every authored In/Motion/Expression for this
    // controller, including defaults only where playback actually invokes
    // them. The renderer must not widen that exact set to the full catalogue.
    const motionNames = new Set(motions.filter(Boolean));
    const expressionNames = new Set(expressions.filter(Boolean));
    const declaredMotionNames = new Set(
      advCharacterMotions(entry)
        .map((animation) => firstString(record(animation).name))
        .filter(Boolean),
    );
    const declaredExpressionNames = new Set(
      advCharacterExpressions(entry)
        .map((animation) => firstString(record(animation).name))
        .filter(Boolean),
    );

    while (!this.destroyed && !signal.aborted) {
      if (!(await this.waitForRenderableContext(signal))) return null;
      if (this.seekIndexCompilationActive || signal.aborted) return null;
      const contextGeneration = this.contextRestoreGeneration;
      let model: ThreeStoryCharacterModel | null = null;
      let item: StoryCharacter | null = null;
      try {
        model = await this.createCharacterModel(target, entry, signal);
        if (!model) return null;
        if (this.destroyed || signal.aborted || !this.isRenderableContextGenerationCurrent(contextGeneration)) {
          this.disposeCharacterModelSafely(model, "stale renderer-ready preload", target);
          if (!signal.aborted && !this.destroyed) continue;
          return null;
        }
        item = new StoryCharacter(
          target,
          String(cmd.characterKey || ""),
          entry,
          model,
          Number(positionType) || 5,
          this.characterBlurIntensities,
        );
        const normalizedEntry = this.normalizeCharacterModelEntry(entry);
        const modelIdentity = firstString(
          normalizedEntry.runtime?.model,
          normalizedEntry.runtime?.moc,
          normalizedEntry.runtime?.skeleton,
          normalizedEntry.runtime?.skel,
          normalizedEntry.runtime?.json,
          normalizedEntry.runtime?.imageUrl,
        );
        item.lipSync.randomSeed.value = hashSeed(`${cmd.characterKey || modelIdentity}:${target}`);
        item.alpha = 0;
        this.layoutCharacter(item);
        await this.configureModelMultiplyTexture(model, this.stageMultiplyTextureVersion);
        const selectedMotions = [...motionNames].filter(
          (name) => model!.hasMotion(name) || declaredMotionNames.has(name),
        );
        const selectedExpressions = [...expressionNames].filter((name) =>
          typeof model!.hasExpression === "function" ? model!.hasExpression(name) : declaredExpressionNames.has(name),
        );
        const [preparedMotions, preparedExpressions] = await Promise.all([
          Promise.all(selectedMotions.map((name) => model!.prepareMotion(name))),
          Promise.all(selectedExpressions.map((name) => model!.prepareExpression(name))),
        ]);
        for (let index = 0; index < selectedMotions.length; index += 1) {
          const name = selectedMotions[index]!;
          if (!preparedMotions[index]) {
            throw new Error(`Character motion ${name} could not be prepared`);
          }
        }
        for (let index = 0; index < selectedExpressions.length; index += 1) {
          const name = selectedExpressions[index]!;
          if (!preparedExpressions[index]) {
            throw new Error(`Character expression ${name} could not be prepared`);
          }
        }
        const preparedMotionNames = new Set(selectedMotions);
        const preparedExpressionNames = new Set(selectedExpressions);
        for (const name of preparedMotionNames) item.warmedMotionNames.add(name);
        for (const name of selectedExpressions) {
          item.warmedExpressionNames.add(name);
        }
        const presentationFadeIn = finite(
          entry.profile?.presentationFadeInSeconds,
          finite(record(entry.runtime).presentationFadeInSeconds, 0),
        );
        const initialMotionName = firstString(
          cmd.characterPresentation?.motionName,
          cmd.motionName,
          entry.profile?.defaultMotionName,
          record(entry.runtime).defaultMotionName,
        );
        const initialExpressionName = firstString(
          cmd.characterPresentation?.expressionName,
          cmd.expressionName,
          entry.profile?.defaultExpressionName,
          record(entry.runtime).defaultExpressionName,
        );
        const defaultMotionName = entry.profile?.playDefaultMotionBeforePresentation
          ? firstString(entry.profile?.defaultMotionName, record(entry.runtime).defaultMotionName)
          : "";
        if (
          defaultMotionName &&
          defaultMotionName !== initialMotionName &&
          preparedMotionNames.has(defaultMotionName)
        ) {
          if (!model.playMotion(defaultMotionName, presentationFadeIn)) {
            throw new Error(`Prepared character motion ${defaultMotionName} could not start`);
          }
          item.currentMotionName = defaultMotionName;
          item.currentMotionFadeInSeconds = presentationFadeIn;
        }
        if (
          initialMotionName &&
          preparedMotionNames.has(initialMotionName) &&
          !model.playMotion(initialMotionName, presentationFadeIn)
        ) {
          throw new Error(`Prepared character motion ${initialMotionName} could not start`);
        }
        if (initialMotionName && preparedMotionNames.has(initialMotionName)) {
          item.currentMotionName = initialMotionName;
          item.currentMotionFadeInSeconds = presentationFadeIn;
        }
        if (
          initialExpressionName &&
          preparedExpressionNames.has(initialExpressionName) &&
          !model.playExpression(initialExpressionName, presentationFadeIn)
        ) {
          throw new Error(`Prepared character expression ${initialExpressionName} could not start`);
        }
        if (initialExpressionName && preparedExpressionNames.has(initialExpressionName)) {
          item.currentExpressionName = initialExpressionName;
          item.currentExpressionFadeInSeconds = presentationFadeIn;
          item.activeExpressionName = initialExpressionName;
          item.activeExpressionFadeInSeconds = presentationFadeIn;
        }
        model.primeInitialFrame(this.characterParameterFrame(item));
        await this.waitForCharacterFirstDraw(item, contextGeneration, signal);
        if (this.destroyed || signal.aborted || !this.isRenderableContextGenerationCurrent(contextGeneration)) {
          this.releaseUnownedPreloadedCharacter(item, "stale prepared character");
          if (!signal.aborted && !this.destroyed) continue;
          return null;
        }
        const existing = this.cachedCharacterControllers.get(identity);
        if (existing) {
          this.releaseUnownedPreloadedCharacter(item, "duplicate prepared character");
          return existing;
        }
        this.cachedCharacterControllers.set(identity, item);
        this.speculativeCharacterControllers.set(identity, item);
        return item;
      } catch (error) {
        if (item) {
          this.releaseUnownedPreloadedCharacter(item, "failed character preload");
        } else if (model) {
          this.disposeCharacterModelSafely(model, "failed character preload", target);
        }
        if (!signal.aborted && !this.destroyed && !this.isRenderableContextGenerationCurrent(contextGeneration)) {
          continue;
        }
        throw error;
      }
    }
    return null;
  }

  private waitForCharacterFirstDraw(
    item: StoryCharacter,
    contextGeneration: number,
    signal: AbortSignal,
  ): Promise<void> {
    if (signal.aborted) {
      return Promise.reject(sceneAbortError(`Character ${item.target} preload was aborted`));
    }
    return new Promise<void>((resolve, reject) => {
      const aborted = () =>
        this.settleCharacterRenderPrime(state, sceneAbortError(`Character ${item.target} preload was aborted`));
      signal.addEventListener("abort", aborted, { once: true });
      const state: CharacterRenderPrimeState = {
        item,
        contextGeneration,
        detach: () => signal.removeEventListener("abort", aborted),
        resolve,
        reject,
        fence: null,
      };
      this.characterRenderPrimes.set(item, state);
    });
  }

  private settleCharacterRenderPrime(state: CharacterRenderPrimeState, error?: unknown): void {
    if (this.characterRenderPrimes.get(state.item) !== state) return;
    this.characterRenderPrimes.delete(state.item);
    if (state.fence && this.renderer) {
      (this.renderer.getContext() as WebGL2RenderingContext).deleteSync(state.fence);
      state.fence = null;
    }
    state.detach();
    if (error === undefined) state.resolve();
    else state.reject(error);
  }

  private createRendererContext(
    renderer: WebGLRenderer,
    gl: WebGL2RenderingContext,
    effectTarget?: ThreeRendererEffectTarget,
  ): ThreeRendererContext {
    return {
      gl,
      threeRenderer: renderer,
      rendererId: this.rendererId,
      rendererAliases: [LEGACY_HANEOKA_THREE_RENDERER_ID],
      profile: this.profile,
      runtime: this.runtime,
      state: this.state,
      scene: this.scene,
      camera: this.camera,
      backgroundField: this.backgroundField,
      characterField: this.characterField,
      foregroundField: this.foregroundField,
      effectTarget,
    };
  }

  private async createCharacter(
    cmd: AdvCommand,
    target: string,
    positionType: number,
    token: { scene: number; target: number; signal: AbortSignal },
  ): Promise<StoryCharacter | null> {
    const entry = cmd.characterModel as StoryCharacterEntry | undefined;
    if (!entry || !this.isCharacterLoadCurrent(target, token)) return null;
    const normalizedIdentityEntry = this.normalizeCharacterModelEntry(entry);
    const modelIdentity = firstString(
      normalizedIdentityEntry.runtime?.model,
      normalizedIdentityEntry.runtime?.moc,
      normalizedIdentityEntry.runtime?.skeleton,
      normalizedIdentityEntry.runtime?.skel,
      normalizedIdentityEntry.runtime?.json,
      normalizedIdentityEntry.runtime?.imageUrl,
    );
    while (this.isCharacterLoadCurrent(target, token)) {
      if (!(await this.waitForRenderableContext(token.signal))) return null;
      const contextGeneration = this.contextRestoreGeneration;
      let model: ThreeStoryCharacterModel | null = null;
      let item: StoryCharacter | null = null;
      try {
        model = await this.createCharacterModel(target, entry, token.signal);
        if (!model) return null;
        model.setClockSuspended?.(true);
        if (!this.isCharacterLoadCurrent(target, token)) {
          this.disposeCharacterModelSafely(model, "superseded load", target);
          return null;
        }
        // A model may have fetched/decoded across a WebGL loss. Even if its SDK
        // wrapper reports success, resources created before that loss belong to
        // the invalid generation and must never enter the staged controller.
        if (!this.isRenderableContextGenerationCurrent(contextGeneration)) {
          this.disposeCharacterModelSafely(model, "context generation changed during load", target);
          continue;
        }
        item = new StoryCharacter(
          target,
          String(cmd.characterKey || ""),
          entry,
          model,
          positionType,
          this.characterBlurIntensities,
        );
        const pendingPlacement = this.pendingCharacterPlacements.get(target);
        const pendingWorld = this.pendingCharacterWorldPositions.get(target);
        item.worldPosition =
          (pendingWorld?.token === token.target ? { ...pendingWorld.position } : null) ??
          (pendingPlacement?.token === token.target && pendingPlacement.worldPosition
            ? { ...pendingPlacement.worldPosition }
            : null) ??
          worldPosition(cmd.characterWorldTransition?.from) ??
          worldPosition(cmd.characterWorldPosition) ??
          worldPosition(cmd.characterWorldTransition?.to);
        item.lipSync.randomSeed.value = hashSeed(`${cmd.characterKey || modelIdentity}:${target}`);
        this.layoutCharacter(item);
        if (!this.stageCharacter(target, token.target, item)) {
          this.disposeCharacterModelSafely(model, "staging ownership changed", target);
          return null;
        }
        await this.configureModelMultiplyTexture(model, this.stageMultiplyTextureVersion);
        if (!this.isCharacterLoadCurrent(target, token)) {
          this.releaseStagedCharacter(target, item);
          return null;
        }
        if (!this.isRenderableContextGenerationCurrent(contextGeneration)) {
          this.releaseStagedCharacter(target, item);
          continue;
        }
        return item;
      } catch (error) {
        if (item) this.releaseStagedCharacter(target, item);
        else if (model) {
          this.disposeCharacterModelSafely(model, "failed creation", target);
        }
        if (!this.isCharacterLoadCurrent(target, token)) return null;
        // Context restoration is a retry boundary, not a failed ADV In. Keep
        // the pending command channels and reconstruct against the new GL state.
        if (!this.isRenderableContextGenerationCurrent(contextGeneration)) continue;
        this.pendingCharacterCommands.invalidate(target);
        this.pendingCharacterPlacements.delete(target);
        this.pendingCharacterWorldPositions.delete(target);
        this.cancelPendingCharacterLoadController(target, token.target);
        throw error;
      }
    }
    return null;
  }

  async placeCharacter(cmd: AdvCommand, positionType: number, duration = 0, _noWait = false): Promise<void> {
    const target = String(cmd.targetName || cmd.targets?.[0]?.target || "");
    if (!target) return;
    const span = cmd.nativeTimelineSpan;
    // Background seek-index compilation must not allocate GPU models. Keep a
    // complete controller record keyed by the same TargetName+AssetIndex
    // identity used by the renderer cache, including hidden Out controllers.
    if (this.seekIndexCompilationActive) {
      const entry = cmd.characterModel as StoryCharacterEntry | undefined;
      // The normal renderer treats a missing loader variant as a no-op. Index
      // compilation must preserve that decision; it cannot invent a logical
      // controller for a descriptor the loader did not resolve.
      if (!entry) return;
      const normalized = this.normalizeCharacterModelEntry(entry);
      const runtime = normalized.runtime;
      const imageUrl = firstString(runtime?.imageUrl);
      const dynamicSource = firstString(
        runtime?.model,
        runtime?.moc,
        runtime?.skeleton,
        runtime?.skel,
        runtime?.json,
        runtime?.atlas,
      );
      if (imageUrl && !dynamicSource && this.staticPortraitFallback && !this.portraitGeometry.has(entry)) {
        const stage = record(this.state.stage);
        const geometry = await StaticPortraitModel.readGeometry({
          imageUrl,
          resources: this.resources,
          signal: this.lifecycleController.signal,
          pixelsPerUnit:
            positiveFinite(runtime?.pixelsPerUnit) ??
            positiveFinite(stage.characterPixelsPerUnit) ??
            positiveFinite(this.runtime.stage.characterPixelsPerUnit),
          worldHeight:
            positiveFinite(runtime?.worldHeight) ??
            positiveFinite(stage.characterCanvasWorldHeight) ??
            positiveFinite(this.runtime.stage.characterCanvasWorldHeight),
          pivot: runtime?.pivot,
        });
        this.portraitGeometry.set(entry, {
          pixelsPerUnit: geometry.pixelsPerUnit,
          canvasBounds: () => geometry.bounds,
          drawableBounds: () => geometry.bounds,
        });
      }
      const compileIdentity = firstString(
        record(cmd).controllerIdentity,
        `${target}\u0000${Number(cmd.targetAssetIndex) || 0}`,
      );
      const previousIdentity = this.characterControllerIdentities.get(target);
      if (previousIdentity && previousIdentity !== compileIdentity) {
        const previous = this.logicalCharacterStates.get(previousIdentity);
        if (previous) previous.visible = false;
      }
      this.characterControllerIdentities.set(target, compileIdentity);
      this.characterLoadTokens.set(target, ++this.characterLoadSequence);
      const existing = this.logicalCharacterStates.get(compileIdentity);
      if (existing) {
        this.resetLogicalCharacterForShow(existing, cmd, target, Number(positionType) || 5);
      } else {
        this.logicalCharacterStates.set(
          compileIdentity,
          this.newLogicalCharacterState(cmd, target, compileIdentity, Number(positionType) || 5),
        );
      }
      return;
    }
    const alphaOperationAtStart = this.characterAlphaOperations.get(target);
    const transitionFrom = worldPosition(cmd.characterWorldTransition?.from);
    const transitionTo = worldPosition(cmd.characterWorldTransition?.to);
    const initialWorldPosition = transitionFrom ?? worldPosition(cmd.characterWorldPosition) ?? transitionTo;
    const identity = firstString(record(cmd).controllerIdentity, `${target}\u0000${Number(cmd.targetAssetIndex) || 0}`);
    // TryGetCharacterController always consults the loader's current asset
    // index. Select this identity synchronously, before browser model loading.
    this.characterControllerIdentities.set(target, identity);
    const token = this.beginCharacterLoad(target, cmd);
    const entry = cmd.characterModel as StoryCharacterEntry | undefined;
    let pendingPlacement: PendingCharacterPlacement | null = null;
    if (entry) {
      pendingPlacement = {
        token: token.target,
        entry,
        positionType: Number(positionType) || 5,
        // Native controller instances are cached by TargetName+AssetIndex and
        // survive Out/In. Only a character/costume asset-index change selects
        // a different controller identity.
        identity,
        worldPosition: initialWorldPosition ? { ...initialWorldPosition } : null,
        fadeInDurationSeconds: Math.max(0, finite(duration)),
        fadeInStartedAtSeconds: null,
      };
      this.pendingCharacterPlacements.set(target, pendingPlacement);
      // The authored In transition begins when its command is issued, not
      // after model creation finishes. A slow network/SDK preparation must not
      // add a second full fade delay once the renderer-ready model arrives.
      void this.markPendingCharacterFadeInStarted(target, pendingPlacement);
    }
    let cached = this.cachedCharacterControllerByIdentity(identity);
    const activePreload = cached ? undefined : this.characterPreloads.get(identity);
    if (activePreload) {
      let detachAbort = () => {};
      try {
        await Promise.race([
          activePreload.promise,
          new Promise<void>((resolve) => {
            const aborted = () => resolve();
            token.signal.addEventListener("abort", aborted, { once: true });
            detachAbort = () => token.signal.removeEventListener("abort", aborted);
          }),
        ]);
      } catch (error) {
        // A failed speculative preload is not a failed CharacterIn. The normal
        // load path below remains the authoritative retry boundary.
        if (!token.signal.aborted) {
          console.warn(`Renderer-ready preload failed for character ${target}`, error);
        }
      } finally {
        detachAbort();
      }
      if (!this.isCharacterLoadCurrent(target, token)) return;
      cached = this.cachedCharacterControllerByIdentity(identity);
    }
    if (cached) {
      const wasShowing = this.characterItems.get(target) === cached;
      const pending = this.pendingCharacterCommands.consume(target, token.target) || {};
      this.pendingCharacterPlacements.delete(target);
      const pendingWorld = this.pendingCharacterWorldPositions.get(target);
      if (pendingWorld?.token === token.target) {
        this.pendingCharacterWorldPositions.delete(target);
      }
      this.completePendingCharacterLoadController(target, token.target);
      cached.positionType = Number(positionType) || 5;
      if (initialWorldPosition) cached.worldPosition = { ...initialWorldPosition };
      cached.paused = false;
      cached.pendingPausedMotion = null;
      cached.pendingPausedExpression = null;
      if (!wasShowing) cached.parameterLoopTimeline = this.newParameterLoopTimeline();
      // AdvInCommand.AddSpeaker calls ResetAngleLook after showing the cached
      // controller. This wrapper-level reset is easy to miss because neither
      // model Show nor Hide owns it: every new In starts from motion
      // eye/head parameters until a following Angle/Look command takes over.
      this.resetCharacterAngleLook(cached);
      this.invokeCharacterModel(cached, "show cached controller", undefined, (model) => {
        model.clearPausedRequests?.();
        model.setPaused(false);
        model.setMotionSpeed(this.playbackSpeedRate);
      });
      cached.alpha = duration > 0 ? 0 : (span?.to ?? 1);
      // A renderer-ready preload can still be in flight when no-wait
      // Motion/Expression/Lip/Angle/Look/lighting commands arrive. Consume the
      // complete pending presentation, not only the two animation names.
      this.primeCharacterPresentation(cached, pending, wasShowing);
      this.registerVisibleCharacter(target, cached);
      this.layoutCharacter(cached);
      this.characterControllerIdentities.set(target, identity);
      this.scene.updateMatrixWorld(true);
      cached.node.getWorldPosition(this.renderWorldPosition);
      const authoredRenderOrder = Number(cmd.characterRenderOrder);
      cached.sortingOrder = Number.isFinite(authoredRenderOrder)
        ? authoredRenderOrder
        : threeVector3ToUnity(this.renderWorldPosition, this.renderUnityPosition).z;
      const fadeStartedAt = pendingPlacement?.fadeInStartedAtSeconds;
      const elapsed = fadeStartedAt == null ? 0 : Math.max(0, this.authoredSeconds() - fadeStartedAt);
      const startRaw = duration > 0 ? clamp(elapsed / duration) : 1;
      const remainingDuration = duration * (1 - startRaw);
      const layoutMove =
        pendingWorld?.token === token.target
          ? this.moveCharacterToWorld(target, pendingWorld.position, pendingWorld.positionType, 0, 6)
          : transitionTo
            ? this.withNativeTimelineSpan(span, () =>
                this.moveCharacterToWorld(target, transitionTo, cached.positionType, remainingDuration, 6),
              )
            : Promise.resolve();
      const pendingAlphaOwnsFade = this.characterAlphaOperations.get(target) !== alphaOperationAtStart;
      if (duration > 0 && !pendingAlphaOwnsFade) {
        if (startRaw >= 1) cached.alpha = span?.to ?? 1;
        await Promise.all([
          startRaw >= 1
            ? Promise.resolve(true)
            : this.fadeCharacterLifecycle(cached, 0, 1, remainingDuration, {
                delayFrames: fadeStartedAt == null ? undefined : 0,
                startRaw,
                span,
              }),
          layoutMove,
        ]);
      } else {
        await layoutMove;
      }
      return;
    }
    const item = await this.createCharacter(cmd, target, Number(positionType) || 5, token);
    if (!item) {
      if (this.isCharacterLoadCurrent(target, token)) {
        this.pendingCharacterCommands.invalidate(target);
        this.pendingCharacterPlacements.delete(target);
        this.pendingCharacterWorldPositions.delete(target);
        this.cancelPendingCharacterLoadController(target, token.target);
      }
      return;
    }
    if (!this.isCharacterLoadCurrent(target, token)) {
      this.releaseStagedCharacter(target, item);
      return;
    }
    let registered = false;
    try {
      registered = await this.prepareAndRegisterInitialCharacterPresentation(item, target, token, duration);
    } catch (error) {
      if (this.characterItems.get(target) === item) this.characterItems.delete(target);
      this.releaseStagedCharacter(target, item);
      item.angleTweenController?.abort();
      item.lookTweenController?.abort();
      item.node.removeFromParent();
      if (this.isCharacterLoadCurrent(target, token)) {
        this.pendingCharacterCommands.invalidate(target);
        this.pendingCharacterPlacements.delete(target);
        this.pendingCharacterWorldPositions.delete(target);
      }
      throw error;
    }
    if (!registered) {
      this.releaseStagedCharacter(target, item);
      if (this.isCharacterLoadCurrent(target, token)) {
        this.pendingCharacterCommands.invalidate(target);
        this.pendingCharacterPlacements.delete(target);
        this.pendingCharacterWorldPositions.delete(target);
      }
      return;
    }
    // Registration happened atomically with pending-state consumption below.
    // A later command may already have removed/replaced the item while this
    // outer async continuation was waiting to resume.
    if (!this.isCharacterLoadCurrent(target, token) || this.characterItems.get(target) !== item) return;
    if (span && duration <= 0) item.alpha = span.to;
    // AdvFieldRenderPass.RegisterCharacterEntry stores the controller's Unity
    // world-position z once, then OrderByDescending uses that value before the
    // position-priority tie breaker.
    this.scene.updateMatrixWorld(true);
    item.node.getWorldPosition(this.renderWorldPosition);
    const authoredRenderOrder = Number(cmd.characterRenderOrder);
    item.sortingOrder = Number.isFinite(authoredRenderOrder)
      ? authoredRenderOrder
      : threeVector3ToUnity(this.renderWorldPosition, this.renderUnityPosition).z;
    const pendingWorld = this.pendingCharacterWorldPositions.get(target);
    if (pendingWorld?.token === token.target) this.pendingCharacterWorldPositions.delete(target);
    const fadeStartedAt = pendingPlacement?.fadeInStartedAtSeconds;
    const elapsed = fadeStartedAt == null ? 0 : Math.max(0, this.authoredSeconds() - fadeStartedAt);
    const startRaw = duration > 0 ? clamp(elapsed / duration) : 1;
    const remainingDuration = duration * (1 - startRaw);
    const layoutMove =
      pendingWorld?.token === token.target
        ? this.moveCharacterToWorld(target, pendingWorld.position, pendingWorld.positionType, 0, 6)
        : transitionTo
          ? this.withNativeTimelineSpan(span, () =>
              this.moveCharacterToWorld(target, transitionTo, item.positionType, remainingDuration, 6),
            )
          : Promise.resolve();
    const pendingAlphaOwnsFade = this.characterAlphaOperations.get(target) !== alphaOperationAtStart;
    if (duration > 0 && !pendingAlphaOwnsFade) {
      // A newer Out/replacement owns cleanup after it cancels this position's
      // fade. The obsolete In continuation must never release mid-fade.
      if (startRaw >= 1) item.alpha = span?.to ?? 1;
      await Promise.all([
        startRaw >= 1
          ? Promise.resolve(true)
          : this.fadeCharacterLifecycle(item, 0, 1, remainingDuration, {
              delayFrames: fadeStartedAt == null ? undefined : 0,
              startRaw,
              span,
            }),
        layoutMove,
      ]);
    } else {
      await layoutMove;
    }
  }

  /**
   * Registration and pending-state consumption intentionally share one
   * synchronous segment. A following Talk can therefore always find either
   * the in-flight pending slot or the registered character; there is no
   * promise-continuation gap in which the first lip-sync can be dropped.
   */
  private primeCharacterPresentation(
    item: StoryCharacter,
    pending: PendingCharacterPresentation,
    preserveParameterLoopTimeline = false,
  ): void {
    item.parameterLoopTimeline ??= this.newParameterLoopTimeline();
    if (pending.parameterLoopEvents) {
      item.parameterLoopTimeline = {
        events: [
          ...(preserveParameterLoopTimeline ? item.parameterLoopTimeline.events : []),
          ...pending.parameterLoopEvents,
        ].map((event) => ({ ...event })),
        atSeconds: this.authoredSeconds(),
      };
    }
    // Unity's character and its animation assets already exist when ADV Show
    // runs; Show selects the supplied name or the default once per channel
    // (the provider controller's Show step). The browser model may still be
    // loading, so issuing both default and pending requests would create an
    // artificial race in which a late default can overwrite authored state.
    const { motionName, expressionName, activeMotionName, activeExpressionName, hasPausedMotion, hasPausedExpression } =
      this.resolveCharacterPresentationChannels(item, pending);
    const defaultFadeInSeconds = this.defaultCharacterPresentationFadeIn(item);
    const defaultMotionName = firstString(
      item.entry.profile?.defaultMotionName,
      record(item.entry.runtime).defaultMotionName,
    );
    if (
      item.entry.profile?.playDefaultMotionBeforePresentation &&
      defaultMotionName &&
      activeMotionName &&
      activeMotionName !== defaultMotionName
    ) {
      this.invokeCharacterModel(item, "prime default motion", false, (model) =>
        model.playMotion(defaultMotionName, defaultFadeInSeconds),
      );
    }
    // AdvCharacterHelper.Show defaults its fadeIn argument to 0. A pending
    // command carries the command's explicit value (including -1); otherwise
    // the default Show motion/expression must also be applied immediately.
    if (activeMotionName) {
      const request = hasPausedMotion ? pending.activeMotion : pending.motion;
      const fadeInSeconds = request?.fadeInSeconds ?? defaultFadeInSeconds;
      item.currentMotionName = activeMotionName;
      item.currentMotionFadeInSeconds = fadeInSeconds;
      if (request?.sourceWindow) {
        const age = pending.paused
          ? 0
          : Math.max(0, this.authoredSeconds() - (request.queuedAtSeconds ?? this.authoredSeconds()));
        this.playModelMotion(item, activeMotionName, fadeInSeconds, {
          ...request.sourceWindow,
          offsetSeconds: request.sourceWindow.offsetSeconds + age * request.sourceWindow.playbackRate,
        });
      } else {
        this.invokeCharacterModel(item, "play initial motion", false, (model) =>
          model.playMotion(activeMotionName, fadeInSeconds),
        );
      }
    }
    if (hasPausedMotion && motionName && pending.motion) {
      item.pendingPausedMotion = { ...pending.motion, name: motionName };
    }
    if (activeExpressionName) {
      const fadeInSeconds = hasPausedExpression
        ? (pending.activeExpression?.fadeInSeconds ?? defaultFadeInSeconds)
        : (pending.expression?.fadeInSeconds ?? defaultFadeInSeconds);
      item.activeExpressionName = activeExpressionName;
      item.activeExpressionFadeInSeconds = fadeInSeconds;
      this.invokeCharacterModel(item, "play initial expression", false, (model) =>
        model.playExpression(activeExpressionName, fadeInSeconds),
      );
    }
    item.currentExpressionName = firstString(pending.currentExpressionName, expressionName);
    item.currentExpressionFadeInSeconds = pending.currentExpressionFadeInSeconds;
    if (hasPausedExpression && expressionName && pending.expression) {
      item.pendingPausedExpression = { name: expressionName, fadeInSeconds: pending.expression.fadeInSeconds };
    }
    if (pending?.lipSync) {
      this.restorePendingLipSync(item, pending.lipSync, pending.pauseEvents || []);
      this.updateLipSync(item, 0);
    }
    if (pending.angleOverridePrepared) item.angleOverride = true;
    if (pending.angleEvents?.length) this.restorePendingAngle(item, pending.angleEvents);
    if (pending.brightnessEvents?.length) this.restorePendingBrightness(item, pending.brightnessEvents);
    if (pending.alphaEvents?.length) this.restorePendingAlpha(item, pending.alphaEvents);
    if (pending.rimLightEvents?.length) this.restorePendingRimLight(item, pending.rimLightEvents);
    if (pending.dofEvents?.length) this.restorePendingDoF(item, pending.dofEvents);
    const activeLoop = pending.parameterLoopQueuedWhilePaused ? pending.activeParameterLoop : pending.parameterLoop;
    if (activeLoop) {
      item.parameterLoopName = activeLoop.name;
      this.invokeCharacterModel(item, "prime parameter loop", undefined, (model) => {
        if (activeLoop.name)
          model.playParameterLoopMotion?.(activeLoop.name, activeLoop.fadeSeconds, activeLoop.sourceWindow);
        else model.stopParameterLoopMotion?.(activeLoop.fadeSeconds, activeLoop.sourceWindow);
      });
    }
    if (pending.paused != null) {
      item.paused = pending.paused;
      this.invokeCharacterModel(item, "apply initial pause state", undefined, (model) => model.setPaused(item.paused));
    }
    if (pending.parameterLoopQueuedWhilePaused && pending.parameterLoop) {
      const loop = pending.parameterLoop;
      item.parameterLoopName = loop.name;
      this.invokeCharacterModel(item, "prime paused parameter loop", undefined, (model) => {
        if (loop.name) model.playParameterLoopMotion?.(loop.name, loop.fadeSeconds, loop.sourceWindow);
        else model.stopParameterLoopMotion?.(loop.fadeSeconds, loop.sourceWindow);
      });
    }
    this.invokeCharacterModel(item, "prime initial frame", undefined, (model) =>
      model.primeInitialFrame(this.characterParameterFrame(item)),
    );
    if (pending.lookEvents?.length) {
      this.restorePendingLook(item, pending.lookEvents, Boolean(pending.lookOverridePrepared));
    } else if (pending.lookOverridePrepared) this.enableLookOverride(item);
  }

  private resolveInitialCharacterPresentation(
    item: StoryCharacter,
    pending: PendingCharacterPresentation | null,
  ): { motionName: string; expressionName: string } {
    return {
      motionName: firstString(
        pending?.motion?.name,
        item.entry.profile?.defaultMotionName,
        record(item.entry.runtime).defaultMotionName,
      ),
      expressionName: firstString(
        pending?.expression?.name,
        item.entry.profile?.defaultExpressionName,
        record(item.entry.runtime).defaultExpressionName,
      ),
    };
  }

  private defaultCharacterPresentationFadeIn(item: StoryCharacter): number {
    return finite(
      item.entry.profile?.presentationFadeInSeconds,
      finite(record(item.entry.runtime).presentationFadeInSeconds, 0),
    );
  }

  private resolveCharacterPresentationChannels(item: StoryCharacter, pending: PendingCharacterPresentation) {
    const { motionName, expressionName } = this.resolveInitialCharacterPresentation(item, pending);
    const defaultMotionName = firstString(
      item.entry.profile?.defaultMotionName,
      record(item.entry.runtime).defaultMotionName,
    );
    const defaultExpressionName = firstString(
      item.entry.profile?.defaultExpressionName,
      record(item.entry.runtime).defaultExpressionName,
    );
    const hasPausedMotion = Boolean(pending.paused && pending.motionQueuedWhilePaused && pending.motion);
    const hasPausedExpression = Boolean(pending.paused && pending.expressionQueuedWhilePaused && pending.expression);
    return {
      motionName,
      expressionName,
      activeMotionName: hasPausedMotion ? firstString(pending.activeMotion?.name, defaultMotionName) : motionName,
      activeExpressionName: hasPausedExpression
        ? firstString(pending.activeExpression?.name, defaultExpressionName)
        : expressionName,
      hasPausedMotion,
      hasPausedExpression,
    };
  }

  /**
   * The reference ADV runtime loads character animation assets before Show and applies Show's selected
   * motion/expression before enabling the renderer. Browser resource fetches are
   * asynchronous, so keep the item outside characterItems until the latest
   * pending pair has been parsed. A command arriving during an await replaces
   * the single pending slot; the loop then prepares that newer pair instead.
   */
  private async prepareAndRegisterInitialCharacterPresentation(
    item: StoryCharacter,
    target: string,
    token: { scene: number; target: number; signal: AbortSignal },
    duration: number,
  ): Promise<boolean> {
    while (this.isCharacterLoadCurrent(target, token)) {
      if (!(await this.waitForRenderableContext(token.signal))) return false;
      const contextGeneration = this.contextRestoreGeneration;
      // A staged controller is part of context restoration. If its first rebuild
      // failed, the supervised single-flight recovery owns the model until it
      // installs a replacement; do not consume pending Motion/Expression early.
      while (
        this.isCharacterLoadCurrent(target, token) &&
        this.isRenderableContextGenerationCurrent(contextGeneration) &&
        this.characterModelRecoveryStates.has(item)
      ) {
        await nextFrame();
      }
      if (!this.isCharacterLoadCurrent(target, token)) return false;
      if (!this.isRenderableContextGenerationCurrent(contextGeneration)) continue;
      const before = this.pendingCharacterCommands.peek(target, token.target);
      if (!before) return false;
      const names = this.resolveCharacterPresentationChannels(item, before);
      const resourceChange = this.pendingCharacterCommands.observeResourceChange(target, token.target);
      if (!resourceChange) return false;
      const defaultMotionName = item.entry.profile?.playDefaultMotionBeforePresentation
        ? firstString(item.entry.profile?.defaultMotionName, record(item.entry.runtime).defaultMotionName)
        : "";
      const motionNames = [...new Set([defaultMotionName, names.motionName, names.activeMotionName].filter(Boolean))];
      const expressionNames = [...new Set([names.expressionName, names.activeExpressionName].filter(Boolean))];
      const prepared = Promise.all([
        Promise.all(
          motionNames.map((name) =>
            this.invokeCharacterModelTask(item, `prepare motion ${name}`, false, (model) => model.prepareMotion(name)),
          ),
        ),
        Promise.all(
          expressionNames.map((name) =>
            this.invokeCharacterModelTask(item, `prepare expression ${name}`, false, (model) =>
              model.prepareExpression(name),
            ),
          ),
        ),
      ]).then(() => ({ kind: "prepared" as const }));
      const outcome = await Promise.race([prepared, resourceChange.changed.then(() => ({ kind: "changed" as const }))]);
      if (!this.isRenderableContextGenerationCurrent(contextGeneration)) continue;
      if (outcome.kind === "changed") continue;
      if (!this.isCharacterLoadCurrent(target, token)) return false;
      const after = this.pendingCharacterCommands.peek(target, token.target);
      if (!after) return false;
      const currentNames = this.resolveCharacterPresentationChannels(item, after);
      if (
        currentNames.motionName === names.motionName &&
        currentNames.expressionName === names.expressionName &&
        currentNames.activeMotionName === names.activeMotionName &&
        currentNames.activeExpressionName === names.activeExpressionName &&
        currentNames.hasPausedMotion === names.hasPausedMotion &&
        currentNames.hasPausedExpression === names.hasPausedExpression
      ) {
        // Provider PlayMotion/PlayExpression calls use resource lookup and simply
        // return when an authored key is absent. In particular, Mujica 1 has
        // `mtn_surprise01_R` while Mutsumi's bundle contains
        // `mtn_surprised01_R`; that typo must not turn CharacterIn into a
        // failed model load. Preparation still eagerly parses every available
        // channel, while playMotion/playExpression below preserve the native
        // non-fatal lookup semantics for missing entries.
        // No await is allowed from this final validation through registration.
        // ADV can keep dispatching no-wait commands while assets load; keeping
        // this segment synchronous prevents both an unprepared late override
        // and a consume-before-register command-loss window.
        const pending = this.pendingCharacterCommands.consume(target, token.target);
        if (!pending) return false;
        item.alpha = duration > 0 ? 0 : 1;
        this.primeCharacterPresentation(item, pending);
        return this.commitStagedCharacter(target, token.target, item);
      }
    }
    return false;
  }

  async removeCharacter(target: string, duration = 0): Promise<boolean> {
    const span = this.nativeTimelineSpan;
    const remainsVisible = !!span && span.to < 1;
    if (this.seekIndexCompilationActive) {
      const item = this.logicalCharacterByTarget(target);
      if (!item) return false;
      if (remainsVisible) {
        item.alpha *= 1 - span!.to;
        return true;
      }
      item.visible = false;
      item.alpha = 0;
      item.paused = false;
      item.pendingPausedMotion = null;
      item.pendingPausedExpression = null;
      item.parameterLoopName = "";
      item.parameterLoopTimeline = this.newParameterLoopTimeline();
      if (item.entry.profile?.preservePresentationOnHide !== true) {
        item.activeExpressionName = "";
        item.activeExpressionFadeInSeconds = undefined;
      }
      this.characterPresentationHistory.delete(target);
      this.characterLoadTokens.set(target, ++this.characterLoadSequence);
      return true;
    }
    const wasPending = this.pendingCharacterPlacements.has(target) || this.stagedCharacterItems.has(target);
    const logicalShadow = this.logicalCharacterByTarget(target);
    if (logicalShadow && !remainsVisible) {
      logicalShadow.visible = false;
      logicalShadow.alpha = 0;
    }
    this.invalidateCharacterLoad(target);
    this.characterPresentationHistory.delete(target);
    const item = this.characterItems.get(target);
    if (!item) {
      this.cancelCharacterOwnedTweens(target);
      return wasPending;
    }
    const owns = await this.fadeCharacterLifecycle(item, item.alpha, 0, duration, { span });
    if (!owns || this.characterItems.get(target) !== item) return false;
    if (remainsVisible) return true;
    // AdvOut keeps Angle/Look running through FadeOutCharacterAsync. Hide then
    // unregisters only the renderer entry; the loader's controller survives.
    this.cancelCharacterOwnedTweens(target);
    // Provider Hide normally clears pause state before
    // ResetExpressionParametersToDefault/FlushExpressionResetToDrawableState.
    // Some source viewers retain the controller's presentation across Hide;
    // keep that provider-specific state on the cached controller.
    const preservePresentation = item.entry.profile?.preservePresentationOnHide === true;
    item.paused = false;
    item.pendingPausedMotion = null;
    item.pendingPausedExpression = null;
    item.parameterLoopName = "";
    item.parameterLoopTimeline = this.newParameterLoopTimeline();
    if (!preservePresentation) {
      item.activeExpressionName = "";
      item.activeExpressionFadeInSeconds = undefined;
    }
    this.invokeCharacterModel(item, "hide controller", undefined, (model) => {
      model.setClockSuspended?.(true);
      model.clearPausedRequests?.();
      model.setPaused(false);
      model.stopParameterLoopMotion?.(0);
      if (!preservePresentation) model.resetExpressionParametersToDefault();
    });
    this.characterItems.delete(target);
    // Hide/Unregister does not evict the loader's TargetName+Asset controller.
    // Keep its transform, model, angle/look state and queued motion alive while
    // excluding it from the manually rendered showing map.
    return true;
  }

  async fadeCharacter(target: string, alpha: number, duration = 0): Promise<void> {
    const targetAlpha = clamp(alpha);
    const seconds = Math.max(0, finite(duration));
    const operationId = ++this.characterAlphaOperationSequence;
    this.characterAlphaOperations.set(target, operationId);
    if (this.seekIndexCompilationActive) {
      const item = this.logicalCharacterByTarget(target);
      if (item) item.alpha = targetAlpha;
      return;
    }
    const item = this.cachedCharacterController(target);
    if (item) {
      await this.fadeCharacterLifecycle(item, item.alpha, targetAlpha, seconds);
      return;
    }

    const token = this.selectedPendingCharacterToken(target);
    const queuedAtSeconds = this.authoredSeconds();
    if (
      token == null ||
      !this.pendingCharacterCommands.queueAlpha(
        target,
        token,
        {
          operationId,
          value: targetAlpha,
          durationSeconds: seconds,
          queuedAtSeconds,
          startedAtSeconds: null,
        },
        this.pendingCharacterFadeInAlpha(target, token, queuedAtSeconds),
      )
    ) {
      return;
    }

    // FadeCharacterAsync captures and writes the current alpha, then waits
    // three Update frames before constructing its DOTween. Native always has a
    // preloaded controller; this gate lets a browser controller that resolves
    // during those frames enter the same phase without delaying it twice.
    const transitionSignal = this.transitionController.signal;
    for (let frame = 0; frame < UNITY_CHARACTER_FADE_DELAY_FRAMES; frame += 1)
      if (!(await this.waitAuthoredFrame(transitionSignal))) return;
    if (!this.ownsCharacterTransition(transitionSignal) || this.characterAlphaOperations.get(target) !== operationId)
      return;
    const loaded = this.cachedCharacterController(target);
    if (loaded) {
      await this.fadeCharacterLifecycle(loaded, loaded.alpha, targetAlpha, seconds, {
        delayFrames: 0,
      });
      return;
    }
    if (!this.pendingCharacterCommands.markAlphaStarted(target, token, operationId, this.authoredSeconds())) return;
    await this.runTween({ duration: seconds, signal: transitionSignal });
  }

  private async fadeCharacterLifecycle(
    item: StoryCharacter,
    from: number,
    to: number,
    duration: number,
    resumed: { readonly delayFrames?: number; readonly startRaw?: number; readonly span?: NativeTimelineSpan } = {},
  ): Promise<boolean> {
    const transitionSignal = this.transitionController.signal;
    if (!this.ownsCharacterTransition(transitionSignal)) return false;
    const parents = [this.lifecycleController.signal, transitionSignal];
    const span = resumed.span ?? this.nativeTimelineSpan;
    const cancel = (): void => this.characterFadeCoordinator.cancel(item.positionType);
    for (const parent of parents) parent.addEventListener("abort", cancel, { once: true });
    try {
      const completed = await this.characterFadeCoordinator.fade(item.positionType, {
        from: span ? lerp(from, to, span.from) : from,
        to: span ? lerp(from, to, span.to) : to,
        duration,
        delayFrames: span ? 0 : resumed.delayFrames,
        startRaw: resumed.startRaw,
        setAlpha: (alpha) => {
          if (this.ownsCharacterTransition(transitionSignal)) item.alpha = alpha;
        },
        waitFrame: async () => {
          await this.waitAuthoredFrame(transitionSignal);
        },
        tween: (seconds, update) =>
          this.ownsCharacterTransition(transitionSignal)
            ? this.runTween(
                {
                  duration: seconds,
                  signal: transitionSignal,
                  update: (progress) => {
                    if (this.ownsCharacterTransition(transitionSignal)) update(progress);
                  },
                },
                null,
              )
            : Promise.resolve(),
      });
      return completed && this.ownsCharacterTransition(transitionSignal);
    } finally {
      for (const parent of parents) parent.removeEventListener("abort", cancel);
    }
  }

  /**
   * Reset command ownership and visibility without releasing renderer-ready
   * character controllers. Seek snapshots are logical presentation states;
   * retaining the episode cache makes the loading-phase model warmup survive
   * both scene-index compilation and every later progress jump.
   */
  private prepareCharactersForSeekRestore(): void {
    this.cancelAllCharacterModelRecoveries();
    this.cancelAllCharacterOwnedTweens();
    this.characterAlphaOperations.clear();
    for (const pending of this.pendingCharacterLoadControllers.values()) {
      pending.detach();
      pending.controller.abort();
    }
    this.pendingCharacterLoadControllers.clear();
    this.pendingCharacterCommands.clear();
    this.pendingCharacterPlacements.clear();
    this.pendingCharacterWorldPositions.clear();
    this.logicalCharacterStates.clear();
    for (const controller of this.pendingAngleWaitControllers.values()) controller.abort();
    this.pendingAngleWaitControllers.clear();
    for (const controller of this.pendingLookWaitControllers.values()) controller.abort();
    this.pendingLookWaitControllers.clear();
    this.characterPresentationHistory.clear();
    for (const item of this.characterItems.values()) {
      this.characterFadeCoordinator.cancel(item.positionType);
    }
    this.characterItems.clear();
    this.speculativeCharacterControllers.clear();
    this.characterControllerIdentities.clear();
    this.sortedCharacterItems.length = 0;
    for (const group of this.characterRenderGroupPool) group.items.length = 0;
  }

  clearCharacters(): void {
    this.cancelAllCharacterModelRecoveries();
    this.cancelAllCharacterOwnedTweens();
    for (const [identity, preload] of this.characterPreloads) {
      this.discardedCharacterPreloadIdentities.add(identity);
      preload.detach();
      preload.controller.abort();
    }
    this.characterPreloads.clear();
    for (const prime of [...this.characterRenderPrimes.values()]) {
      this.settleCharacterRenderPrime(prime, sceneAbortError(`Character ${prime.item.target} preload was cleared`));
    }
    this.characterLoadTokens.clear();
    this.characterAlphaOperations.clear();
    for (const pending of this.pendingCharacterLoadControllers.values()) {
      pending.detach();
      pending.controller.abort();
    }
    this.pendingCharacterLoadControllers.clear();
    this.pendingCharacterCommands.clear();
    this.pendingCharacterPlacements.clear();
    this.pendingCharacterWorldPositions.clear();
    this.logicalCharacterStates.clear();
    for (const controller of this.pendingAngleWaitControllers.values()) controller.abort();
    this.pendingAngleWaitControllers.clear();
    for (const controller of this.pendingLookWaitControllers.values()) controller.abort();
    this.pendingLookWaitControllers.clear();
    this.characterPresentationHistory.clear();
    for (const target of [...this.stagedCharacterItems.keys()]) this.releaseStagedCharacter(target);
    for (const identity of this.cachedCharacterControllers.keys()) {
      this.discardedCharacterPreloadIdentities.add(identity);
    }
    const controllers = new Set<StoryCharacter>([
      ...this.cachedCharacterControllers.values(),
      ...this.characterItems.values(),
    ]);
    for (const item of controllers) {
      item.angleTweenController?.abort();
      item.lookTweenController?.abort();
      this.characterFadeCoordinator.cancel(item.positionType);
      item.node.removeFromParent();
      this.releaseCharacterModelSafely(item, "scene character clear");
    }
    this.characterItems.clear();
    this.cachedCharacterControllers.clear();
    this.speculativeCharacterControllers.clear();
    this.characterControllerIdentities.clear();
    this.episodeCharacterControllerCap = undefined;
    this.sortedCharacterItems.length = 0;
    for (const group of this.characterRenderGroupPool) group.items.length = 0;
  }

  private readonly timelineMotionRates = new WeakMap<StoryCharacter, number>();

  private playModelMotion(
    item: StoryCharacter,
    name: string,
    fadeIn: number | undefined,
    window?: NativeTimelineSourceWindow,
  ): void {
    const rate = window?.playbackRate ?? 1;
    if (window) this.timelineMotionRates.set(item, rate);
    else this.timelineMotionRates.delete(item);
    this.invokeCharacterModel(item, `play motion ${name}`, false, (model) => {
      model.setMotionSpeed(window ? 1 : this.playbackSpeedRate);
      const started = model.playMotion(name, fadeIn);
      if (started && window && window.offsetSeconds > 0) {
        const seconds = window.offsetSeconds;
        const frames = Math.min(2160, Math.ceil(seconds * 60));
        const parameters = this.characterParameterFrame(item, model);
        model.update(0, parameters);
        for (let frame = 0; frame < frames; frame++) model.update(seconds / frames, parameters);
      }
      if (window) model.setMotionSpeed(rate * this.playbackSpeedRate);
      return started;
    });
  }

  playMotionForTarget(
    target: string,
    motionName = "",
    motionFadeIn = -1,
    expectedIdentity?: string,
    sourceWindow?: NativeTimelineSourceWindow,
  ): void {
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target, expectedIdentity);
      if (!logical || !logical.visible || !this.hasCharacterPresentationResource(logical.entry, "motions", motionName))
        return;
      if (logical.paused) {
        this.logicalPresentationEvent(logical, { kind: "motion", name: motionName });
        logical.pendingPausedMotion = { name: motionName, fadeInSeconds: motionFadeIn };
        return;
      }
      this.logicalPresentationEvent(logical, { kind: "motion", name: motionName });
      logical.currentMotionName = motionName;
      logical.currentMotionFadeInSeconds = motionFadeIn;
      return;
    }
    const item = expectedIdentity
      ? this.cachedCharacterControllerByIdentity(expectedIdentity)
      : this.cachedCharacterController(target);
    const placement = this.pendingCharacterPlacements.get(target);
    if (item) {
      // The provider checks its loaded motion map before it
      // mutates either the active player or the paused pending slot. Keep a
      // missing key out of snapshot history as well, so seek restores the last
      // motion that actually became active instead of falling back to idle.
      const hasMotion = this.invokeCharacterModel(
        item,
        `query motion ${motionName}`,
        this.hasCharacterPresentationResource(item.entry, "motions", motionName),
        (model) => model.hasMotion(motionName),
      );
      if (!hasMotion) return;
      if (item.paused) {
        this.recordCharacterPresentation(target, { kind: "motion", name: motionName });
        // The provider keeps one pending motion slot while paused; the
        // latest command replaces the earlier request and plays on Resume.
        item.pendingPausedMotion = { name: motionName, fadeInSeconds: motionFadeIn, sourceWindow };
        return;
      }
      this.recordCharacterPresentation(target, { kind: "motion", name: motionName });
      item.currentMotionName = motionName;
      item.currentMotionFadeInSeconds = motionFadeIn;
      this.playModelMotion(item, motionName, motionFadeIn, sourceWindow);
      return;
    }
    // Before browser CharacterIn has produced a controller, use the prepared
    // data map to preserve the default/previous pending motion on a missing
    // authored key. This is the asynchronous equivalent of native TryGetValue.
    if (!this.hasCharacterPresentationResource(placement?.entry, "motions", motionName)) return;
    this.recordCharacterPresentation(target, { kind: "motion", name: motionName });
    const token = this.selectedPendingCharacterToken(target);
    const pendingIdentity = placement?.identity;
    if (token != null && (!expectedIdentity || pendingIdentity === expectedIdentity)) {
      this.pendingCharacterCommands.queueMotion(target, token, {
        name: motionName,
        fadeInSeconds: motionFadeIn,
        ...(sourceWindow ? { sourceWindow, queuedAtSeconds: this.authoredSeconds() } : {}),
      });
    }
  }

  playExpressionForTarget(
    target: string,
    expressionName = "",
    fadeInSeconds?: number,
    expectedIdentity?: string,
  ): void {
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target, expectedIdentity);
      const entry = logical?.entry;
      const resolvedName = firstString(
        expressionName,
        entry?.profile?.defaultExpressionName,
        record(entry?.runtime).defaultExpressionName,
      );
      if (!logical || !this.hasCharacterPresentationResource(entry, "expressions", resolvedName)) return;
      this.logicalPresentationEvent(logical, { kind: "expression", name: resolvedName });
      logical.currentExpressionName = resolvedName;
      logical.currentExpressionFadeInSeconds = fadeInSeconds;
      if (logical.paused) {
        logical.pendingPausedExpression = { name: resolvedName, fadeInSeconds };
      } else {
        logical.activeExpressionName = resolvedName;
        logical.activeExpressionFadeInSeconds = fadeInSeconds;
      }
      return;
    }
    const item = expectedIdentity
      ? this.cachedCharacterControllerByIdentity(expectedIdentity)
      : this.cachedCharacterController(target);
    const placement = this.pendingCharacterPlacements.get(target);
    const entry = item?.entry || placement?.entry;
    const resolvedName = firstString(
      expressionName,
      entry?.profile?.defaultExpressionName,
      record(entry?.runtime).defaultExpressionName,
    );
    if (!item) {
      if (!this.hasCharacterPresentationResource(entry, "expressions", resolvedName)) return;
      this.recordCharacterPresentation(target, { kind: "expression", name: resolvedName });
      const token = this.selectedPendingCharacterToken(target);
      const pendingIdentity = placement?.identity;
      if (token != null && (!expectedIdentity || pendingIdentity === expectedIdentity)) {
        this.pendingCharacterCommands.queueExpression(target, token, { name: resolvedName, fadeInSeconds });
      }
      return;
    }
    // The controller records CurrentExpressionName/fade before delegating to
    // provider model; a missing underlying expression therefore still
    // changes duplicate-request bookkeeping even though the model map lookup
    // itself is a no-op.
    this.recordCharacterPresentation(target, { kind: "expression", name: resolvedName });
    // The provider controller only refreshes its fade field when the same
    // expression is requested again; it neither restarts the expression nor
    // fills the single Pause pending slot.
    if (this.characterItems.get(target) === item && item.currentExpressionName === resolvedName) {
      item.currentExpressionFadeInSeconds = fadeInSeconds;
      if (!item.paused && item.activeExpressionName === resolvedName) {
        item.activeExpressionFadeInSeconds = fadeInSeconds;
      }
      this.invokeCharacterModel(item, `refresh expression ${resolvedName}`, undefined, (model) =>
        model.refreshCurrentExpressionFadeIn(resolvedName, fadeInSeconds),
      );
      return;
    }
    item.currentExpressionName = resolvedName;
    item.currentExpressionFadeInSeconds = fadeInSeconds;
    if (item.paused) {
      // Controller-side name/fade fields are already updated above, but the
      // underlying provider model returns on a failed data-map lookup before
      // assigning its paused pending expression.
      if (!this.hasCharacterPresentationResource(item.entry, "expressions", resolvedName)) return;
      item.pendingPausedExpression = { name: resolvedName, fadeInSeconds };
      return;
    }
    item.activeExpressionName = resolvedName;
    item.activeExpressionFadeInSeconds = fadeInSeconds;
    this.invokeCharacterModel(item, `play expression ${resolvedName}`, false, (model) =>
      model.playExpression(resolvedName, fadeInSeconds),
    );
  }

  playParameterLoopForTarget(
    target: string,
    motionName: string,
    fadeIn = 0,
    expectedIdentity?: string,
    sourceWindow?: NativeTimelineSourceWindow,
  ): void {
    const event = {
      kind: "loop" as const,
      name: motionName,
      fadeSeconds: fadeIn,
      atSeconds: this.authoredSeconds(),
      ...(sourceWindow ? { sourceWindow } : {}),
    };
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target, expectedIdentity);
      if (!logical || !logical.visible || !this.hasCharacterPresentationResource(logical.entry, "motions", motionName))
        return;
      this.logicalPresentationEvent(logical, { kind: "motionLoop", name: motionName });
      this.recordParameterLoopEvent(logical, event);
      logical.parameterLoopName = motionName;
      return;
    }
    const item = expectedIdentity
      ? this.cachedCharacterControllerByIdentity(expectedIdentity)
      : this.cachedCharacterController(target);
    if (!item) {
      // Before CharacterIn produces a controller: keep the loop reachable
      // through the presentation history, like a queued motion.
      if (
        !this.hasCharacterPresentationResource(
          this.pendingCharacterPlacements.get(target)?.entry,
          "motions",
          motionName,
        )
      )
        return;
      this.recordCharacterPresentation(target, { kind: "motionLoop", name: motionName });
      const token = this.selectedPendingCharacterToken(target);
      if (token != null) this.pendingCharacterCommands.queueParameterLoop(target, token, event);
      return;
    }
    if (!this.hasCharacterPresentationResource(item.entry, "motions", motionName)) return;
    if (!this.characterItems.has(target) && !this.pendingCharacterPlacements.has(target)) return;
    this.recordCharacterPresentation(target, { kind: "motionLoop", name: motionName });
    this.recordParameterLoopEvent(item, event);
    item.parameterLoopName = motionName;
    this.invokeCharacterModel(
      item,
      `play parameter loop ${motionName}`,
      false,
      (model) => model.playParameterLoopMotion?.(motionName, fadeIn, sourceWindow) ?? false,
    );
  }

  stopParameterLoopForTarget(
    target: string,
    fadeOut?: number,
    expectedIdentity?: string,
    sourceWindow?: NativeTimelineSourceWindow,
  ): void {
    const event = {
      kind: "loop" as const,
      name: "",
      fadeSeconds: fadeOut ?? 0,
      atSeconds: this.authoredSeconds(),
      ...(sourceWindow ? { sourceWindow } : {}),
    };
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target, expectedIdentity);
      if (!logical) return;
      this.logicalPresentationEvent(logical, { kind: "motionLoop", name: "" });
      this.recordParameterLoopEvent(logical, event);
      logical.parameterLoopName = "";
      return;
    }
    const item = expectedIdentity
      ? this.cachedCharacterControllerByIdentity(expectedIdentity)
      : this.cachedCharacterController(target);
    if (!item) {
      const token = this.selectedPendingCharacterToken(target);
      if (token != null) this.pendingCharacterCommands.queueParameterLoop(target, token, event);
      return;
    }
    this.recordCharacterPresentation(target, { kind: "motionLoop", name: "" });
    this.recordParameterLoopEvent(item, event);
    item.parameterLoopName = "";
    this.invokeCharacterModel(item, "stop parameter loop", false, (model) => {
      model.stopParameterLoopMotion?.(fadeOut, sourceWindow);
      return true;
    });
  }

  setEyeBlinkStoppedForTarget(
    target: string,
    stopped: boolean,
    transitionSeconds = 0,
    expectedIdentity?: string,
  ): void {
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target, expectedIdentity);
      if (!logical) return;
      this.logicalPresentationEvent(logical, { kind: "eyeBlinkStopped", name: "", stopped });
      logical.eyeBlinkStopped = stopped;
      return;
    }
    const item = expectedIdentity
      ? this.cachedCharacterControllerByIdentity(expectedIdentity)
      : this.cachedCharacterController(target);
    if (!item) return;
    this.recordCharacterPresentation(target, { kind: "eyeBlinkStopped", name: "", stopped });
    item.eyeBlinkStopped = stopped;
    this.invokeCharacterModel(item, `set eye blink stopped ${stopped}`, false, (model) => {
      model.setEyeBlinkStopped?.(stopped, transitionSeconds);
      return true;
    });
  }

  setCharacterForward(positionType: number): void {
    const index = this.characterStageIndex(positionType);
    if (index < 0) return;
    // SetCharacterForward copies s_defaultOrder before Remove + Add.
    this.characterPriorityOrder = [4, 0, 3, 1, 2].filter((value) => value !== index);
    this.characterPriorityOrder.push(index);
  }

  setCharacterBack(positionType: number): void {
    const index = this.characterStageIndex(positionType);
    if (index < 0) return;
    this.characterPriorityOrder = [index, ...[4, 0, 3, 1, 2].filter((value) => value !== index)];
  }

  sortCharacters(): void {
    this.characterPriorityOrder = [4, 0, 3, 1, 2];
    this.applyTransforms();
    this.scene.updateMatrixWorld(true);
    for (const item of this.characterItems.values()) {
      item.node.getWorldPosition(this.renderWorldPosition);
      item.sortingOrder = threeVector3ToUnity(this.renderWorldPosition, this.renderUnityPosition).z;
    }
  }

  setCharacterPaused(target: string, paused: boolean): void {
    const loopEvent = { kind: "pause" as const, paused, atSeconds: this.authoredSeconds() };
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target);
      if (!logical) return;
      logical.paused = paused;
      this.recordParameterLoopEvent(logical, loopEvent);
      if (!paused) {
        if (logical.pendingPausedMotion) {
          logical.currentMotionName = logical.pendingPausedMotion.name;
          logical.currentMotionFadeInSeconds = logical.pendingPausedMotion.fadeInSeconds;
          logical.pendingPausedMotion = null;
        }
        if (logical.pendingPausedExpression) {
          logical.activeExpressionName = logical.pendingPausedExpression.name;
          logical.activeExpressionFadeInSeconds = logical.pendingPausedExpression.fadeInSeconds;
          logical.currentExpressionName = logical.activeExpressionName;
          logical.currentExpressionFadeInSeconds = logical.activeExpressionFadeInSeconds;
          logical.pendingPausedExpression = null;
        }
      }
      return;
    }
    const item = this.cachedCharacterController(target);
    if (item) {
      item.paused = paused;
      this.recordParameterLoopEvent(item, loopEvent);
      let motion: PendingCharacterMotion | null = null;
      let expression: { name: string; fadeInSeconds?: number } | null = null;
      if (!paused) {
        item.harmonicTime = 0;
        motion = item.pendingPausedMotion;
        expression = item.pendingPausedExpression;
        item.pendingPausedMotion = null;
        item.pendingPausedExpression = null;
        if (motion) {
          item.currentMotionName = motion.name;
          item.currentMotionFadeInSeconds = motion.fadeInSeconds;
        }
        if (expression) {
          item.activeExpressionName = expression.name;
          item.activeExpressionFadeInSeconds = expression.fadeInSeconds;
        }
      }
      this.invokeCharacterModel(item, paused ? "pause" : "resume", undefined, (model) => {
        model.setPaused(paused);
        if (motion && !motion.sourceWindow) model.playMotion(motion.name, motion.fadeInSeconds);
        if (expression) model.playExpression(expression.name, expression.fadeInSeconds);
      });
      if (motion?.sourceWindow) this.playModelMotion(item, motion.name, motion.fadeInSeconds, motion.sourceWindow);
      return;
    }
    const token = this.selectedPendingCharacterToken(target);
    if (token != null) {
      this.pendingCharacterCommands.queuePaused(target, token, paused, this.authoredSeconds());
    }
  }

  /** Native showing controllers, including Web-only asynchronous In staging. */
  showingCharacterTargets(): string[] {
    const targets = new Set(this.characterItems.keys());
    for (const [target, pending] of this.pendingCharacterPlacements) {
      if (this.characterLoadTokens.get(target) === pending.token) targets.add(target);
    }
    if (this.seekIndexCompilationActive) {
      for (const item of this.logicalCharacterStates.values()) if (item.visible) targets.add(item.target);
    }
    return [...targets];
  }

  characterMotionIdentity(target: string): string | null {
    if (this.seekIndexCompilationActive) return this.logicalCharacterByTarget(target)?.controllerIdentity || null;
    const pending = this.pendingCharacterPlacements.get(target);
    const identity = this.characterControllerIdentities.get(target);
    if (pending && identity === pending.identity && this.characterLoadTokens.get(target) === pending.token) {
      return identity;
    }
    if (identity && this.cachedCharacterControllers.has(identity)) return identity;
    if (identity && this.logicalCharacterStates.has(identity)) return identity;
    return null;
  }

  /** Browser equivalent of AdvEpisodeResourceLoader.TryGetCharacterController. */
  hasCharacterController(target: string): boolean {
    const identity = this.characterControllerIdentities.get(target);
    const pending = this.pendingCharacterPlacements.get(target);
    return Boolean(
      this.cachedCharacterController(target) ||
      (identity && pending?.identity === identity && this.characterLoadTokens.get(target) === pending.token) ||
      Boolean(identity && this.logicalCharacterStates.has(identity)),
    );
  }

  isCharacterShowing(target: string, expectedIdentity?: string): boolean {
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target, expectedIdentity);
      return Boolean(logical?.visible && (!expectedIdentity || logical.controllerIdentity === expectedIdentity));
    }
    const identity = this.characterMotionIdentity(target);
    const pending = this.pendingCharacterPlacements.get(target);
    const pendingShowing = Boolean(
      pending &&
      identity === pending.identity &&
      this.characterLoadTokens.get(target) === pending.token &&
      (!expectedIdentity || pending.identity === expectedIdentity),
    );
    const selectedController = this.cachedCharacterControllerByIdentity(identity || undefined);
    return Boolean(
      pendingShowing ||
      (selectedController &&
        this.characterItems.get(target) === selectedController &&
        (!expectedIdentity || identity === expectedIdentity)),
    );
  }

  /** Reapply host playback speed to every character provider controller. */
  setPlaybackSpeed(rate: number): void {
    const next = Math.max(0.001, finite(rate, 1));
    const changed = Math.abs(next - this.playbackSpeedRate) > 0.000001;
    const atSeconds = this.authoredSeconds();
    if (changed) {
      this.playbackSpeedEvents.push({ rate: next, queuedAtSeconds: atSeconds });
      this.pendingCharacterCommands.queueParameterLoopSpeed(next, atSeconds);
      for (const item of this.logicalCharacterStates.values())
        this.recordParameterLoopEvent(item, { kind: "speed", rate: next, atSeconds });
    }
    this.playbackSpeedRate = next;
    this.overlay?.canvasPass.setStillSpeed(next);
    this.overlay?.canvasPass.setFrameSpeed(next);
    const video = this.overlay?.videoElement;
    if (video) {
      // Keep the HTML media element in the same policy as showVideo(): native
      // playback rates below 0.1 are not portable across WebKit builds.
      video.playbackRate = Math.max(0.1, next);
      this.state.video.playbackRate = video.playbackRate;
    }
    const controllers = new Set<StoryCharacter>(this.cachedCharacterControllers.values());
    for (const { item } of this.stagedCharacterItems.values()) controllers.add(item);
    for (const item of controllers) {
      if (changed) this.recordParameterLoopEvent(item, { kind: "speed", rate: next, atSeconds });
      this.invokeCharacterModel(item, "set playback speed", undefined, (model) =>
        model.setMotionSpeed(this.playbackSpeedRate * (this.timelineMotionRates.get(item) ?? 1)),
      );
    }
  }

  async setBackground(
    background: AdvBackgroundEntry | null | undefined,
    _transitionDuration = 0,
    stageCaptureOwner?: number,
    signal?: AbortSignal,
  ): Promise<boolean> {
    // Compilation replays thousands of stage swaps; loading each texture
    // here burned VRAM on backgrounds the player never sees.
    if (this.seekIndexCompilationActive) {
      if (background?.stage != null) this.applyLogicalStage(background.stage);
      this.state.background = background ?? null;
      return true;
    }
    const ownsCapture = (): boolean =>
      !signal?.aborted && (stageCaptureOwner == null || stageCaptureOwner === this.stageCaptureGeneration);
    if (!ownsCapture()) return false;
    const epoch = ++this.frameEpoch;
    const url = firstString(background?.url);
    if (!url) {
      this.backgroundMesh?.removeFromParent();
      this.backgroundMesh?.material.dispose();
      this.backgroundMesh = null;
      this.backgroundCaptureMesh?.removeFromParent();
      this.backgroundCaptureMesh?.material.dispose();
      this.backgroundCaptureMesh = null;
      this.backgroundTextureLease?.release();
      this.backgroundTextureLease = null;
      const hasStage = background?.stage != null;
      this.backgroundField.visible = hasStage;
      this.backgroundCaptureField.visible = hasStage;
      if (hasStage) this.applyStage(background.stage, 0, true);
      this.state.background = hasStage ? background : null;
      return true;
    }
    const textureLease = await this.acquireTexture(url, signal);
    if (epoch !== this.frameEpoch || this.destroyed || !ownsCapture()) {
      textureLease.release();
      return false;
    }
    const texture = textureLease.value;
    const material = new MeshBasicMaterial({
      map: texture,
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      depthTest: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
    });
    const next = new Mesh(this.backgroundGeometry, material);
    next.name = "AdvBackgroundSprite";
    const nextCapture = new Mesh(this.backgroundGeometry, material.clone());
    nextCapture.name = "AdvBackgroundCaptureSprite";
    const stage = record(background?.stage);
    const sprite = record(stage.backgroundSprite);
    const size = record(stage.backgroundSize || sprite.worldSize || this.runtime.stage.backgroundSize);
    const fieldScale = finite(stage.backgroundFieldScale, finite(record(this.runtime.stage).backgroundFieldScale, 1));
    const fit = String(stage.backgroundFit || this.runtime.stage.backgroundFit || "authored");
    let width = finite(size.width, this.runtime.stage.backgroundSize.width);
    let height = finite(size.height, this.runtime.stage.backgroundSize.height);
    let appliedFieldScale = fieldScale;
    if (fit === "camera-width" || fit === "cover" || fit === "contain") {
      const cameraPosition = vec3(stage.initialCameraPosition ?? this.runtime.stage.initialCameraPosition, ZERO_VEC3);
      const backgroundPosition = vec3(
        stage.backgroundFieldPosition ?? this.runtime.stage.backgroundFieldPosition,
        this.runtime.stage.backgroundFieldPosition ?? ZERO_VEC3,
      );
      const depth = Math.max(0.001, backgroundPosition.z - cameraPosition.z);
      const fov = Math.max(1, finite(stage.fov, finite(this.runtime.stage.fov, 45)));
      const visibleHeight = 2 * depth * Math.tan((fov * Math.PI) / 360);
      const visibleWidth = visibleHeight * Math.max(0.001, this.camera.aspect);
      const aspect = textureAspect(texture, this.camera.aspect);
      width =
        fit === "cover"
          ? Math.max(visibleWidth, visibleHeight * aspect)
          : fit === "contain"
            ? Math.min(visibleWidth, visibleHeight * aspect)
            : visibleWidth;
      width *= Math.max(1, finite(stage.backgroundOverscan, finite(this.runtime.stage.backgroundOverscan, 1)));
      height = width / aspect;
      // Camera-fit dimensions are already world units. Field scale remains an
      // authored-stage concern and must not be multiplied in a second time.
      appliedFieldScale = 1;
    }
    const pivot = record(sprite.pivot);
    const scaledWidth = width * appliedFieldScale;
    const scaledHeight = height * appliedFieldScale;
    next.scale.set(scaledWidth, scaledHeight, appliedFieldScale);
    // Unity Sprite vertices are relative to the serialized pivot. Current
    // reference sprites are centered, but retaining this offset makes future
    // non-centred sprites use the same local geometry without a processor-specific case.
    next.position.set((0.5 - finite(pivot.x, 0.5)) * scaledWidth, (0.5 - finite(pivot.y, 0.5)) * scaledHeight, 0);
    nextCapture.scale.copy(next.scale);
    nextCapture.position.copy(next.position);
    const previous = this.backgroundMesh;
    const previousCapture = this.backgroundCaptureMesh;
    const previousTextureLease = this.backgroundTextureLease;
    this.backgroundMesh = next;
    this.backgroundCaptureMesh = nextCapture;
    this.backgroundTextureLease = textureLease;
    this.backgroundField.add(next);
    this.backgroundCaptureField.add(nextCapture);
    this.backgroundField.visible = true;
    this.backgroundCaptureField.visible = true;
    this.applyStage(stage, 0, true);
    this.state.background = background;
    if (previous && previous !== next) {
      previousCapture?.removeFromParent();
      previous.removeFromParent();
      previous.material.dispose();
      previousCapture?.material.dispose();
    }
    previousTextureLease?.release();
    return true;
  }

  captureStage(signal?: AbortSignal): Promise<number | null> {
    if (this.destroyed || !this.pipeline || signal?.aborted) return Promise.resolve(null);
    this.cancelPendingStageCapture(false);
    const generation = ++this.stageCaptureGeneration;
    return new Promise<number | null>((resolve) => {
      const onAbort = (): void => {
        if (this.pendingStageCapture?.generation !== generation) return;
        this.cancelPendingStageCapture(true);
      };
      const resolveCapture = (owner: number | null): void => {
        signal?.removeEventListener("abort", onAbort);
        resolve(owner);
      };
      this.pendingStageCapture = { generation, resolve: resolveCapture };
      if (this.frameCaptureContext) this.heldRenderPending = true;
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  async fadeStageCapture(duration: number, owner: number, signal?: AbortSignal): Promise<boolean> {
    if (owner !== this.stageCaptureGeneration) return false;
    const from = this.stageCaptureAlpha;
    const span = this.nativeTimelineSpan;
    await this.runTween({
      duration,
      signal,
      ease: resolveEase(6),
      update: (progress) => {
        if (owner === this.stageCaptureGeneration) this.stageCaptureAlpha = lerp(from, 0, progress);
      },
    });
    if (owner !== this.stageCaptureGeneration) return false;
    if (signal?.aborted) return false;
    if (!span || span.to >= 1) this.resetStageCapture(owner);
    return true;
  }

  private cancelPendingStageCapture(clearComposite: boolean): void {
    const pending = this.pendingStageCapture;
    if (pending) {
      this.pendingStageCapture = null;
      this.stageCaptureGeneration += 1;
      pending.resolve(null);
    }
    if (clearComposite) this.stageCaptureAlpha = 0;
  }

  resetStageCapture(owner?: number): void {
    if (owner != null && owner !== this.stageCaptureGeneration) return;
    this.stageCaptureGeneration += 1;
    this.stageCaptureAlpha = 0;
    this.pendingStageCapture?.resolve(null);
    this.pendingStageCapture = null;
  }

  private applyStageMetadata(stageValue: unknown, focusGroupIndex = 0): UnknownRecord {
    const stage = record(stageValue);
    this.state.stage = stageValue || null;
    const stageUpdate = { ...this.runtime.stage } as AdvRuntimeConfig["stage"] & UnknownRecord;
    for (const key of [
      "screenReferenceWidth",
      "screenReferenceHeight",
      "initialCameraPosition",
      "initialCameraRotation",
      "characterFieldPosition",
      "characterBasePosition",
      "backgroundFieldPosition",
      "characterFieldScale",
      "backgroundFieldScale",
      "characterPixelsPerUnit",
      "characterCanvasWorldHeight",
      "backgroundFit",
      "backgroundOverscan",
      "fov",
    ]) {
      if (stage[key] != null) stageUpdate[key] = stage[key];
    }
    if (stage.positions && typeof stage.positions === "object")
      stageUpdate.positions = stage.positions as AdvRuntimeConfig["stage"]["positions"];
    if (stage.focusAnchors && typeof stage.focusAnchors === "object")
      stageUpdate.focusAnchors = stage.focusAnchors as AdvRuntimeConfig["stage"]["focusAnchors"];
    const backgroundSprite = record(stage.backgroundSprite);
    if (stage.backgroundSize || backgroundSprite.worldSize) {
      stageUpdate.backgroundSize = (stage.backgroundSize || backgroundSprite.worldSize) as {
        width: number;
        height: number;
      };
    }
    const groups = Array.isArray(stage.focusPointGroups) ? stage.focusPointGroups : [];
    const points = (groups[Math.max(0, focusGroupIndex)] || groups[0]) as unknown;
    if (Array.isArray(points) && points.length >= 9) {
      const anchors: Record<number, Vec3> = {};
      for (let pointIndex = 0; pointIndex < 9; pointIndex += 1) {
        anchors[pointIndex + 1] = vec3(points[pointIndex], { x: 0, y: 0, z: 0 });
      }
      stageUpdate.focusAnchors = anchors;
      stageUpdate.positions = { 1: anchors[1], 3: anchors[3], 5: anchors[5], 7: anchors[7], 9: anchors[9] };
      stageUpdate.minX = Math.min(...Object.values(anchors).map((point) => point.x));
      stageUpdate.maxX = Math.max(...Object.values(anchors).map((point) => point.x));
      stageUpdate.width = stageUpdate.maxX - stageUpdate.minX;
    }
    this.runtime = { ...this.runtime, stage: stageUpdate };
    this.focusDataSettingsKey = String(stage.usingFocusDataSettingsKey || this.focusDataSettingsKey);
    return stage;
  }

  private applyLogicalStage(stageValue: unknown): void {
    const stage = this.applyStageMetadata(stageValue, 0);
    this.stageOffsets.clear();
    const initialPosition = vec3(stage.initialCameraPosition ?? this.runtime.stage.initialCameraPosition, ZERO_VEC3);
    const initialRotation = vec3(stage.initialCameraRotation ?? this.runtime.stage.initialCameraRotation, ZERO_VEC3);
    const positionMagnitude = initialPosition.x ** 2 + initialPosition.y ** 2 + initialPosition.z ** 2;
    const rotationMagnitude = initialRotation.x ** 2 + initialRotation.y ** 2 + initialRotation.z ** 2;
    if (positionMagnitude >= 9.99999944e-11) {
      this.cameraState.baseX = initialPosition.x;
      this.cameraState.baseY = initialPosition.y;
      this.cameraState.baseZ = initialPosition.z;
    } else {
      this.cameraState.baseX = 0;
      this.cameraState.baseY = 0;
      this.cameraState.baseZ = 0;
    }
    if (rotationMagnitude >= 9.99999944e-11) {
      this.cameraState.rotationX = -initialRotation.x;
      this.cameraState.rotationY = initialRotation.y;
      this.cameraState.angle = initialRotation.z;
    } else {
      this.cameraState.rotationX = 0;
      this.cameraState.rotationY = 0;
      this.cameraState.angle = 0;
    }
    this.cameraState.fieldRotationY = 0;
    this.cameraState.stageRotationY = 0;
    this.cameraState.zoomRatio = 1;
    this.cameraState.panOffsetX = 0;
    this.cameraState.panOffsetY = 0;
    this.cameraState.focusPositionType = 5;
    this.cameraState.focusTargetName = "";
  }

  private applyStage(stageValue: unknown, focusGroupIndex = 0, reset = true): void {
    const stage = this.applyStageMetadata(stageValue, focusGroupIndex);
    if (!reset) {
      this.applyTransforms();
      return;
    }
    this.stageOffsets.clear();
    const initialPosition = vec3(stage.initialCameraPosition ?? this.runtime.stage.initialCameraPosition, ZERO_VEC3);
    const initialRotation = vec3(stage.initialCameraRotation ?? this.runtime.stage.initialCameraRotation, ZERO_VEC3);
    const positionMagnitude = initialPosition.x ** 2 + initialPosition.y ** 2 + initialPosition.z ** 2;
    const rotationMagnitude = initialRotation.x ** 2 + initialRotation.y ** 2 + initialRotation.z ** 2;
    if (positionMagnitude >= 9.99999944e-11) {
      this.cameraState.baseX = initialPosition.x;
      this.cameraState.baseY = initialPosition.y;
      this.cameraState.baseZ = initialPosition.z;
    } else {
      this.cameraState.baseX = 0;
      this.cameraState.baseY = 0;
      this.cameraState.baseZ = 0;
    }
    if (rotationMagnitude >= 9.99999944e-11) {
      // AdvStage.get_InitialCameraRotation negates X only.
      this.cameraState.rotationX = -initialRotation.x;
      this.cameraState.rotationY = initialRotation.y;
      this.cameraState.angle = initialRotation.z;
    } else {
      this.cameraState.rotationX = 0;
      this.cameraState.rotationY = 0;
      this.cameraState.angle = 0;
    }
    this.cameraState.fieldRotationY = 0;
    this.cameraState.stageRotationY = 0;
    this.cameraState.zoomRatio = 1;
    this.cameraState.panOffsetX = 0;
    this.cameraState.panOffsetY = 0;
    this.cameraState.focusPositionType = 5;
    this.cameraState.focusTargetName = "";
    this.applyStageMultiplyTexture(stage);
    this.applyStageLight(0);
    this.applyStagePostEffect(0);
    this.changeStageParticleEffects(0);
    this.applyTransforms();
  }

  applyStageEnv(index = 0): void {
    const stage = record(this.state.stage);
    const groups = Array.isArray(stage.focusPointGroups) ? stage.focusPointGroups : [];
    const requestedIndex = Math.trunc(finite(index));
    const resolvedIndex =
      requestedIndex >= 0 && requestedIndex < groups.length && groups[requestedIndex] != null ? requestedIndex : 0;
    this.stageOffsets.clear();
    this.applyStage(this.state.stage, resolvedIndex, false);
  }

  private environmentPostEffect(index = 0): UnknownRecord | null {
    const stage = record(this.state.stage);
    const profiles = stage.environmentPostEffects || stage.environmentPosteffects;
    const requestedIndex = Math.trunc(finite(index));
    if (Array.isArray(profiles)) {
      if (requestedIndex < 0 || requestedIndex >= profiles.length) return null;
      const profile = record(profiles[requestedIndex]);
      return Object.keys(profile).length ? profile : null;
    }
    if (requestedIndex !== 0) return null;
    const profile = record(stage.environmentPostEffect);
    return Object.keys(profile).length ? profile : null;
  }

  private environmentLightGroup(index = 0): UnknownRecord | null {
    const stage = record(this.state.stage);
    const groups = stage.environmentLightGroups || stage.environmentLightgroups;
    const requestedIndex = Math.trunc(finite(index));
    if (Array.isArray(groups)) {
      if (requestedIndex < 0 || requestedIndex >= groups.length) return null;
      const group = record(groups[requestedIndex]);
      return Object.keys(group).length ? group : null;
    }
    if (requestedIndex !== 0) return null;
    const group = record(stage.environmentLightGroup);
    return Object.keys(group).length ? group : null;
  }

  applyStageLight(index = 0): void {
    const group = this.environmentLightGroup(index);
    const lights = (Array.isArray(group?.lights) ? group.lights : [])
      .map(record)
      .filter((light) => light.active !== false);
    const directional = lights.find(
      (light) => Number(light.type) === 1 || String(light.typeName || "").toLowerCase() === "directional",
    );
    const lightQuaternion = (value: unknown) => {
      const source = record(value);
      return {
        x: finite(source.x),
        y: finite(source.y),
        z: finite(source.z),
        w: finite(source.w, 1),
      };
    };
    const lightColor = (value: unknown) => {
      const source = record(value);
      return { r: finite(source.r, 1), g: finite(source.g, 1), b: finite(source.b, 1) };
    };
    const main = packUnityUrpDirectionalLight(
      directional
        ? {
            active: true,
            forward: vec3(directional.worldForward, { x: 0, y: 0, z: 1 }),
            rotation: lightQuaternion(directional.worldRotation),
            color: lightColor(directional.color),
            intensity: finite(directional.intensity, 1),
          }
        : null,
    );
    const additional = packUnityUrpAdditionalLights(
      lights
        .filter((light) => light !== directional)
        .map((light): UnityCharacterAdditionalLightLike => ({
          active: true,
          type: finite(light.type, -1),
          position: vec3(light.worldPosition, { x: 0, y: 0, z: 0 }),
          forward: vec3(light.worldForward, { x: 0, y: 0, z: 1 }),
          rotation: lightQuaternion(light.worldRotation),
          color: lightColor(light.color),
          intensity: finite(light.intensity, 1),
          range: finite(light.range, 10),
          spotAngle: finite(light.spotAngle, 30),
          innerSpotAngle: Number.isFinite(Number(light.innerSpotAngle)) ? Number(light.innerSpotAngle) : undefined,
        })),
    );
    const enabled = this.qualityConfig.isUnityLightingEnabled() && lights.length > 0;
    this.characterLightingState = {
      enabled,
      disableForMultiplicativeDrawables: true,
      mainLightPosition: main.mainLightPosition,
      mainLightColor: main.mainLightColor,
      sphericalHarmonics: UNITY_CHARACTER_REFERENCE_FLAT_WHITE_SH,
      additionalLights: enabled ? additional : [],
    };
    const controllers = new Set<StoryCharacter>(this.cachedCharacterControllers.values());
    for (const { item } of this.stagedCharacterItems.values()) controllers.add(item);
    for (const item of controllers) {
      this.invokeCharacterModel(item, "apply stage lighting", undefined, (model) =>
        model.setRendererLighting?.(this.characterLightingState),
      );
    }
    const sourceColor = record(directional?.color);
    const intensity = finite(directional?.intensity, 1);
    this.stageLightState = {
      index: Math.trunc(finite(index)),
      group,
      enabled,
      color: directional
        ? {
            r: finite(sourceColor.r, 1) * intensity,
            g: finite(sourceColor.g, 1) * intensity,
            b: finite(sourceColor.b, 1) * intensity,
          }
        : { r: 1, g: 1, b: 1 },
      source: directional || null,
      lighting: this.characterLightingState,
    };
    this.state.stageLight = this.stageLightState;
  }

  private applyStageMultiplyTexture(stage: UnknownRecord): void {
    const texture = record(stage.shadowTexture || stage.multiplyTexture);
    this.stageMultiplyTextureUrl = firstString(texture.url, stage.shadowTextureUrl, stage.multiplyTextureUrl);
    const uv = record(stage.shadowTextureUv || stage.multiplyTextureUv);
    const amplitude = record(stage.shadowTextureAmplitude || stage.multiplyTextureAmplitude);
    this.stageMultiplyTextureOptions = {
      enabled: Boolean(this.stageMultiplyTextureUrl),
      uv: [finite(uv.x, 1), finite(uv.y, 1), finite(uv.z), finite(uv.w)],
      intensity: finite(stage.shadowTextureIntensity ?? stage.multiplyTextureIntensity, 0.3),
      amplitude: [finite(amplitude.x, 0.002), finite(amplitude.y, 0.002)],
      frequency: finite(stage.shadowTextureFrequency ?? stage.multiplyTextureFrequency, 0.5),
    };
    const version = ++this.stageMultiplyTextureVersion;
    const controllers = new Set<StoryCharacter>(this.cachedCharacterControllers.values());
    for (const { item } of this.stagedCharacterItems.values()) controllers.add(item);
    for (const item of controllers) {
      void this.invokeCharacterModelTask(item, "apply stage multiply texture", undefined, (model) =>
        this.configureModelMultiplyTexture(model, version),
      );
    }
  }

  private async configureModelMultiplyTexture(model: ThreeStoryCharacterModel, version: number): Promise<void> {
    const url = this.stageMultiplyTextureUrl;
    const options = this.stageMultiplyTextureOptions;
    if (!url) {
      model.clearRendererMultiplyTexture?.();
      return;
    }
    if (!model.loadRendererMultiplyTexture) return;
    await model.loadRendererMultiplyTexture(url, options);
    // A stage can change while its image is decoding. Re-apply the latest
    // authored state instead of letting the older async load win the race.
    if (version !== this.stageMultiplyTextureVersion) {
      await this.configureModelMultiplyTexture(model, this.stageMultiplyTextureVersion);
    }
  }

  applyStagePostEffect(index = 0): void {
    this.stagePostEffect = this.qualityConfig.isStagePostEffectEnabled() ? this.environmentPostEffect(index) : null;
    this.state.stagePostEffect = this.stagePostEffect;
    this.syncPostPipeline();
  }

  changeStageParticleEffects(index = 0, sourceWindow?: NativeTimelineSourceWindow): void {
    this.stageParticleWindow = sourceWindow;
    this.stageParticleElapsed = 0;
    const stage = record(this.state.stage);
    const groups = Array.isArray(stage.particleEffectGroups)
      ? stage.particleEffectGroups
      : Array.isArray(stage.particleEffects)
        ? stage.particleEffects
        : [];
    for (const key of this.stageParticleKeys) this.stageEffects.stop(key);
    this.stageParticleKeys.clear();
    const requestedIndex = Math.trunc(finite(index));
    const selected =
      this.qualityConfig.isStageParticleEffectEnabled() && sourceWindow?.durationSeconds !== 0 &&
        requestedIndex >= 0 && requestedIndex < groups.length
        ? (groups[requestedIndex] ?? null)
        : null;
    this.state.stageParticleEffects = selected;
    const effects = Array.isArray(record(selected).effects) ? (record(selected).effects as unknown[]) : [];
    const rate = sourceWindow?.playbackRate ?? 1;
    effects.forEach((rawEffect, effectIndex) => {
      const effect = record(rawEffect);
      const runtime = effect.runtime as AdvEffectEntry["runtime"];
      if (!runtime) return;
      const key = `stage:${requestedIndex}:${effectIndex}`;
      this.stageParticleKeys.add(key);
      const operation = this.stageEffects.play(key, runtime as unknown as UnityEffectRuntimeDefinition, {
        simulationSpeed: rate,
        initialSeconds: (sourceWindow?.offsetSeconds ?? 0) / rate,
      });
      void (this.frameCaptureContext ? this.frameCaptureContext.hold(operation) : operation).catch((error) => {
        if (!this.state.error) this.state.error = error instanceof Error ? error.message : String(error);
      });
    });
  }

  private stillKey(still: AdvStillEntry): string {
    return String(still.assetName || still.sourcePath || still.url || "");
  }

  private async fadeStillLayer(key: string, alpha: number, duration: number, operation: number): Promise<void> {
    const pass = this.overlay?.canvasPass,
      from = pass?.stillOpacity(key) || 0;
    await this.runTween({
      duration,
      ease: resolveEase(6),
      update: (progress) => {
        if (this.stillOperations.get(key) === operation) pass?.setStillOpacity(key, lerp(from, clamp(alpha), progress));
      },
    });
  }

  async setStill(
    still: AdvStillEntry | null | undefined,
    alpha = 1,
    duration = 0,
    signal?: AbortSignal,
  ): Promise<void> {
    const generation = ++this.stillGeneration,
      pass = this.overlay?.canvasPass;
    this.stillOperations.clear();
    if (!pass) return;
    if (!still?.url) {
      await this.fadeStill(0, duration);
      if (generation !== this.stillGeneration || this.destroyed || signal?.aborted) return;
      pass.clearStills();
      await pass.setStill("", 0, signal);
      this.overlay?.setStillViewAlpha(0, 0);
      this.state.still = null;
      return;
    }
    const key = this.stillKey(still),
      operation = ++this.stillOperationSerial;
    this.stillOperations.set(key, operation);
    const presentation = this.context.rendererExtensions?.service(STORY_STILL_PRESENTATION_PROVIDER)?.resolve(still);
    await pass.showStill(key, still, duration > 0 ? 0 : alpha, presentation, 0, signal);
    if (generation !== this.stillGeneration || this.destroyed || signal?.aborted) return;
    pass.clearStills(key);
    await this.fadeStillLayer(key, alpha, duration, operation);
    if (generation !== this.stillGeneration || this.destroyed) return;
    this.overlay?.setStillViewAlpha(1, 0);
    this.state.still = pass.topStill;
  }

  async runStillCommand(
    still: AdvStillEntry | null | undefined,
    stillAlpha: number,
    overlayAlpha: number,
    animationIndex: number,
    duration = 0,
  ): Promise<void> {
    const pass = this.overlay?.canvasPass;
    if (!still?.url || !pass) return;
    const span = this.nativeTimelineSpan;
    const generation = ++this.stillGeneration;
    const key = this.stillKey(still),
      operation = ++this.stillOperationSerial;
    this.stillOperations.set(key, operation);
    const owns = () => !this.destroyed && this.stillOperations.get(key) === operation;
    const seconds = Math.max(0, finite(duration));
    if (pass.isStillVisible(key)) {
      // SetStill reparents and requests zero-local even when the command toggles this instance off.
      pass.requestStillAttachment(key);
      await Promise.all([
        this.fadeStillLayer(key, 0, seconds, operation),
        this.fadeStillView(0, 0, seconds, generation),
      ]);
      if (owns() && (!span || span.to >= 1)) {
        pass.hideStill(key);
        this.state.still = pass.topStill;
      }
      return;
    }
    const presentation = this.context.rendererExtensions?.service(STORY_STILL_PRESENTATION_PROVIDER)?.resolve(still);
    await pass.showStill(key, still, seconds > 0 ? 0 : clamp(stillAlpha), presentation, animationIndex);
    if (!owns()) return;
    this.overlay?.setStillAnimationIndex(animationIndex);
    this.state.still = pass.topStill;
    const shade = clamp(overlayAlpha);
    await this.withNativeTimelineSpan(span, () =>
      Promise.all([
        this.fadeStillLayer(key, clamp(stillAlpha), seconds, operation),
        this.fadeStillView(shade === 0 ? 1 : null, shade, seconds, generation),
      ]),
    );
  }

  private async fadeStillView(
    backgroundAlpha: number | null,
    overlayAlpha: number,
    duration: number,
    generation = this.stillGeneration,
  ): Promise<void> {
    const fromBackground = this.overlay?.stillBackgroundAlpha || 0;
    const fromOverlay = this.overlay?.stillOverlayAlpha || 0;
    const targetBackground = backgroundAlpha == null ? fromBackground : clamp(backgroundAlpha);
    await this.runTween({
      duration,
      ease: resolveEase(6),
      update: (progress) => {
        if (generation === this.stillGeneration)
          this.overlay?.setStillViewAlpha(
            lerp(fromBackground, targetBackground, progress),
            lerp(fromOverlay, clamp(overlayAlpha), progress),
          );
      },
    });
  }

  async fadeStill(alpha: number, duration = 0): Promise<void> {
    const generation = this.stillGeneration;
    const pass = this.overlay?.canvasPass;
    const values = pass?.visibleStillKeys.map((key) => [key, pass.stillOpacity(key)] as const) ?? [];
    if (!values.length) return;
    await this.runTween({
      duration,
      ease: resolveEase(6),
      update: (progress) => {
        if (generation === this.stillGeneration)
          for (const [key, from] of values) pass?.setStillOpacity(key, lerp(from, clamp(alpha), progress));
      },
    });
  }

  async clearStill(duration = 0): Promise<void> {
    await this.setStill(null, 0, duration);
  }

  async setFrameOverlay(frame: AdvFrameEntry, alpha = 1, key = "", signal?: AbortSignal): Promise<void> {
    const resolvedKey = key || String(frame.name || frame.source || "frame");
    await this.overlay?.canvasPass.setFrame(resolvedKey, frame, alpha, signal);
  }

  setFrameOpacity(alpha: number, slide = 0, key = ""): void {
    const resolvedKey = key || this.state.frameName || "frame";
    this.overlay?.setFrameOpacity(resolvedKey, alpha, slide);
  }

  playFrameAnimation(frame: AdvFrameEntry, key: string, window?: NativeTimelineSourceWindow): void {
    this.overlay?.canvasPass.playFrameAnimation(key, frame, window);
  }

  clearFrameOverlay(key?: string): void {
    this.overlay?.clearFrame(key);
  }

  setCover(color: unknown, opacity: unknown): void {
    // A plain fade and a rule fade are mutually exclusive in UIAdvWidget.
    this.clearRuleTransition();
    const value =
      typeof color === "string"
        ? color
        : `#${(Math.trunc(finite(color)) >>> 0).toString(16).padStart(6, "0").slice(-6)}`;
    this.overlay?.setCover(value, clamp(opacity));
    this.state.cover.color = value;
    this.state.cover.opacity = clamp(opacity);
  }

  async flashWhite(duration = 0.12): Promise<void> {
    this.overlay?.setFlash(1);
    await this.runTween({ duration, update: (progress) => this.overlay?.setFlash(1 - progress) });
    this.overlay?.setFlash(0);
  }

  async runRuleTransition(
    rule: AdvRuleTransitionEntry,
    color: string,
    duration: number,
    fadeOut: boolean,
  ): Promise<void> {
    const span = this.nativeTimelineSpan;
    const source = firstString(rule.texture, rule.maskTexture);
    if (!source) return;
    const version = ++this.ruleTransitionVersion;
    const signal = this.transitionController.signal;
    const textureLease = await this.acquireTexture(source, signal).catch((error) => {
      if (this.destroyed || signal.aborted || version !== this.ruleTransitionVersion) return null;
      throw error;
    });
    if (!textureLease) return;
    if (this.destroyed || version !== this.ruleTransitionVersion) {
      textureLease.release();
      return;
    }
    const resolvedColor = colorComponents(color);
    // Screen-space UI/Transition owns coverage while it is active. Clear a
    // preceding plain Image fade without routing the rule through the DOM.
    this.overlay?.setCover(color, 0);
    const previousTextureLease = this.ruleTransitionTextureLease;
    this.ruleTransitionTextureLease = textureLease;
    this.ruleTransitionSource = source;
    const completion = this.ruleTransition.play({
      texture: textureLease.value,
      color: resolvedColor,
      duration,
      curve: rule.easingCurve,
      useGradient: Boolean(rule.gradient),
      fadeOut,
      ...(span ? { span } : {}),
    });
    previousTextureLease?.release();
    await completion;
    if (!fadeOut && (!span || span.to >= 1) && this.ruleTransitionTextureLease === textureLease) {
      this.ruleTransitionTextureLease = null;
      textureLease.release();
    }
    if (this.destroyed || version !== this.ruleTransitionVersion) return;
    this.state.cover.color = color;
    this.state.cover.opacity = fadeOut ? (span?.to ?? 1) : 1 - (span?.to ?? 1);
  }

  private clearRuleTransition(): void {
    this.ruleTransitionVersion += 1;
    this.ruleTransition.clear();
    this.ruleTransitionTextureLease?.release();
    this.ruleTransitionTextureLease = null;
    this.ruleTransitionSource = "";
  }

  private async restoreRuleTransition(
    snapshot: NonNullable<AdvStorySceneSeekSnapshot["ruleTransition"]>,
    signal: AbortSignal,
  ): Promise<void> {
    const textureLease = await this.acquireTexture(snapshot.source, signal);
    if (signal.aborted || this.destroyed) {
      textureLease.release();
      return;
    }
    const version = ++this.ruleTransitionVersion;
    this.ruleTransitionTextureLease = textureLease;
    this.ruleTransitionSource = snapshot.source;
    this.overlay?.setCover(this.state.cover.color, 0);
    void this.ruleTransition.restore(textureLease.value, snapshot.state).then(() => {
      if (this.destroyed || version !== this.ruleTransitionVersion) return;
      this.state.cover.opacity = snapshot.state.fadeOut ? 1 : 0;
      if (!snapshot.state.fadeOut && this.ruleTransitionTextureLease === textureLease) {
        this.ruleTransitionTextureLease = null;
        textureLease.release();
      }
    });
  }

  setVideoLayout(layout?: import("@haneoka/vega/renderer-kit").StoryVideoLayout): void {
    this.state.video.layout = layout;
    this.overlay?.canvasPass.setVideoLayout(layout);
  }

  async beginStageMediaClip(
    id: string,
    clip: VegaStageMediaClip,
    signal?: AbortSignal,
    createRaster?: StoryStageRasterFactory,
  ): Promise<() => void> {
    const pass = this.overlay?.canvasPass;
    if (!pass) throw new Error("Media layers are unavailable in this renderer");
    this.timelineMedia.get(id)?.close();
    const controller = new AbortController();
    const frame = this.frameCaptureContext;
    const abort = () => controller.abort();
    this.lifecycleController.signal.addEventListener("abort", abort, { once: true });
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted || this.lifecycleController.signal.aborted) abort();
    let element: HTMLVideoElement | undefined;
    let raster: StoryStageRaster | undefined;
    let release: (() => void) | undefined;
    let remove: (() => void) | undefined;
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      if (this.timelineMedia.get(id)?.close === close) this.timelineMedia.delete(id);
      controller.abort();
      signal?.removeEventListener("abort", abort);
      this.lifecycleController.signal.removeEventListener("abort", abort);
      remove?.();
      void Promise.resolve(raster?.dispose()).catch((error: unknown) => {
        if (!this.destroyed) this.state.error = error instanceof Error ? error.message : String(error);
      });
      if (element) {
        element.pause();
        element.removeAttribute("src");
        element.load();
      }
      release?.();
    };
    const load = async () => {
      const imageType = clip.mediaKind === "image" ? timelineAnimatedImageType(clip.source) : undefined;
      const quickTime =
        clip.mediaKind === "video" && /^(?:data:video\/quicktime[;,])|\.(?:mov|qt)(?:[?#]|$)/iu.test(clip.source);
      if (createRaster) {
        const viewport = this.videoCaptureSize ?? this.state.viewport;
        raster = await createRaster(
          { width: viewport.width * clip.width, height: viewport.height * clip.height },
          controller.signal,
        );
      } else if (quickTime || (imageType && typeof ImageDecoder === "function")) {
        const bytes = await (this.resources.loadSharedBytes?.(clip.source, controller.signal) ??
          this.resources.load(clip.source, controller.signal));
        raster = quickTime ? TimelinePngMovie.open(bytes) : await TimelineAnimatedImage.open(bytes, imageType!);
      }
      controller.signal.throwIfAborted();
      await raster?.sample(clip.offsetSeconds, clip.loop);
      if (clip.mediaKind === "video" && !raster) {
        const source = await this.resources.resolveRenderable(clip.source, controller.signal);
        release = source.release;
        controller.signal.throwIfAborted();
        element = document.createElement("video");
        element.playsInline = true;
        element.preload = "auto";
        element.muted = true;
        element.loop = clip.loop === true;
        element.playbackRate = clip.playbackRate;
        element.src = source.url;
        await waitForVideo(element, "loadeddata", controller.signal);
        const position =
          element.loop && element.duration > 0 ? clip.offsetSeconds % element.duration : clip.offsetSeconds;
        await seekVideoTime(element, position, controller.signal);
      }
      remove = await pass.addTimelineMedia(id, clip, element ?? raster?.canvas, controller.signal);
      controller.signal.throwIfAborted();
      this.timelineMedia.set(id, {
        clip,
        element,
        raster,
        started: frame?.nowSeconds() ?? this.authoredSeconds(),
        close,
      });
      if (element && !frame && !this.state.paused) await element.play();
    };
    try {
      await (frame ? frame.hold(load()) : load());
      return close;
    } catch (error) {
      close();
      if (error instanceof Error && error.name === "AbortError" && signal?.aborted) return () => {};
      throw error;
    }
  }

  timelineSubtitleText(): readonly string[] {
    return [...this.timelineMedia.values()]
      .sort((left, right) => right.clip.order - left.clip.order)
      .flatMap(({ raster }) => {
        const text = raster?.subtitleText?.();
        return text ? [text] : [];
      });
  }

  private updateTimelineMedia(): void {
    const now = this.authoredSeconds();
    for (const [id, layer] of this.timelineMedia) {
      const elapsed = Math.max(0, now - layer.started);
      this.overlay?.canvasPass.updateTimelineMediaAppearance(id, elapsed);
      if (!layer.raster || layer.sampling) continue;
      layer.sampling = true;
      const seconds = layer.clip.offsetSeconds + elapsed * layer.clip.playbackRate;
      void layer.raster
        .sample(seconds, layer.clip.loop)
        .then((updated) => {
          if (updated && this.timelineMedia.get(id) === layer) this.overlay?.canvasPass.refreshTimelineMedia(id);
        })
        .catch((error: unknown) => {
          if (this.timelineMedia.get(id) === layer) {
            layer.close();
            this.state.error = error instanceof Error ? error.message : String(error);
          }
        })
        .finally(() => {
          layer.sampling = false;
        });
    }
  }

  async showVideo(
    videoInfo: AdvVideoEntry | string,
    fadeIn = 0,
    startSeconds = 0,
    playbackRate = 1,
    signal?: AbortSignal,
    targetAlpha = 1,
  ): Promise<void> {
    this.videoPlaybackFailed = false;
    const generation = this.sceneGeneration;
    const overlay = this.overlay;
    const frameCapture = this.frameCaptureContext;
    this.frameCaptureVideo?.stopAudio();
    this.frameCaptureVideo = undefined;
    const previousSource = this.activeVideoSource();
    const source =
      typeof videoInfo === "string" ? videoInfo : firstString(videoInfo.playableUrl, videoInfo.src, videoInfo.url);
    overlay?.canvasPass.setVideoLayout(this.state.video.layout);
    if (source) this.retainPendingVideoSource(source);
    try {
      const load = async () => {
        const renderable = source ? await this.resolveEpisodeVideoRenderable(source, signal) : undefined;
        return overlay?.showVideo(
          videoInfo,
          playbackRate,
          signal,
          renderable?.url,
          startSeconds,
          () => this.state.paused || !!frameCapture,
        );
      };
      const video = await (frameCapture ? frameCapture.hold(load()) : load());
      if (this.destroyed || generation !== this.sceneGeneration || signal?.aborted || this.overlay !== overlay) return;
      if (!video) return;
      if (this.state.paused) video.pause();
      if (frameCapture) {
        this.frameCaptureVideo = {
          element: video,
          started: frameCapture.nowSeconds(),
          offset: startSeconds,
          stopAudio: video.muted ? () => {} : frameCapture.playVideoAudio(source, startSeconds, video.playbackRate),
        };
      }
      Object.assign(this.state.video, {
        visible: true,
        src: source,
        alpha: fadeIn > 0 ? 0 : clamp(targetAlpha),
        playbackRate: video.playbackRate,
        playing: !video.paused,
        ended: false,
      });
      this.overlay?.setVideoAlpha(fadeIn > 0 ? 0 : clamp(targetAlpha));
      // AdvClipCommand.PlayClip forgets its fade: the script (and the clip's
      // Delay timeline) continues from the first played frame.
      if (fadeIn > 0) void this.fadeVideo(targetAlpha, fadeIn).catch(() => {});
    } finally {
      if (source) this.releasePendingVideoSource(source);
      // clearVideo(false) deliberately suppresses a residency callback while
      // replacing a playing element. Once the replacement has settled, the
      // old source is no longer an active/pending owner and its resolver lease
      // can be released safely. Re-showing the same source keeps its lease only
      // if the replacement actually became an owner; a failed same-source load
      // must not strand the old object URL.
      if (previousSource && (previousSource !== source || !this.hasVideoSourceOwner(previousSource))) {
        this.releaseEpisodeVideoRenderable(previousSource);
      }
    }
  }

  async fadeVideo(alpha: number, duration = 0): Promise<void> {
    const from = finite(this.state.video.alpha, 1);
    const to = clamp(alpha);
    await this.runTween({
      duration,
      ease: resolveEase(6),
      update: (progress) => {
        const value = lerp(from, to, progress);
        this.state.video.alpha = value;
        this.overlay?.setVideoAlpha(value);
      },
    });
  }

  async hideVideo(fadeOut = 0): Promise<void> {
    if (fadeOut > 0) await this.fadeVideo(0, fadeOut);
    this.frameCaptureVideo?.stopAudio();
    this.frameCaptureVideo = undefined;
    this.overlay?.clearVideo();
    this.videoPlaybackFailed = false;
    Object.assign(this.state.video, {
      visible: false,
      src: "",
      alpha: 1,
      playing: false,
      ended: false,
      currentTime: 0,
      duration: 0,
      progress: 0,
    });
  }

  videoClock(): { mediaTime: number; paused: boolean; ended: boolean; failed: boolean } | undefined {
    const video = this.overlay?.videoElement;
    if (!video || !this.state.video.src) return undefined;
    const media = this.frameCaptureVideo;
    if (media?.element === video) {
      const mediaTime = this.frameCaptureMediaTime(media);
      return { mediaTime, paused: false, ended: mediaTime >= video.duration, failed: !!video.error };
    }
    return {
      mediaTime: videoPresentedTime(video),
      paused: video.paused,
      ended: video.ended,
      failed: Boolean(video.error) || this.videoPlaybackFailed,
    };
  }

  private frameCaptureMediaTime(media: NonNullable<ThreeStoryScene["frameCaptureVideo"]>): number {
    const elapsed = (this.frameCaptureContext?.nowSeconds() ?? media.started) - media.started;
    return Math.min(media.element.duration, media.offset + Math.max(0, elapsed) * media.element.playbackRate);
  }

  setVideoPaused(paused: boolean): void {
    if (this.frameCaptureContext) return;
    for (const [id, layer] of this.timelineMedia)
      if (layer.element) {
        if (paused) layer.element.pause();
        else if (!layer.element.ended)
          void layer.element.play().catch((error: unknown) => {
            if (!this.destroyed && !this.state.paused && this.timelineMedia.get(id) === layer)
              this.state.error = error instanceof Error ? error.message : String(error);
          });
      }
    const video = this.overlay?.videoElement;
    if (!video || !this.state.video.src) return;
    if (paused) {
      video.pause();
      this.state.video.playing = false;
    } else if (!video.ended && !video.error && !this.videoPlaybackFailed) {
      void video.play().catch((error: unknown) => {
        if (this.destroyed || this.overlay?.videoElement !== video || this.state.paused) return;
        this.videoPlaybackFailed = true;
        this.state.video.playing = false;
        this.state.error = error instanceof Error ? error.message : String(error);
      });
    }
  }

  skipVideo(): boolean {
    const video = this.overlay?.videoElement;
    if (!video) return false;
    video.currentTime = Number.isFinite(video.duration) ? video.duration : video.currentTime;
    return true;
  }

  seekVideoRatio(ratio: unknown): boolean {
    const video = this.overlay?.videoElement;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return false;
    video.currentTime = clamp(ratio) * video.duration;
    return true;
  }

  waitVideoEnded(signal?: AbortSignal): Promise<void> {
    if (this.frameCaptureContext && this.frameCaptureVideo) {
      const media = this.frameCaptureVideo;
      return this.frameCaptureContext.wait(
        (media.element.duration - this.frameCaptureMediaTime(media)) / media.element.playbackRate,
        signal,
      );
    }
    return this.overlay?.waitVideoEnded(signal) || Promise.resolve();
  }

  async setCommandPostEffect(profile: AdvPostEffectEntry | string | unknown, fade = 0): Promise<void> {
    const span = this.nativeTimelineSpan;
    const volumeProfile =
      typeof profile === "string"
        ? ({ name: profile, effectName: profile } satisfies UnityVolumeProfile)
        : (profile as UnityVolumeProfile | null);
    const key = advVolumeProfileKey(volumeProfile);
    if (!key || !volumeProfile) {
      await this.clearCommandPostEffects(fade);
      return;
    }

    let child = this.commandVolumes.get(key);
    if (!child) {
      child = { profile: volumeProfile, weight: 0, enabled: false, version: 0 };
      this.commandVolumes.set(key, child);
    } else {
      child.profile = volumeProfile;
    }
    const target = child.enabled ? 0 : 1;
    child.enabled = target > 0;
    const from = child.weight;
    const version = ++child.version;
    this.commandPostEffect = target > 0 ? volumeProfile : null;
    this.state.commandPostEffect = this.commandPostEffect;
    await this.runTween({
      duration: fade,
      // DOTween.To uses DOTween's default Ease.OutQuad in AdvChildVolume.
      ease: resolveEase(6),
      update: (progress) => {
        if (child?.version !== version) return;
        child.weight = lerp(from, target, progress);
        this.syncPostVolumeLayers();
      },
    });
    if (child.version === version && (!span || span.to >= 1)) child.weight = target;
    this.syncPostVolumeLayers();
  }

  async clearCommandPostEffects(fade = 0): Promise<void> {
    const span = this.nativeTimelineSpan;
    const transitions = [...this.commandVolumes.values()].map(async (child) => {
      const from = child.weight;
      const version = ++child.version;
      child.enabled = false;
      await this.runTween({
        duration: fade,
        ease: resolveEase(6),
        update: (progress) => {
          if (child.version !== version) return;
          child.weight = lerp(from, 0, progress);
          this.syncPostVolumeLayers();
        },
      });
      if (child.version === version && (!span || span.to >= 1)) child.weight = 0;
    });
    await Promise.all(transitions);
    this.commandPostEffect = null;
    this.state.commandPostEffect = null;
    this.syncPostVolumeLayers();
  }

  private syncPostPipeline(): void {
    this.syncFieldPostEffects();
    this.syncPostVolumeLayers();
  }

  private syncFieldPostEffects(): void {
    if (!this.pipeline) return;
    const lens = record(this.stagePostEffect?.curvedLens);
    const lensAttenuates = lens.attenuateByCameraDistance !== false;
    const lensIntensity = finite(lens.intensity) * (lensAttenuates ? this.fieldRendererState.curvedLensRate : 1);
    const backgroundBlur = this.fieldRendererState.backgroundBlur;
    this.pipeline.setEffects({
      blur: {
        enabled: backgroundBlur > 0.01,
        background: backgroundBlur,
        radiusMax: this.fieldRendererState.blurRadiusMax,
      },
      curvedLens: {
        enabled:
          lens.active !== false &&
          lensIntensity > 0 &&
          (finite(lens.horizontalRate) > 0 || finite(lens.verticalRate) > 0),
        center: { x: finite(record(lens.center).x, 0.5), y: finite(record(lens.center).y, 0.5) },
        intensity: lensIntensity,
        size: finite(lens.size, 0.35),
        softness: finite(lens.softness, 0.2),
        horizontalRate: finite(lens.horizontalRate, 1),
        verticalRate: finite(lens.verticalRate, 0.15),
        scale: finite(lens.scale, 1),
        reverse: lens.reverse !== false,
      },
    });
  }

  private syncPostVolumeLayers(): void {
    if (!this.pipeline) return;
    const volumeLayers: AdvVolumeLayer[] = [];
    if (this.stagePostEffect) {
      volumeLayers.push({ profile: this.stagePostEffect as UnityVolumeProfile, weight: 1 });
    }
    for (const child of this.commandVolumes.values()) {
      if (child.weight > 0) volumeLayers.push({ profile: child.profile, weight: child.weight });
    }
    this.pipeline.setVolumeLayers(volumeLayers);
    this.overlay?.canvasPass.setVolumeLayers(volumeLayers);
  }

  private effectContribution(effect: AdvEffectEntry): StoryRendererEffectContribution | null {
    const runtime = record(effect.runtime);
    const effectType = firstString(effect.effectType, runtime.effectType);
    if (!effectType) return null;
    const contribution = this.context.rendererExtensions?.effects.find(
      (candidate) => candidate.effectType === effectType,
    );
    if (!contribution) {
      throw new Error(`No renderer effect plugin is registered for effect type ${effectType}`);
    }
    return contribution;
  }

  private trackRendererEffectOperation(operation: Promise<void>): Promise<void> {
    const settled = operation.catch(() => undefined);
    this.pendingRendererEffectOperations.add(settled);
    void settled.then(() => {
      this.pendingRendererEffectOperations.delete(settled);
    });
    return operation;
  }

  private async disposeRendererEffectResource(
    instance: RendererExtensionEffectInstance,
    reason: string,
  ): Promise<void> {
    if (instance.resourceDisposed || !instance.resource) return;
    instance.resourceDisposed = true;
    const resource = instance.resource;
    instance.resource = null;
    try {
      await disposeVegaDisposable(resource);
    } catch (error) {
      console.warn(`[ThreeStoryScene] renderer effect ${instance.key} disposal failed during ${reason}`, error);
    }
  }

  private stopRendererExtensionEffect(key: string, reason: string): void {
    const instance = this.rendererExtensionEffects.get(key);
    if (!instance) return;
    this.rendererExtensionEffects.delete(key);
    instance.stopRequested = true;
    instance.detach();
    instance.controller.abort();
    if (instance.resource) {
      this.trackRendererEffectOperation(this.disposeRendererEffectResource(instance, reason));
    }
  }

  private stopRendererExtensionEffects(reason: string): void {
    for (const key of [...this.rendererExtensionEffects.keys()]) {
      this.stopRendererExtensionEffect(key, reason);
    }
  }

  private playRendererExtensionEffect(
    contribution: StoryRendererEffectContribution,
    effect: AdvEffectEntry,
    state: CommandEffectState,
    route: AdvEffectRoute,
  ): Promise<void> {
    const renderer = this.renderer;
    if (!renderer) {
      throw new Error(`Renderer effect ${contribution.id} cannot start before scene setup`);
    }
    const gl = renderer.getContext();
    if (!(gl instanceof WebGL2RenderingContext)) {
      throw new Error("Three renderer effects require WebGL2");
    }
    const targetScene = this.commandEffectScene(route);
    const anchor =
      route.phase === "advBack"
        ? this.backgroundField
        : route.phase === "character"
          ? this.stageNode(route.positionType ?? 5)
          : route.phase === "advFront"
            ? this.characterField
            : null;
    const controller = new AbortController();
    const instance: RendererExtensionEffectInstance = {
      key: state.key,
      contribution,
      controller,
      detach: this.bindControllerToSignal(controller, this.lifecycleController.signal),
      resource: null,
      stopRequested: false,
      resourceDisposed: false,
    };
    this.rendererExtensionEffects.set(state.key, instance);
    const rendererContext = this.createRendererContext(renderer, gl, {
      key: state.key,
      route,
      scene: targetScene,
      anchor,
      atOnce: state.atOnce,
      simulationSpeed: state.simulationSpeed * (state.sourceWindow?.playbackRate ?? 1),
      ...(state.sourceWindow ? { sourceWindow: state.sourceWindow } : {}),
    });
    const registry = this.context.rendererExtensions;
    if (!registry) {
      this.rendererExtensionEffects.delete(state.key);
      instance.detach();
      controller.abort();
      throw new Error("Renderer effect registry is unavailable");
    }
    const extensionContext: StoryRendererExtensionContext<ThreeRendererId, ThreeRendererContext> = {
      renderer: this.rendererId,
      rendererContext,
      runtime: this.runtime,
      state: this.state,
      resources: this.resources,
      signal: controller.signal,
      service: (key) => registry.service(key),
    };
    const definition =
      effect.runtime && typeof effect.runtime === "object"
        ? effect.runtime
        : (effect as Readonly<Record<string, unknown>>);
    const operation = Promise.resolve()
      .then(() => contribution.create(definition, extensionContext, controller.signal))
      .then(async (resource) => {
        if (!isVegaDisposable(resource)) {
          throw new TypeError(`Renderer effect ${contribution.id} did not return a disposable resource`);
        }
        instance.resource = resource;
        if (
          instance.stopRequested ||
          controller.signal.aborted ||
          this.destroyed ||
          this.rendererExtensionEffects.get(state.key) !== instance
        ) {
          await this.disposeRendererEffectResource(instance, "stale creation");
        }
      })
      .catch((error: unknown) => {
        if (this.rendererExtensionEffects.get(state.key) === instance) {
          this.rendererExtensionEffects.delete(state.key);
          this.commandEffectStates.delete(state.key);
        }
        instance.detach();
        if (instance.stopRequested || controller.signal.aborted || this.destroyed) {
          return;
        }
        throw error;
      });
    return this.trackRendererEffectOperation(operation);
  }

  async playCommandEffect(
    effect: AdvEffectEntry | null,
    options: {
      atOnce?: boolean;
      simulationSpeed?: number;
      positionType?: number;
      targetName?: string;
      canvasLayers?: readonly unknown[];
      sourceWindow?: NativeTimelineSourceWindow;
      expired?: boolean;
    } = {},
  ): Promise<void> {
    const key = firstString(options.targetName, effect?.name, "adv-command-effect");
    if (this.isCommandEffectPlaying(key)) {
      this.commandEffects.stop(key, Boolean(options.atOnce));
      this.stopRendererExtensionEffect(key, "command stop");
      this.commandEffectStates.delete(key);
      return;
    }
    if (!effect) return;
    const route = resolveAdvEffectRoute(options.canvasLayers, options.positionType);
    const state: CommandEffectState = {
      elapsedSeconds: 0,
      ...(options.sourceWindow ? { sourceWindow: options.sourceWindow } : {}),
      key,
      effect,
      atOnce: Boolean(options.atOnce),
      simulationSpeed: Math.max(0, finite(options.simulationSpeed, 1)),
      positionType: options.positionType,
      targetName: key,
      canvasLayers: [...(options.canvasLayers || [])],
    };
    this.commandEffectStates.set(key, state);
    if (options.expired) {
      state.expired = true;
      return;
    }
    const contribution = this.effectContribution(effect);
    if (contribution) {
      await this.playRendererExtensionEffect(contribution, effect, state, route);
      return;
    }
    if (!effect.runtime) {
      this.commandEffectStates.delete(key);
      throw new Error(`ADV effect ${effect.name || key} has no Unity particle prefab data`);
    }
    const anchor =
      route.phase === "advBack"
        ? this.backgroundField
        : route.phase === "character"
          ? this.stageNode(route.positionType ?? 5)
          : route.phase === "advFront"
            ? this.characterField
            : null;
    const rate = options.sourceWindow?.playbackRate ?? 1;
    const play = this.commandEffects.play(key, effect.runtime as unknown as UnityEffectRuntimeDefinition, {
      simulationSpeed: state.simulationSpeed * rate,
      initialSeconds: (options.sourceWindow?.offsetSeconds ?? 0) / rate,
      anchor,
      sortingOrderOverride: route.sortingOrder,
      targetScene: this.commandEffectScene(route),
    });
    await (this.frameCaptureContext ? this.frameCaptureContext.hold(play) : play);
  }

  isCommandEffectPlaying(key: string): boolean {
    return (
      this.commandEffectStates.get(key)?.expired === true ||
      this.commandEffects.isPlaying(key) ||
      this.rendererExtensionEffects.has(key)
    );
  }

  stopCommandEffects(): void {
    this.commandEffects.stop();
    this.stopRendererExtensionEffects("command effects stopped");
    this.commandEffectStates.clear();
  }

  async settleSeekSnapshotResources(): Promise<void> {
    await Promise.all([
      this.commandEffects.waitForPending(),
      this.stageEffects.waitForPending(),
      ...this.pendingRendererEffectOperations,
    ]);
  }

  seekSnapshotSafety(): SeekSnapshotSafety {
    if (this.timelineMedia.size) return { safe: false, reason: "video-active" };
    if (this.destroyed || !this.renderer) return { safe: false, reason: "scene-not-ready" };
    if (this.contextLost || this.contextRestoreController) return { safe: false, reason: "webgl-context-restoring" };
    if (this.characterModelRecoveryStates.size) return { safe: false, reason: "character-model-recovering" };
    if (this.pendingStageCapture || this.stageCaptureAlpha > 0.000001) {
      return { safe: false, reason: "stage-capture-active" };
    }
    if (this.pendingCharacterCommands.hasPendingLoads) {
      return { safe: false, reason: "character-load-active" };
    }
    if (this.commandEffects.hasPendingEffects || this.stageEffects.hasPendingEffects) {
      return { safe: false, reason: "particle-effect-loading" };
    }
    if (this.pendingRendererEffectOperations.size) {
      return { safe: false, reason: "renderer-effect-loading" };
    }
    if (this.backgroundBlurTweenController) return { safe: false, reason: "background-blur-active" };
    if (this.characterBlurTweenControllers.size || this.characterBrightnessTweenControllers.size) {
      return { safe: false, reason: "character-renderer-tween-active" };
    }
    if (this.state.video.visible || this.overlay?.videoElement) return { safe: false, reason: "video-active" };
    if (
      this.commandShakeControllers.size > 0 ||
      Math.abs(this.backgroundShake.x) > 0.000001 ||
      Math.abs(this.backgroundShake.y) > 0.000001 ||
      Math.abs(this.characterShake.x) > 0.000001 ||
      Math.abs(this.characterShake.y) > 0.000001
    ) {
      return { safe: false, reason: "transient-shake-active" };
    }
    if (this.cameraShakeMode === "stopping" && !this.timelineCameraShake) {
      return { safe: false, reason: "camera-shake-stopping" };
    }
    for (const item of new Set(this.cachedCharacterControllers.values())) {
      if (item.angleTweenController) return { safe: false, reason: `character-angle-active:${item.target}` };
      if (item.lookTweenController) return { safe: false, reason: `character-look-active:${item.target}` };
      if (item.lipSync.enabled || item.lipSync.motionSyncPcm || item.lipSync.sources.length) {
        return { safe: false, reason: `character-lip-active:${item.target}` };
      }
    }
    if (this.seekIndexCompilationActive) {
      for (const item of this.logicalCharacterStates.values()) {
        if (item.lipSync.enabled || item.lipSync.motionSyncPcm || item.lipSync.sources.length) {
          return { safe: false, reason: `logical-character-lip-active:${item.target}` };
        }
      }
    }
    return { safe: true };
  }

  createSeekSnapshot(): AdvStorySceneSeekSnapshot | null {
    if (!this.screenEffects.ready) return null;
    if (this.overlay && !this.overlay.canvasPass.ready) return null;
    if (!this.seekSnapshotSafety().safe) return null;
    const characters = this.seekIndexCompilationActive
      ? [...this.logicalCharacterStates.values()].map((item) => this.logicalCharacterSnapshot(item))
      : [...this.cachedCharacterControllers.entries()].map(([controllerIdentity, item]) => ({
          target: item.target,
          characterKey: item.characterKey,
          identity: controllerIdentity,
          controllerIdentity,
          visible: this.characterItems.get(item.target) === item,
          speculative: this.speculativeCharacterControllers.get(controllerIdentity) === item,
          entry: item.entry,
          positionType: item.positionType,
          worldPosition: item.worldPosition ? { ...item.worldPosition } : null,
          offset: { ...item.offset },
          ...(item.model.createSnapshot ? { modelState: item.model.createSnapshot() } : {}),
          alpha: item.alpha,
          brightness: item.brightness,
          facing: item.facing,
          roleAngle: item.roleAngle,
          angle: item.angle,
          bodyAngle: item.bodyAngle,
          angleOverride: item.angleOverride,
          lookX: item.lookX,
          lookY: item.lookY,
          lookOriginalX: item.lookOriginalX,
          lookOriginalY: item.lookOriginalY,
          lookOverride: item.lookOverride,
          blurIntensity: item.blurIntensity,
          sortingOrder: item.sortingOrder,
          rimLight: clonePlain(item.rimLight),
          presentation: [
            ...(item.currentMotionName ? [{ kind: "motion" as const, name: item.currentMotionName }] : []),
            ...(item.activeExpressionName ? [{ kind: "expression" as const, name: item.activeExpressionName }] : []),
          ],
          currentMotionName: item.currentMotionName,
          currentMotionFadeInSeconds: item.currentMotionFadeInSeconds,
          parameterLoopName: item.parameterLoopName,
          parameterLoopTimeline: this.captureParameterLoopTimeline(item.parameterLoopTimeline),
          eyeBlinkStopped: item.eyeBlinkStopped,
          currentExpressionName: item.currentExpressionName,
          currentExpressionFadeInSeconds: item.currentExpressionFadeInSeconds,
          activeExpressionName: item.activeExpressionName,
          activeExpressionFadeInSeconds: item.activeExpressionFadeInSeconds,
          pendingPausedMotion: item.pendingPausedMotion ? { ...item.pendingPausedMotion } : null,
          pendingPausedExpression: item.pendingPausedExpression ? { ...item.pendingPausedExpression } : null,
          // Active lip states are rejected by seekSnapshotSafety; retain the
          // normalized idle values without serializing browser audio objects.
          lipSync: {
            ...item.lipSync,
            motionSyncPcm: null,
            sources: [] as const,
            dampVelocity: { ...item.lipSync.dampVelocity },
            randomSeed: { ...item.lipSync.randomSeed },
          },
          paused: item.paused,
        }));
    return {
      version: STORY_SCENE_SEEK_SNAPSHOT_VERSION,
      rendererState: {
        kind: "three",
        version: 3,
        characterBlurIntensities: [...this.characterBlurIntensities],
        transforms: [...this.sceneTransforms].map(([target, value]) => ({
          target,
          current: { ...value.current },
          planned: { ...value.planned },
        })),
      },
      pluginState: clonePlain(this.state.pluginState),
      ...(this.state.video.layout ? { videoLayout: clonePlain(this.state.video.layout) } : {}),
      background: (this.state.background as AdvBackgroundEntry | null) || null,
      still: (this.state.still as AdvStillEntry | null) || null,
      stillAlpha: this.overlay?.stillAlpha || 0,
      stillBackgroundAlpha: this.overlay?.stillBackgroundAlpha || 0,
      stillOverlayAlpha: this.overlay?.stillOverlayAlpha || 0,
      stillAnimationIndex: this.overlay?.stillAnimationIndex || 0,
      frame: this.state.frame,
      frameName: this.state.frameName,
      frameOpacity: this.state.frameOpacity,
      frameSlide: this.state.frameSlide,
      frameEntries: clonePlain(this.state.frameEntries),
      frameParticles: this.overlay?.snapshotFrameParticles() ?? {},
      stillLayers: this.overlay?.canvasPass.snapshotStills() ?? [],
      stage: this.state.stage,
      screenEffects: this.screenEffects.snapshot(),
      screenFilterState: [...this.screenFilters].map(([target, entry]) => ({
        target,
        state: entry.controller.snapshot(),
      })),
      stageEnv: clonePlain(this.state.stageEnv),
      ...(this.stageParticleWindow ? { stageParticleWindow: {
        offsetSeconds: this.stageParticleWindow.offsetSeconds + this.stageParticleElapsed * this.stageParticleWindow.playbackRate,
        durationSeconds: Math.max(0, this.stageParticleWindow.durationSeconds - this.stageParticleElapsed),
        playbackRate: this.stageParticleWindow.playbackRate,
      } } : {}),
      stageOffsets: [...this.stageOffsets.entries()].map(([key, value]) => [key, { ...value }] as const),
      cameraState: clonePlain(this.cameraState),
      cameraShake: {
        enabled: this.cameraShakeMode === "playing",
        strength: this.cameraShakeStrength,
        cycleSeconds: this.cameraShakeCycleSeconds,
        vibrato: this.cameraShakeVibrato,
        randomness: this.cameraShakeRandomness,
        ...(this.timelineCameraShake ? { timeline: clonePlain(this.timelineCameraShake) } : {}),
      },
      fieldRendererState: clonePlain(this.fieldRendererState),
      postEffect: clonePlain(this.state.postEffect),
      commandVolumes: [...this.commandVolumes.entries()].map(([key, child]) => ({
        key,
        profile: child.profile,
        weight: child.weight,
        enabled: child.enabled,
      })),
      commandEffects: [...this.commandEffectStates.values()]
        .filter((entry) => this.isCommandEffectPlaying(entry.key))
        .map(({ elapsedSeconds, ...entry }) => ({
          ...entry,
          sourceWindow: {
            offsetSeconds:
              (entry.sourceWindow?.offsetSeconds ?? 0) + elapsedSeconds * (entry.sourceWindow?.playbackRate ?? 1),
            durationSeconds: Math.max(0, (entry.sourceWindow?.durationSeconds ?? 0) - elapsedSeconds),
            playbackRate: entry.sourceWindow?.playbackRate ?? 1,
          },
          canvasLayers: [...entry.canvasLayers],
        })),
      effect: this.state.effect,
      effects: clonePlain(this.state.effects),
      cover: clonePlain(this.state.cover),
      ruleTransition: (() => {
        const state = this.ruleTransition.snapshot();
        return state && this.ruleTransitionSource ? { source: this.ruleTransitionSource, state } : undefined;
      })(),
      talk: clonePlain(this.state.talk),
      // Story-title visibility is controlled by a Vue timer outside the scene;
      // shortcut seek never replays elapsed UI-only title time.
      title: { ...clonePlain(this.state.title), visible: false },
      location: clonePlain(this.state.location),
      subtitles: clonePlain(this.state.subtitles),
      chat: clonePlain(this.state.chat),
      choices: clonePlain(this.state.choices),
      dofActive: Boolean(this.state.dofActive),
      characters,
      lifecycle: {
        propertyAnimations: this.propertyAnimations.snapshot(),
        animationClock:
          this.clockMode === "owned"
            ? { mode: "owned", started: this.sceneClockStarted, snapshot: this.animationClock.snapshot() }
            : { mode: "legacy-wall" },
        characterLoadSequence: this.characterLoadSequence,
        characterLoadTokens: [...this.characterLoadTokens.entries()],
        characterControllerIdentities: [...this.characterControllerIdentities.entries()],
        pendingCharacters: this.pendingCharacterCommands.createSnapshot(),
        characterPriorityOrder: [...this.characterPriorityOrder],
      },
    };
  }

  async restoreSeekSnapshot(snapshot: PortableAdvStorySceneSeekSnapshot, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted || this.destroyed) return;
    if (snapshot.version !== STORY_SCENE_SEEK_SNAPSHOT_VERSION) {
      throw new Error(`Unsupported ADV scene seek snapshot version: ${String(snapshot.version)}`);
    }
    if (!isDetailedThreeStorySceneSeekSnapshot(snapshot)) {
      throw new Error("Unsupported Three scene checkpoint");
    }
    const storedClock = snapshot.lifecycle.animationClock;
    let clockSnapshot: SceneAnimationClockSnapshot | null = null;
    let clockStarted = false;
    if (storedClock !== undefined) {
      if (!storedClock || (storedClock.mode !== "owned" && storedClock.mode !== "legacy-wall"))
        throw new TypeError("Invalid Three scene clock domain");
      if (storedClock.mode === "owned") {
        if (typeof storedClock.started !== "boolean") throw new TypeError("Invalid Three scene clock start state");
        clockSnapshot = SceneAnimationClock.validateSnapshot(storedClock.snapshot);
        clockStarted = storedClock.started;
        if (!clockStarted && (clockSnapshot.frame !== 0 || clockSnapshot.timeSeconds !== 0))
          throw new TypeError("Invalid unstarted Three scene clock point");
      }
    }
    // A pending browser-side model load has no serializable continuation. Such
    // a checkpoint must never have passed seekSnapshotSafety in the first place.
    if (snapshot.lifecycle.pendingCharacters.loads.length) {
      throw new Error("ADV seek snapshot contains a pending character load");
    }
    const owner = new AbortController();
    this.snapshotRestoreOwner?.abort();
    this.snapshotRestoreOwner = owner;
    const parents = [this.lifecycleController.signal, ...(signal ? [signal] : [])];
    const abort = (): void => owner.abort();
    if (parents.some((parent) => parent.aborted)) owner.abort();
    else for (const parent of parents) parent.addEventListener("abort", abort, { once: true });
    signal = owner.signal;
    try {
      // Background replacement already has an acquire-then-swap lifetime. Do it
      // before clearing any seek-owned state and keep the request signal attached
      // so an abandoned seek releases only its newly acquired lease.
      await this.setBackground(snapshot.background, 0, undefined, signal);
      if (signal.aborted || this.destroyed || this.snapshotRestoreOwner !== owner) return;
      this.cancelTransitionsForSeek();
      if (clockSnapshot) {
        this.animationClock.restore(clockSnapshot);
        this.clockMode = "owned";
        this.sceneClockStarted = clockStarted;
      } else {
        this.animationClock.reset();
        this.clockMode = "legacy-wall";
        this.sceneClockStarted = true;
      }
      this.previousFrameTime = performance.now();
      this.targetFrameClock.reset();
      this.syncProviderClockOwnership();
      if (signal?.aborted || this.destroyed) return;

      // Clear transient offsets first. Persistent CameraShake is restored from
      // its logical enabled/configuration state below and starts a fresh cycle.
      this.resetShakeState();
      this.cancelPendingStageCapture(true);
      this.clearRuleTransition();
      this.commandEffects.dispose();
      this.stageEffects.dispose();
      this.commandEffectStates.clear();
      this.stageParticleKeys.clear();
      await this.hideVideo(0);
      if (signal?.aborted || this.destroyed) return;
      this.prepareCharactersForSeekRestore();
      for (const position of this.characterBlurIntensities.keys()) this.characterBlurIntensities.set(position, 0);
      if (snapshot.rendererState.characterBlurIntensities) {
        for (const [position, intensity] of snapshot.rendererState.characterBlurIntensities)
          this.characterBlurIntensities.set(position, intensity);
      } else {
        for (const character of snapshot.characters)
          if (character.visible) this.characterBlurIntensities.set(character.positionType, character.blurIntensity);
      }
      for (const character of snapshot.characters) {
        this.logicalCharacterStates.set(character.controllerIdentity, this.restoreLogicalCharacterState(character));
      }
      const stageEnv = snapshot.stageEnv;
      this.state.stage = snapshot.stage;
      this.state.pluginState = clonePlain(snapshot.pluginState ?? {});
      this.setVideoLayout(snapshot.videoLayout ? clonePlain(snapshot.videoLayout) : undefined);
      this.sceneTransforms.clear();
      for (const transform of snapshot.rendererState.transforms)
        this.sceneTransforms.set(transform.target, {
          current: { ...transform.current },
          planned: { ...transform.planned },
        });
      this.propertyAnimations.restore(snapshot.lifecycle.propertyAnimations ?? []);
      await this.screenEffects.restore(snapshot.screenEffects ?? [], signal);
      if (signal?.aborted || this.destroyed) return;
      for (const entry of this.screenFilters.values()) entry.controller.dispose();
      this.screenFilters.clear();
      for (const entry of snapshot.screenFilterState ?? [])
        this.screenFilter(entry.target)?.controller.restore(entry.state);
      this.applyStageEnv(stageEnv.focusPosition);
      this.applyStageLight(stageEnv.light);
      this.changeStageParticleEffects(stageEnv.effect, snapshot.stageParticleWindow);
      this.applyStagePostEffect(stageEnv.postEffect);
      this.state.stageEnv = clonePlain(stageEnv);

      this.stageOffsets.clear();
      for (const [positionType, offset] of snapshot.stageOffsets) {
        this.stageOffsets.set(Number(positionType), { ...offset });
      }
      Object.assign(this.cameraState, clonePlain(snapshot.cameraState));
      Object.assign(this.fieldRendererState, clonePlain(snapshot.fieldRendererState));
      if (snapshot.cameraShake.timeline) {
        this.cameraShakeStrength = snapshot.cameraShake.strength;
        this.cameraShakeCycleSeconds = snapshot.cameraShake.cycleSeconds;
        this.cameraShakeVibrato = snapshot.cameraShake.vibrato;
        this.cameraShakeRandomness = snapshot.cameraShake.randomness;
        this.restoreTimelineCameraShake(clonePlain(snapshot.cameraShake.timeline));
      } else if (snapshot.cameraShake.enabled) {
        await this.enableCameraShake(
          snapshot.cameraShake.strength,
          snapshot.cameraShake.cycleSeconds,
          snapshot.cameraShake.vibrato,
          snapshot.cameraShake.randomness,
          0,
        );
        if (signal.aborted || this.destroyed) return;
      }

      const snapshotControllerIdentities = new Set(
        snapshot.characters.map((character) => character.controllerIdentity),
      );
      for (const [identity, item] of this.cachedCharacterControllers) {
        if (snapshotControllerIdentities.has(identity)) continue;
        this.speculativeCharacterControllers.set(identity, item);
        this.resetLipSync(item);
        item.paused = false;
        item.pendingPausedMotion = null;
        item.pendingPausedExpression = null;
        this.invokeCharacterModel(item, "reset extra seek controller", undefined, (model) => model.setPaused(false));
      }

      const orderedCharacters = [...snapshot.characters].sort(
        (left, right) => Number(left.visible) - Number(right.visible),
      );
      for (const character of orderedCharacters) {
        if (signal?.aborted || this.destroyed) return;
        let item = this.cachedCharacterControllers.get(character.controllerIdentity);
        if (!item && character.visible) {
          await this.placeCharacter(
            {
              targetName: character.target,
              targets: [{ target: character.target }],
              characterModel: character.entry,
              characterKey: character.characterKey,
              controllerIdentity: character.controllerIdentity,
              characterWorldPosition: character.worldPosition || undefined,
              characterPresentation: {
                motionName: character.currentMotionName,
                expressionName: character.activeExpressionName || character.currentExpressionName,
                fadeInSeconds: character.currentMotionFadeInSeconds,
              },
              motionName: character.currentMotionName,
              expressionName: character.activeExpressionName || character.currentExpressionName,
            },
            character.positionType,
            0,
            false,
          );
          if (signal?.aborted || this.destroyed) return;
          item = this.cachedCharacterControllers.get(character.controllerIdentity);
        }
        if (!item) {
          if (!character.visible) continue;
          throw new Error(`ADV seek could not restore visible character ${character.target}`);
        }
        const portrait = this.normalizeCharacterModelEntry(character.entry).runtime?.imageUrl;
        if (
          portrait &&
          item.model instanceof StaticPortraitModel &&
          this.normalizeCharacterModelEntry(item.entry).runtime?.imageUrl !== portrait
        )
          await this.replacePortrait(item, character.entry, signal);
        item.positionType = character.positionType;
        item.worldPosition = character.worldPosition ? { ...character.worldPosition } : null;
        Object.assign(item.offset, character.offset);
        item.alpha = character.alpha;
        item.brightness = character.brightness;
        item.facing = character.facing;
        item.roleAngle = character.roleAngle;
        item.angle = character.angle;
        item.bodyAngle = character.bodyAngle;
        item.angleOverride = character.angleOverride;
        item.lookX = character.lookX;
        item.lookY = character.lookY;
        item.lookOriginalX = character.lookOriginalX;
        item.lookOriginalY = character.lookOriginalY;
        item.lookOverride = character.lookOverride;
        item.sortingOrder = character.sortingOrder;
        item.rimLight = clonePlain(character.rimLight);
        item.currentMotionName = character.currentMotionName;
        item.currentMotionFadeInSeconds = character.currentMotionFadeInSeconds;
        item.parameterLoopName = character.parameterLoopName ?? "";
        item.parameterLoopTimeline = character.parameterLoopTimeline
          ? {
              ...character.parameterLoopTimeline,
              events: character.parameterLoopTimeline.events.map((event) => ({ ...event })),
            }
          : undefined;
        item.eyeBlinkStopped = character.eyeBlinkStopped ?? false;
        item.currentExpressionName = character.currentExpressionName;
        item.currentExpressionFadeInSeconds = character.currentExpressionFadeInSeconds;
        item.activeExpressionName = character.activeExpressionName;
        item.activeExpressionFadeInSeconds = character.activeExpressionFadeInSeconds;
        item.pendingPausedMotion = character.pendingPausedMotion ? { ...character.pendingPausedMotion } : null;
        item.pendingPausedExpression = character.pendingPausedExpression
          ? { ...character.pendingPausedExpression }
          : null;
        item.harmonicTime = 0;
        item.lipSync = {
          ...character.lipSync,
          motionSyncPcm: null,
          sources: [],
          dampVelocity: { ...character.lipSync.dampVelocity },
          randomSeed: { ...character.lipSync.randomSeed },
        };
        item.paused = character.paused;
        const restoreMotion = character.pendingPausedMotion?.name;
        const restoreExpression = character.pendingPausedExpression?.name;
        const prepared = await Promise.all([
          restoreMotion && item.model.prepareMotion ? item.model.prepareMotion(restoreMotion) : true,
          restoreExpression && item.model.prepareExpression ? item.model.prepareExpression(restoreExpression) : true,
        ]);
        if (signal.aborted || this.destroyed) return;
        if (prepared.some((result) => result === false)) {
          throw new Error(`ADV seek could not prepare paused presentation for character ${character.target}`);
        }
        this.invokeCharacterModel(item, "restore seek presentation", undefined, (model) => {
          model.clearPausedRequests?.();
          model.setPaused(false);
          model.stopMotions();
          model.stopParameterLoopMotion?.(0);
          model.resetExpressionParametersToDefault();
          if (item.currentMotionName) model.playMotion(item.currentMotionName, 0);
          if (
            character.modelState === undefined &&
            (!character.parameterLoopTimeline || !model.restoreParameterLoopTimeline) &&
            item.parameterLoopName
          )
            model.playParameterLoopMotion?.(item.parameterLoopName, 0);
          if (item.activeExpressionName) model.playExpression(item.activeExpressionName, 0);
          model.setEyeBlinkStopped?.(item.eyeBlinkStopped, 0);
          model.setMotionSpeed(this.playbackSpeedRate);
          if (item.paused) model.setPaused(true);
          model.primeInitialFrame(this.characterParameterFrame(item));
        });
        if (character.modelState !== undefined) await item.model.restoreSnapshot?.(character.modelState);
        else if (character.parameterLoopTimeline)
          await item.model.restoreParameterLoopTimeline?.(character.parameterLoopTimeline);
        if (signal?.aborted || this.destroyed) return;
        if (item.lookOverride) {
          this.invokeCharacterModel(item, "restore seek look", undefined, (model) =>
            model.setEyeBallPosition(item.lookX, item.lookY),
          );
        }
        this.characterPresentationHistory.set(
          character.target,
          character.presentation.map((event) => ({ ...event })),
        );
        this.layoutCharacter(item);
        if (character.visible) this.registerVisibleCharacter(character.target, item);
        if (character.speculative) {
          this.speculativeCharacterControllers.set(character.controllerIdentity, item);
        }
      }

      this.characterPriorityOrder = [...snapshot.lifecycle.characterPriorityOrder];
      this.characterControllerIdentities.clear();
      for (const [target, identity] of snapshot.lifecycle.characterControllerIdentities) {
        this.characterControllerIdentities.set(target, identity);
      }
      this.characterLoadTokens.clear();
      for (const [target, token] of snapshot.lifecycle.characterLoadTokens) {
        this.characterLoadTokens.set(target, token);
      }
      this.characterLoadSequence = Math.max(
        this.characterLoadSequence,
        snapshot.lifecycle.characterLoadSequence,
        0,
        ...snapshot.lifecycle.characterLoadTokens.map(([, token]) => token),
      );
      this.pendingCharacterCommands.restoreSnapshot(snapshot.lifecycle.pendingCharacters);

      await this.stageEffects.waitForPending();
      if (signal?.aborted || this.destroyed) return;
      for (const entry of snapshot.commandEffects) {
        if (entry.expired) {
          this.commandEffectStates.set(entry.key, { ...entry, elapsedSeconds: 0 });
          continue;
        }
        await this.playCommandEffect(entry.effect, {
          sourceWindow: entry.sourceWindow,
          atOnce: entry.atOnce,
          simulationSpeed: entry.simulationSpeed,
          positionType: entry.positionType,
          targetName: entry.targetName,
          canvasLayers: entry.canvasLayers,
        });
        if (signal?.aborted || this.destroyed) return;
      }
      const canvas = this.overlay?.canvasPass;
      const layerTransaction = canvas?.beginLayerTransaction();
      const targetStillKeys = new Set<string>();
      const targetFrameKeys = new Set<string>();
      const targetFrameEntries = clonePlain(snapshot.frameEntries);
      try {
        if (canvas && snapshot.stillLayers) {
          ++this.stillGeneration;
          this.stillOperations.clear();
          for (const layer of snapshot.stillLayers) {
            const presentation = this.context.rendererExtensions
              ?.service(STORY_STILL_PRESENTATION_PROVIDER)
              ?.resolve(layer.still);
            if (
              !(await canvas.stageStill(
                layerTransaction!,
                layer.key,
                layer.still,
                layer.opacity,
                presentation,
                0,
                signal,
              ))
            ) {
              if (signal?.aborted || this.destroyed) {
                canvas.discardLayerTransaction(layerTransaction!);
                return;
              }
              throw new Error(`ADV seek could not stage still ${layer.key}`);
            }
            targetStillKeys.add(layer.key);
          }
        } else if (canvas) {
          await canvas.setStill(String(snapshot.still?.url || ""), snapshot.stillAlpha, signal);
        }
        if (canvas && layerTransaction) {
          for (const [key, value] of Object.entries(targetFrameEntries)) {
            if (!value.frame || value.opacity <= 0.001) continue;
            if (!(await canvas.stageFrame(layerTransaction, key, value.frame, value.opacity, signal))) {
              if (signal?.aborted || this.destroyed) {
                canvas.discardLayerTransaction(layerTransaction);
                return;
              }
              throw new Error(`ADV seek could not stage frame ${key}`);
            }
            targetFrameKeys.add(key);
          }
        }
        if (signal?.aborted || this.destroyed) {
          if (canvas && layerTransaction) canvas.discardLayerTransaction(layerTransaction);
          return;
        }
        if (canvas && layerTransaction) {
          canvas.commitLayerTransaction(layerTransaction);
          if (snapshot.stillLayers) {
            canvas.clearStills(targetStillKeys);
            for (const layer of snapshot.stillLayers)
              canvas.restoreStillAnimation(layer.key, layer.animation, layer.visible);
            this.state.still = canvas.topStill;
          } else {
            canvas.clearStills();
            this.state.still = snapshot.still ?? null;
          }
          canvas.clearFramesExcept(targetFrameKeys);
        }
      } catch (error) {
        if (canvas && layerTransaction) canvas.discardLayerTransaction(layerTransaction);
        throw error;
      }
      if (signal?.aborted || this.destroyed) return;
      this.overlay?.setStillViewAlpha(snapshot.stillBackgroundAlpha, snapshot.stillOverlayAlpha);
      this.overlay?.setStillAnimationIndex(snapshot.stillAnimationIndex);
      this.state.frame = snapshot.frame;
      this.state.frameName = snapshot.frameName;
      this.state.frameOpacity = snapshot.frameOpacity;
      this.state.frameSlide = snapshot.frameSlide;
      this.state.frameEntries = targetFrameEntries;
      for (const [key, value] of Object.entries(targetFrameEntries)) {
        if (!value.frame || value.opacity <= 0.001) continue;
        this.setFrameOpacity(value.opacity, value.slide, key);
      }
      this.overlay?.restoreFrameParticles(snapshot.frameParticles ?? {});

      this.commandVolumes.clear();
      for (const child of snapshot.commandVolumes) {
        this.commandVolumes.set(child.key, {
          profile: child.profile as UnityVolumeProfile,
          weight: clamp(child.weight),
          enabled: child.enabled,
          version: 0,
        });
      }
      this.commandPostEffect = [...this.commandVolumes.values()].find((child) => child.enabled)?.profile ?? null;
      this.state.commandPostEffect = this.commandPostEffect;
      this.state.postEffect = clonePlain(snapshot.postEffect);
      this.state.talk = clonePlain(snapshot.talk);
      this.state.title = clonePlain(snapshot.title);
      this.state.location = clonePlain(snapshot.location);
      this.state.subtitles = clonePlain(snapshot.subtitles);
      this.state.chat = clonePlain(snapshot.chat);
      this.state.choices = clonePlain(snapshot.choices);
      this.state.dofActive = snapshot.dofActive;
      this.state.effect = snapshot.effect;
      this.state.effects = clonePlain(snapshot.effects);
      this.setCover(snapshot.cover.color, snapshot.cover.opacity);
      if (snapshot.ruleTransition) {
        await this.restoreRuleTransition(snapshot.ruleTransition, signal);
        if (signal.aborted || this.destroyed) return;
      }
      this.syncPostPipeline();
      this.refreshStageNodes();
      this.applyTransforms();
      this.trimIdleResidentControllers();
    } finally {
      for (const parent of parents) parent.removeEventListener("abort", abort);
      if (this.snapshotRestoreOwner === owner) this.snapshotRestoreOwner = null;
    }
  }

  focusPoint(positionType: unknown): Vec3 {
    return this.focusPointInternal(positionType);
  }

  characterAtPosition(positionType: unknown): StoryCharacter | null {
    const key = Number(positionType) || 0;
    for (const item of this.characterItems.values()) {
      if (item.positionType === key) return item;
    }
    const logical = this.logicalCharacterAtPosition(key);
    if (logical) return { target: logical.target, positionType: logical.positionType } as StoryCharacter;
    return null;
  }

  setCameraRoll(angle: number, duration = 0, easeValue: unknown = 6, signal?: AbortSignal): Promise<void> {
    const from = this.cameraState.angle;
    const target = finite(angle);
    const token = this.beginCameraTween(["angle"]);
    return this.runTween({
      duration,
      ease: resolveEase(easeValue, 6),
      signal,
      update: (progress) => {
        if (!this.ownsCameraTween(token, "angle")) return;
        this.cameraState.angle = lerp(from, target, progress);
        this.applyTransforms();
      },
    });
  }

  prepareLook(
    target: string,
    lookX: number,
    lookY: number,
    duration = 0,
    enabled = true,
  ): (() => Promise<void>) | null {
    this.adoptCharacterPropertyChannels(target, ["lookX", "lookY"]);
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target);
      if (!logical) return null;
      if (enabled && !logical.lookOverride) {
        logical.lookOriginalX = logical.lookX;
        logical.lookOriginalY = logical.lookY;
        logical.lookOverride = true;
      }
      return async () => this.setLook(target, lookX, lookY, duration, enabled);
    }
    const expectedItem = this.cachedCharacterController(target);
    const loadToken = expectedItem ? null : this.selectedPendingCharacterToken(target);
    if (!expectedItem && loadToken == null) return null;

    const targetX = finite(lookX);
    const targetY = finite(lookY);
    let stopX = 0;
    let stopY = 0;
    if (expectedItem) {
      if (enabled) {
        // SetLookEnabled(true) precedes DelaySeconds and captures the original
        // eye parameters on the first false -> true transition.
        this.enableLookOverride(expectedItem);
      } else {
        // Stop captures its return target before DelaySeconds but does not
        // disable the late Look override until the tween completes.
        // SetLookEnabled(false) clears OriginalLookX/Y, so a repeated Stop
        // samples zero while leaving the controller's current look fields free
        // to tween invisibly just as the native controller does.
        stopX = expectedItem.lookOverride ? expectedItem.lookOriginalX : 0;
        stopY = expectedItem.lookOverride ? expectedItem.lookOriginalY : 0;
      }
    } else if (enabled && loadToken != null) {
      this.pendingCharacterCommands.queueLookOverridePreparation(target, loadToken);
    }

    return async () => {
      if (expectedItem) {
        this.cancelPendingLookWait(target);
        if (enabled) {
          await this.tweenLook(expectedItem, targetX, targetY, duration, false);
        } else {
          await this.tweenLook(expectedItem, stopX, stopY, duration, true);
        }
        return;
      }
      if (loadToken == null || this.characterLoadTokens.get(target) !== loadToken) return;
      await this.setLook(target, targetX, targetY, duration, enabled);
    };
  }

  prepareLookTarget(
    target: string,
    targetPositionType: number,
    duration = 0,
    enabled = true,
    lookTargetName?: string,
  ): (() => Promise<void>) | null {
    if (!enabled) return this.prepareLook(target, 0, 0, duration, false);

    const sourceCharacter = this.seekIndexCompilationActive ? null : this.cachedCharacterController(target);
    const sourceLogical = this.logicalCharacterByTarget(target);
    const sourceHead = sourceCharacter
      ? (this.applyTransforms(), this.characterHeadWorldPosition(sourceCharacter))
      : sourceLogical
        ? this.logicalCharacterHeadWorldPosition(sourceLogical)
        : this.pendingCharacterHeadWorldPosition(target);
    const targetHead = this.characterHeadWorldPositionAtPosition(targetPositionType, lookTargetName);
    // Native exits immediately when either controller cannot be resolved;
    // DelaySeconds is not entered on this path.
    if (!sourceHead || !targetHead) return null;
    const look = computeAdvLookTarget(sourceHead, targetHead);
    return this.prepareLook(target, look.x, look.y, duration, true);
  }

  async setLook(target: string, lookX: number, lookY: number, duration = 0, enabled = true): Promise<void> {
    this.adoptCharacterPropertyChannels(target, ["lookX", "lookY"]);
    // RefreshLookCancellationToken cancels the preceding Look/Stop task before
    // either the loaded or Web-staged path starts the new linear tween.
    this.cancelPendingLookWait(target);
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target);
      if (!logical) return;
      if (enabled) {
        if (!logical.lookOverride) {
          logical.lookOriginalX = logical.lookX;
          logical.lookOriginalY = logical.lookY;
        }
        logical.lookOverride = true;
        logical.lookX = finite(lookX);
        logical.lookY = finite(lookY);
      } else {
        logical.lookX = logical.lookOriginalX;
        logical.lookY = logical.lookOriginalY;
        logical.lookOriginalX = 0;
        logical.lookOriginalY = 0;
        logical.lookOverride = false;
      }
      return;
    }
    const item = this.cachedCharacterController(target);
    if (!item) {
      const token = this.selectedPendingCharacterToken(target);
      const resolvedDuration = Math.max(0, finite(duration));
      if (
        token != null &&
        this.pendingCharacterCommands.queueLook(target, token, {
          kind: enabled ? "set" : "stop",
          x: finite(lookX),
          y: finite(lookY),
          durationSeconds: resolvedDuration,
          queuedAtSeconds: this.authoredSeconds(),
        })
      ) {
        // A blocking Look command still owns its authored duration even while
        // the Web-only model load is pending. noWait callers detach this task.
        const controller = new AbortController();
        this.pendingLookWaitControllers.set(target, controller);
        try {
          await this.runTween({ duration: resolvedDuration, signal: controller.signal });
        } finally {
          if (this.pendingLookWaitControllers.get(target) === controller) {
            this.pendingLookWaitControllers.delete(target);
          }
        }
      }
      return;
    }
    if (!enabled) {
      await this.disableLookOverride(item, duration);
      return;
    }
    this.enableLookOverride(item);
    await this.tweenLook(item, finite(lookX), finite(lookY), duration, false);
  }

  /**
   * Fast-forward Look commands that Unity executed while its already-loaded
   * character existed, but the browser character was still being prepared.
   * Each new event cancels the preceding linear tween; Stop returns to the
   * eye position captured by the first active Set before releasing override.
   */
  private restorePendingLook(
    item: StoryCharacter,
    events: readonly PendingCharacterLookEvent[],
    overridePrepared = false,
  ): void {
    const sampled = this.invokeCharacterModel(item, "sample pending look", { x: item.lookX, y: item.lookY }, (model) =>
      model.eyeBallPosition(),
    );
    let originalX = sampled.x;
    let originalY = sampled.y;
    let currentX = sampled.x;
    let currentY = sampled.y;
    let override = overridePrepared;
    let tweenState: {
      readonly startSeconds: number;
      readonly endSeconds: number;
      readonly fromX: number;
      readonly fromY: number;
      readonly toX: number;
      readonly toY: number;
      readonly disableAfter: boolean;
    } | null = null;

    const advance = (seconds: number): void => {
      if (!tweenState) return;
      const duration = tweenState.endSeconds - tweenState.startSeconds;
      const progress = duration <= 0 ? 1 : clamp((seconds - tweenState.startSeconds) / duration);
      currentX = lerp(tweenState.fromX, tweenState.toX, progress);
      currentY = lerp(tweenState.fromY, tweenState.toY, progress);
      if (progress < 1) return;
      if (tweenState.disableAfter) override = false;
      tweenState = null;
    };

    for (const event of events) {
      advance(event.queuedAtSeconds);
      if (event.kind === "set") {
        if (!override) {
          originalX = currentX;
          originalY = currentY;
        }
        override = true;
        tweenState = {
          startSeconds: event.queuedAtSeconds,
          endSeconds: event.queuedAtSeconds + Math.max(0, event.durationSeconds),
          fromX: currentX,
          fromY: currentY,
          toX: event.x,
          toY: event.y,
          disableAfter: false,
        };
      } else {
        tweenState = {
          startSeconds: event.queuedAtSeconds,
          endSeconds: event.queuedAtSeconds + Math.max(0, event.durationSeconds),
          fromX: currentX,
          fromY: currentY,
          toX: override ? originalX : 0,
          toY: override ? originalY : 0,
          disableAfter: true,
        };
      }
    }

    const now = this.authoredSeconds();
    advance(now);
    item.lookOriginalX = originalX;
    item.lookOriginalY = originalY;
    item.lookX = currentX;
    item.lookY = currentY;
    item.lookOverride = override;
    if (override && tweenState) {
      const remaining = Math.max(0, tweenState.endSeconds - now);
      void this.tweenLook(item, tweenState.toX, tweenState.toY, remaining, tweenState.disableAfter);
    }
  }

  async setLookTarget(
    target: string,
    targetPositionType: number,
    duration = 0,
    enabled = true,
    lookTargetName?: string,
  ): Promise<void> {
    this.cancelPendingLookWait(target);
    if (this.seekIndexCompilationActive) {
      if (!enabled) {
        await this.setLook(target, 0, 0, duration, false);
        return;
      }
      const source = this.logicalCharacterByTarget(target);
      const sourceHead = source ? this.logicalCharacterHeadWorldPosition(source) : null;
      const targetHead = this.characterHeadWorldPositionAtPosition(targetPositionType, lookTargetName);
      if (!sourceHead || !targetHead) return;
      const look = computeAdvLookTarget(sourceHead, targetHead);
      await this.setLook(target, look.x, look.y, duration, true);
      return;
    }
    const sourceCharacter = this.cachedCharacterController(target);
    if (!sourceCharacter) {
      if (!enabled) {
        await this.setLook(target, 0, 0, duration, false);
        return;
      }
      const sourceHead = this.pendingCharacterHeadWorldPosition(target);
      const targetHead = this.characterHeadWorldPositionAtPosition(targetPositionType, lookTargetName);
      if (!sourceHead || !targetHead) {
        this.cancelPendingLookWait(target);
        return;
      }
      const look = computeAdvLookTarget(sourceHead, targetHead);
      await this.setLook(target, look.x, look.y, duration, true);
      return;
    }
    if (!enabled) {
      await this.disableLookOverride(sourceCharacter, duration);
      return;
    }

    const targetHead = this.characterHeadWorldPositionAtPosition(targetPositionType, lookTargetName);
    if (!targetHead) return;

    // GetHeadPosition returns the anchor's current Transform.position. Flush
    // same-frame no-wait stage changes before reading the equivalent world
    // matrices, then preserve the complete parent transform chain.
    this.applyTransforms();
    const sourceHead = this.characterHeadWorldPosition(sourceCharacter);
    const look = computeAdvLookTarget(sourceHead, targetHead);
    this.enableLookOverride(sourceCharacter);
    await this.tweenLook(sourceCharacter, look.x, look.y, duration, false);
  }

  private enableLookOverride(item: StoryCharacter): void {
    if (item.lookOverride) return;
    const original = this.invokeCharacterModel(item, "sample look", { x: item.lookX, y: item.lookY }, (model) =>
      model.eyeBallPosition(),
    );
    item.lookOriginalX = original.x;
    item.lookOriginalY = original.y;
    item.lookX = original.x;
    item.lookY = original.y;
    item.lookOverride = true;
  }

  private async disableLookOverride(item: StoryCharacter, duration: number): Promise<void> {
    if (!item.lookOverride) {
      // OriginalLookX/Y are zero after SetLookEnabled(false). The controller
      // still tweens its private current fields on a repeated Stop, but because
      // Look remains disabled those values never overwrite the model.
      await this.tweenLook(item, 0, 0, duration, true);
      return;
    }
    await this.tweenLook(item, item.lookOriginalX, item.lookOriginalY, duration, true);
  }

  private async tweenLook(
    item: StoryCharacter,
    targetX: number,
    targetY: number,
    duration: number,
    disableAfter: boolean,
  ): Promise<void> {
    item.lookTweenController?.abort();
    const controller = new AbortController();
    item.lookTweenController = controller;
    const abort = (): void => controller.abort();
    const lifecycleSignal = this.lifecycleController.signal;
    if (lifecycleSignal.aborted) controller.abort();
    else lifecycleSignal.addEventListener("abort", abort, { once: true });
    const fromX = item.lookX;
    const fromY = item.lookY;
    const forceUpdateNow = Math.max(0, finite(duration)) <= 0;
    try {
      await this.runTween({
        duration,
        signal: controller.signal,
        update: (progress) => {
          item.lookX = lerp(fromX, targetX, progress);
          item.lookY = lerp(fromY, targetY, progress);
          // A positive-duration SmoothChangeToLook only advances controller
          // fields; OnLateUpdate applies them to character plugin (and Pause can skip
          // that application). Its <= 0 fast path uniquely calls
          // ForceUpdateNow, which #343 depends on for same-command visibility.
          if (forceUpdateNow) {
            this.invokeCharacterModel(item, "force look update", undefined, (model) =>
              model.forceEyeBallPosition(item.lookX, item.lookY),
            );
          }
        },
      });
      if (item.lookTweenController === controller && !controller.signal.aborted && disableAfter) {
        item.lookOverride = false;
        // Disabling provider-controlled look clears only the
        // captured originals. It deliberately retains the final LookX/Y.
        item.lookOriginalX = 0;
        item.lookOriginalY = 0;
      }
    } finally {
      lifecycleSignal.removeEventListener("abort", abort);
      if (item.lookTweenController === controller) item.lookTweenController = null;
    }
  }

  prepareCharacterAngle(target: string, angle: number, bodyAngle: number, duration = 0): (() => Promise<void>) | null {
    this.adoptCharacterPropertyChannels(target, ["headAngle", "bodyAngle"]);
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target);
      if (!logical) return null;
      logical.angleOverride = true;
      return async () => this.setCharacterAngle(target, angle, bodyAngle, duration);
    }
    const expectedItem = this.cachedCharacterController(target);
    const loadToken = expectedItem ? null : this.selectedPendingCharacterToken(target);
    if (!expectedItem && loadToken == null) return null;

    // SetOverrideAngleEnabled(true, true) is the synchronous preparation step
    // before DelaySeconds. A cancelled delay intentionally leaves it enabled.
    if (expectedItem) expectedItem.angleOverride = true;
    else if (loadToken != null) {
      this.pendingCharacterCommands.queueAngleOverridePreparation(target, loadToken);
    }
    return async () => {
      if (expectedItem) {
        await this.tweenCharacterAngle(expectedItem, finite(angle), finite(bodyAngle), Math.max(0, finite(duration)));
        return;
      }
      if (loadToken == null || this.characterLoadTokens.get(target) !== loadToken) return;
      await this.setCharacterAngle(target, angle, bodyAngle, duration);
    };
  }

  async setCharacterAngle(target: string, angle: number, bodyAngle: number, duration = 0): Promise<void> {
    this.adoptCharacterPropertyChannels(target, ["headAngle", "bodyAngle"]);
    // AdvAngleCommand refreshes a per-character cancellation token before
    // SmoothRotateToAngle. Keep that ownership while the Web-only lazy load is
    // pending as well, so an obsolete blocking command is released promptly.
    this.cancelPendingAngleWait(target);
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target);
      if (!logical) return;
      logical.angleOverride = true;
      logical.angle = finite(angle);
      logical.bodyAngle = finite(bodyAngle);
      return;
    }
    const item = this.cachedCharacterController(target);
    const resolvedDuration = Math.max(0, finite(duration));
    if (!item) {
      const token = this.selectedPendingCharacterToken(target);
      if (
        token != null &&
        this.pendingCharacterCommands.queueAngle(target, token, {
          angle: finite(angle),
          bodyAngle: finite(bodyAngle),
          durationSeconds: resolvedDuration,
          queuedAtSeconds: this.authoredSeconds(),
        })
      ) {
        const controller = new AbortController();
        this.pendingAngleWaitControllers.set(target, controller);
        try {
          await this.runTween({ duration: resolvedDuration, signal: controller.signal });
        } finally {
          if (this.pendingAngleWaitControllers.get(target) === controller) {
            this.pendingAngleWaitControllers.delete(target);
          }
        }
      }
      return;
    }
    await this.tweenCharacterAngle(item, finite(angle), finite(bodyAngle), resolvedDuration);
  }

  private async tweenCharacterAngle(
    item: StoryCharacter,
    targetAngle: number,
    targetBodyAngle: number,
    duration: number,
    resumed?: {
      readonly fromAngle: number;
      readonly fromBodyAngle: number;
      readonly startRaw: number;
    },
  ): Promise<void> {
    item.angleTweenController?.abort();
    const controller = new AbortController();
    item.angleTweenController = controller;
    const abort = (): void => controller.abort();
    const lifecycleSignal = this.lifecycleController.signal;
    if (lifecycleSignal.aborted) controller.abort();
    else lifecycleSignal.addEventListener("abort", abort, { once: true });

    item.angleOverride = true;
    const fromAngle = resumed?.fromAngle ?? item.angle;
    const fromBodyAngle = resumed?.fromBodyAngle ?? item.bodyAngle;
    const startRaw = clamp(resumed?.startRaw ?? 0);
    const ease = resolveEase(7, 7);
    try {
      await this.runTween({
        duration,
        signal: controller.signal,
        update: (_progress, raw) => {
          // When a pending browser load completes mid-tween, continue the
          // original InOutQuad curve instead of restarting easing from zero.
          const originalRaw = startRaw + (1 - startRaw) * raw;
          const progress = ease(originalRaw);
          item.angle = lerp(fromAngle, targetAngle, progress);
          item.bodyAngle = lerp(fromBodyAngle, targetBodyAngle, progress);
        },
      });
    } finally {
      lifecycleSignal.removeEventListener("abort", abort);
      if (item.angleTweenController === controller) item.angleTweenController = null;
    }
  }

  /**
   * Reconstruct Angle events issued after a no-wait In while the browser was
   * fetching character plugin assets. Native has a preloaded controller at that point,
   * so each event starts immediately and cancels the previous InOutQuad tween.
   */
  private restorePendingAngle(item: StoryCharacter, events: readonly PendingCharacterAngleEvent[]): void {
    const ease = resolveEase(7, 7);
    let currentAngle = 0;
    let currentBodyAngle = 0;
    let tweenState: {
      readonly startSeconds: number;
      readonly endSeconds: number;
      readonly fromAngle: number;
      readonly fromBodyAngle: number;
      readonly toAngle: number;
      readonly toBodyAngle: number;
    } | null = null;

    const advance = (seconds: number): number => {
      if (!tweenState) return 1;
      const duration = tweenState.endSeconds - tweenState.startSeconds;
      const raw = duration <= 0 ? 1 : clamp((seconds - tweenState.startSeconds) / duration);
      const progress = ease(raw);
      currentAngle = lerp(tweenState.fromAngle, tweenState.toAngle, progress);
      currentBodyAngle = lerp(tweenState.fromBodyAngle, tweenState.toBodyAngle, progress);
      if (raw >= 1) tweenState = null;
      return raw;
    };

    for (const event of events) {
      advance(event.queuedAtSeconds);
      tweenState = {
        startSeconds: event.queuedAtSeconds,
        endSeconds: event.queuedAtSeconds + Math.max(0, event.durationSeconds),
        fromAngle: currentAngle,
        fromBodyAngle: currentBodyAngle,
        toAngle: finite(event.angle),
        toBodyAngle: finite(event.bodyAngle),
      };
    }

    const now = this.authoredSeconds();
    const startRaw = advance(now);
    item.angleOverride = events.length > 0;
    item.angle = currentAngle;
    item.bodyAngle = currentBodyAngle;
    if (tweenState) {
      const remaining = Math.max(0, tweenState.endSeconds - now);
      void this.tweenCharacterAngle(item, tweenState.toAngle, tweenState.toBodyAngle, remaining, {
        fromAngle: tweenState.fromAngle,
        fromBodyAngle: tweenState.fromBodyAngle,
        startRaw,
      });
    }
  }

  moveCharacter(
    positionType: number,
    delta: { x?: number; y?: number; z?: number },
    duration = 0,
    easeValue: unknown = "OutQuad",
  ): Promise<void> {
    const offset = this.stageOffsetInternal(positionType);
    const start = { ...offset };
    const end = {
      x: start.x + finite(delta.x),
      y: start.y + finite(delta.y),
      z: start.z + finite(delta.z),
    };
    return this.runTween({
      duration,
      ease: resolveEase(easeValue, this.runtime.focusEase),
      update: (progress) => {
        offset.x = lerp(start.x, end.x, progress);
        offset.y = lerp(start.y, end.y, progress);
        offset.z = lerp(start.z, end.z, progress);
        this.refreshStageNodes();
      },
    });
  }

  /** Move one controller through authored 3D world space without affecting its slot peers. */
  moveCharacterToWorld(
    target: string,
    position: { x: number; y: number; z: number },
    positionType: number,
    duration = 0,
    easeValue: unknown = "OutQuad",
  ): Promise<void> {
    const destination = worldPosition(position);
    if (!destination) return Promise.resolve();
    this.releasePropertyChannels(target, ["worldX", "worldY", "worldZ"]);
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(target);
      if (!logical) return Promise.resolve();
      logical.worldPosition = { ...destination };
      logical.positionType = Number(positionType) || logical.positionType || 5;
      return Promise.resolve();
    }
    const item = this.characterItems.get(target) || this.cachedCharacterController(target);
    if (!item) {
      const pending = this.pendingCharacterPlacements.get(target);
      if (pending && pending.token === this.characterLoadTokens.get(target)) {
        this.pendingCharacterWorldPositions.set(target, {
          token: pending.token,
          positionType: Number(positionType) || pending.positionType || 5,
          position: destination,
        });
      }
      return Promise.resolve();
    }
    const destinationPosition = Number(positionType) || item.positionType || 5;
    let start = this.characterAuthoredWorldPosition(item);
    if (destinationPosition !== item.positionType) {
      const destinationParent = this.stageNode(destinationPosition);
      this.applyTransforms();
      this.scene.updateMatrixWorld(true);
      destinationParent.attach(item.node);
      const local = threeVector3ToUnity(item.node.position, this.placementUnityPosition);
      const field = this.fieldPosition("character", { x: 0, y: 0, z: 0 });
      const stage = this.stagePoint(destinationPosition);
      const fieldScale = this.fieldScale("character");
      start = {
        x: field.x + stage.x + local.x * fieldScale - item.offset.x,
        y: field.y + stage.y + local.y * fieldScale - item.offset.y,
        z: field.z + stage.z + local.z * fieldScale - item.offset.z,
      };
    }
    item.worldPosition = { ...start };
    item.positionType = destinationPosition;
    this.layoutCharacter(item);
    const update = (progress: number): void => {
      if (!item.worldPosition) item.worldPosition = { ...start };
      item.worldPosition.x = lerp(start.x, destination.x, progress);
      item.worldPosition.y = lerp(start.y, destination.y, progress);
      item.worldPosition.z = lerp(start.z, destination.z, progress);
      this.layoutCharacter(item);
    };
    if (duration <= 0) {
      update(1);
      return Promise.resolve();
    }
    return this.runTween({
      duration,
      ease: resolveEase(easeValue, this.runtime.focusEase),
      update,
    });
  }

  async setRendererCharacterBrightness(
    targetName: string,
    value: number,
    duration = 0,
    positionType = 0,
  ): Promise<void> {
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(targetName);
      if (logical) logical.brightness = clamp(value);
      return;
    }
    const entryPosition = Number(positionType) || this.characterItems.get(targetName)?.positionType || 0;
    const ownershipKey = `entry:${entryPosition}`;
    const item = this.characterItems.get(targetName);
    if (!item) {
      const token = this.characterLoadTokens.get(targetName);
      const seconds = Math.max(0, finite(duration));
      if (
        token != null &&
        this.pendingCharacterCommands.queueBrightness(targetName, token, {
          route: "renderer",
          positionType: entryPosition,
          value: clamp(value),
          durationSeconds: seconds,
          queuedAtSeconds: this.authoredSeconds(),
        })
      ) {
        const controller = this.replaceCharacterTweenController(this.characterBrightnessTweenControllers, ownershipKey);
        try {
          await this.runTween({ duration: seconds, signal: controller.signal });
        } finally {
          this.releaseCharacterTweenController(this.characterBrightnessTweenControllers, ownershipKey, controller);
        }
      }
      return;
    }
    await this.tweenRendererCharacterBrightness(item, value, duration, undefined, undefined, ownershipKey);
  }

  private async tweenRendererCharacterBrightness(
    item: StoryCharacter,
    value: number,
    duration = 0,
    resumed?: { readonly from: number; readonly startRaw: number },
    existingController?: AbortController,
    ownershipKey = `entry:${item.positionType}`,
  ): Promise<void> {
    const controller =
      existingController ||
      this.replaceCharacterTweenController(this.characterBrightnessTweenControllers, ownershipKey);
    const ownsController = !existingController;
    const from = resumed?.from ?? item.brightness;
    const startRaw = clamp(resumed?.startRaw ?? 0);
    const ease = resolveEase(6);
    try {
      await this.runTween({
        duration,
        signal: controller.signal,
        update: (_progress, rawProgress) => {
          const originalRaw = lerp(startRaw, 1, rawProgress);
          item.brightness = lerp(from, clamp(value), ease(originalRaw));
        },
      });
    } finally {
      if (ownsController) {
        this.releaseCharacterTweenController(this.characterBrightnessTweenControllers, ownershipKey, controller);
      }
    }
  }

  /** Provider brightness: current-value lerp, no per-property cancellation. */
  async setBrightness(targetName: string, value: number, duration = 0): Promise<void> {
    const target = clamp(value);
    const seconds = Math.max(0, finite(duration));
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(targetName);
      if (logical) logical.brightness = target;
      return;
    }
    const item = this.cachedCharacterController(targetName);
    if (!item) {
      const token = this.selectedPendingCharacterToken(targetName);
      if (
        token != null &&
        this.pendingCharacterCommands.queueBrightness(targetName, token, {
          route: "direct",
          value: target,
          durationSeconds: seconds,
          queuedAtSeconds: this.authoredSeconds(),
        })
      ) {
        await this.runTween({ duration: seconds });
      }
      return;
    }
    await this.tweenDirectCharacterBrightness(item, target, seconds);
  }

  private tweenDirectCharacterBrightness(
    item: StoryCharacter,
    value: number,
    duration: number,
    startRaw = 0,
  ): Promise<void> {
    const initialRaw = clamp(startRaw);
    return this.runTween({
      duration,
      update: (_progress, raw) => {
        const originalRaw = lerp(initialRaw, 1, raw);
        item.brightness = lerp(item.brightness, clamp(value), originalRaw);
      },
    });
  }

  private restorePendingBrightness(item: StoryCharacter, events: readonly PendingCharacterBrightness[]): void {
    const targetFrameRate = Math.max(1, finite(this.runtime.targetFrameRate, 45));
    const frameSeconds = 1 / targetFrameRate;
    let current = 1;
    let renderer: {
      readonly event: PendingCharacterBrightness;
      readonly from: number;
      nextFrameSeconds: number;
    } | null = null;
    const direct: Array<{ readonly event: PendingCharacterBrightness; nextFrameSeconds: number }> = [];
    const advance = (untilSeconds: number): void => {
      while (true) {
        const nextSeconds = Math.min(
          renderer?.nextFrameSeconds ?? Number.POSITIVE_INFINITY,
          ...direct.map((entry) => entry.nextFrameSeconds),
        );
        if (!Number.isFinite(nextSeconds) || nextSeconds > untilSeconds) break;
        if (renderer && renderer.nextFrameSeconds <= nextSeconds) {
          const duration = Math.max(0, renderer.event.durationSeconds);
          const raw = duration <= 0 ? 1 : clamp((nextSeconds - renderer.event.queuedAtSeconds) / duration);
          current = lerp(renderer.from, clamp(renderer.event.value), resolveEase(6)(raw));
          if (raw >= 1) renderer = null;
          else renderer.nextFrameSeconds += frameSeconds;
        }
        for (let index = 0; index < direct.length;) {
          const entry = direct[index];
          if (entry.nextFrameSeconds > nextSeconds) {
            index += 1;
            continue;
          }
          const duration = Math.max(0, entry.event.durationSeconds);
          const raw = duration <= 0 ? 1 : clamp((nextSeconds - entry.event.queuedAtSeconds) / duration);
          current = lerp(current, clamp(entry.event.value), raw);
          if (raw >= 1) direct.splice(index, 1);
          else {
            entry.nextFrameSeconds += frameSeconds;
            index += 1;
          }
        }
      }
    };

    for (const event of events) {
      advance(event.queuedAtSeconds);
      const duration = Math.max(0, event.durationSeconds);
      if (duration <= 0) {
        current = clamp(event.value);
        if (event.route === "renderer") renderer = null;
      } else if (event.route === "renderer") {
        renderer = { event, from: current, nextFrameSeconds: event.queuedAtSeconds + frameSeconds };
      } else {
        direct.push({ event, nextFrameSeconds: event.queuedAtSeconds + frameSeconds });
      }
    }

    const now = this.authoredSeconds();
    advance(now);
    item.brightness = current;
    if (renderer) {
      const duration = Math.max(0, renderer.event.durationSeconds);
      const elapsed = Math.max(0, now - renderer.event.queuedAtSeconds);
      const ownershipKey = `entry:${Number(renderer.event.positionType) || item.positionType}`;
      const controller = this.characterBrightnessTweenControllers.get(ownershipKey);
      void this.tweenRendererCharacterBrightness(
        item,
        clamp(renderer.event.value),
        Math.max(0, duration - elapsed),
        { from: renderer.from, startRaw: clamp(elapsed / duration) },
        controller,
        ownershipKey,
      );
    }
    for (const entry of direct) {
      const duration = Math.max(0, entry.event.durationSeconds);
      const elapsed = Math.max(0, now - entry.event.queuedAtSeconds);
      void this.tweenDirectCharacterBrightness(
        item,
        clamp(entry.event.value),
        Math.max(0, duration - elapsed),
        clamp(elapsed / duration),
      );
    }
  }

  async setPositionBrightness(positionType: number, value: number, duration = 0): Promise<void> {
    const item = this.characterAtPosition(positionType);
    if (item) await this.setRendererCharacterBrightness(item.target, value, duration, Number(positionType) || 0);
  }

  setBackgroundBrightness(value: number, duration = 0): Promise<void> {
    return this.tweenBackgroundBrightness(value, duration);
  }

  private async tweenBackgroundBrightness(value: number, duration = 0): Promise<void> {
    const from = this.fieldRendererState.brightness;
    const target = clamp(value, 0, 1);
    await this.runTween({
      duration,
      // DOTweenModuleSprite.DOColor uses DOTween's default OutQuad ease.
      ease: resolveEase(6),
      update: (progress) => {
        this.fieldRendererState.brightness = lerp(from, target, progress);
        this.applyTransforms();
      },
    });
  }

  private applyDoFBlurRadius(cameraDistance: number): void {
    this.fieldRendererState.blurRadiusMax = clamp(
      this.runtime.fieldRenderer.blurRadiusMaxByCameraDistance[cameraDistance] ?? 0.75,
      0,
      12,
    );
    this.syncFieldPostEffects();
  }

  async setBackgroundDoF(
    intensity: number,
    duration = 0,
    easeValue: unknown = "OutQuad",
    signal?: AbortSignal,
    cameraDistance?: number,
  ): Promise<void> {
    if (!this.qualityConfig.isBackgroundBlurEnabled()) return;
    if (cameraDistance !== undefined) this.applyDoFBlurRadius(cameraDistance);
    const controller = this.replaceBackgroundBlurTweenController();
    const unbind = this.bindControllerToSignal(controller, signal);
    const version = ++this.backgroundBlurTweenVersion;
    const from = this.fieldRendererState.backgroundBlur;
    try {
      await this.runTween({
        duration,
        signal: controller.signal,
        ease: resolveEase(easeValue, this.runtime.focusEase),
        update: (progress) => {
          if (version !== this.backgroundBlurTweenVersion) return;
          // SetBackgroundBlurAsync clamps the requested intensity to [0,1]
          // before applying the quality gate.
          this.fieldRendererState.backgroundBlur = lerp(from, clamp(intensity), progress);
          this.syncFieldPostEffects();
        },
      });
    } finally {
      unbind();
      if (this.backgroundBlurTweenController === controller) this.backgroundBlurTweenController = null;
    }
  }

  async setCharacterDoF(
    targetName: string,
    intensity: number,
    duration = 0,
    easeValue: unknown = "OutQuad",
    signal?: AbortSignal,
    cameraDistance?: number,
    positionType?: number,
  ): Promise<void> {
    if (!this.qualityConfig.isCharacterBlurEnabled()) return;
    if (cameraDistance !== undefined) this.applyDoFBlurRadius(cameraDistance);
    const position =
      positionType ??
      this.characterItems.get(targetName)?.positionType ??
      this.logicalCharacterByTarget(targetName)?.positionType ??
      this.pendingCharacterPlacements.get(targetName)?.positionType;
    if (position === undefined || !this.characterBlurIntensities.has(position)) return;
    if (this.seekIndexCompilationActive) {
      this.characterBlurIntensities.set(position, clamp(intensity));
      return;
    }
    await this.tweenCharacterDoF(position, intensity, duration, easeValue, undefined, undefined, signal);
  }

  cancelPendingCharacterDoF(targetName: string): void {
    if (this.seekIndexCompilationActive) return;
    const token = this.characterLoadTokens.get(targetName);
    if (token != null) {
      this.pendingCharacterCommands.queueDoFCancel(targetName, token, this.authoredSeconds());
    }
  }

  private async tweenCharacterDoF(
    positionType: number,
    intensity: number,
    duration: number,
    easeValue: unknown,
    resumed?: { readonly from: number; readonly startRaw: number },
    existingController?: AbortController,
    signal?: AbortSignal,
  ): Promise<void> {
    const controller =
      existingController || this.replaceCharacterTweenController(this.characterBlurTweenControllers, positionType);
    const ownsController = !existingController;
    const unbind = ownsController ? this.bindControllerToSignal(controller, signal) : () => {};
    const version = (this.characterBlurTweenVersions.get(positionType) || 0) + 1;
    this.characterBlurTweenVersions.set(positionType, version);
    const from = resumed?.from ?? this.characterBlurIntensities.get(positionType) ?? 0;
    const startRaw = clamp(resumed?.startRaw ?? 0);
    const ease = resolveEase(easeValue, this.runtime.focusEase);
    try {
      await this.runTween({
        duration,
        signal: controller.signal,
        update: (_progress, raw) => {
          if (version !== this.characterBlurTweenVersions.get(positionType)) return;
          // SetCharacterBlurAsync applies the same [0,1] clamp.
          const originalRaw = startRaw + (1 - startRaw) * raw;
          this.characterBlurIntensities.set(positionType, lerp(from, clamp(intensity), ease(originalRaw)));
        },
      });
    } finally {
      unbind();
      if (ownsController) {
        this.releaseCharacterTweenController(this.characterBlurTweenControllers, positionType, controller);
      }
    }
  }

  private restorePendingDoF(item: StoryCharacter, events: readonly PendingCharacterDoF[]): void {
    if (!this.qualityConfig.isCharacterBlurEnabled()) return;
    let current = item.blurIntensity;
    let active: { readonly event: PendingCharacterDoFSet; readonly from: number } | null = null;
    const advance = (untilSeconds: number): void => {
      if (!active) return;
      const duration = Math.max(0, active.event.durationSeconds);
      const elapsed = Math.max(0, untilSeconds - active.event.queuedAtSeconds);
      const progress = duration <= 0 ? 1 : clamp(elapsed / duration);
      const ease = resolveEase(active.event.ease, this.runtime.focusEase);
      current = lerp(active.from, clamp(active.event.intensity), ease(progress));
      if (progress >= 1) active = null;
    };

    for (const event of events) {
      advance(event.queuedAtSeconds);
      if (event.kind === "cancel") {
        active = null;
        continue;
      }
      const duration = Math.max(0, event.durationSeconds);
      if (duration <= 0) {
        current = clamp(event.intensity);
        active = null;
      } else {
        active = { event, from: current };
      }
    }

    const now = this.authoredSeconds();
    advance(now);
    item.blurIntensity = current;
    if (!active) return;
    const duration = Math.max(0, active.event.durationSeconds);
    const elapsed = Math.max(0, now - active.event.queuedAtSeconds);
    const startRaw = clamp(elapsed / duration);
    const controller = this.characterBlurTweenControllers.get(item.positionType);
    void this.tweenCharacterDoF(
      item.positionType,
      clamp(active.event.intensity),
      Math.max(0, duration - elapsed),
      active.event.ease,
      { from: active.from, startRaw },
      controller,
    );
  }

  private restorePendingAlpha(item: StoryCharacter, events: readonly PendingCharacterAlphaEvent[]): void {
    const latest = events.at(-1);
    if (!latest) return;
    this.characterAlphaOperations.set(item.target, latest.operationId);
    const now = this.authoredSeconds();
    const duration = Math.max(0, latest.durationSeconds);
    const elapsed = latest.startedAtSeconds == null ? 0 : Math.max(0, now - latest.startedAtSeconds);
    const startRaw = latest.startedAtSeconds == null ? 0 : duration <= 0 ? 1 : clamp(elapsed / duration);
    item.alpha = lerp(latest.from, clamp(latest.value), startRaw);
    if (latest.startedAtSeconds == null || startRaw >= 1) return;
    void this.fadeCharacterLifecycle(item, latest.from, clamp(latest.value), Math.max(0, duration - elapsed), {
      delayFrames: 0,
      startRaw,
    });
  }

  private restorePendingRimLight(item: StoryCharacter, events: readonly PendingCharacterRimLightEvent[]): void {
    for (const event of events) {
      item.rimLight = {
        enabled: !item.rimLight.enabled,
        color: { ...event.color },
        shadowIntensity: event.shadowIntensity,
      };
    }
  }

  setRimLight(targetName: string, colorValue: unknown, shadowIntensity: number): Promise<void> {
    const event: PendingCharacterRimLightEvent = {
      color: unityHtmlColor(colorValue),
      shadowIntensity: finite(shadowIntensity),
    };
    if (this.seekIndexCompilationActive) {
      const logical = this.logicalCharacterByTarget(targetName);
      if (logical) {
        logical.rimLight = {
          enabled: !logical.rimLight.enabled,
          color: { ...event.color },
          shadowIntensity: event.shadowIntensity,
        };
      }
      return Promise.resolve();
    }
    const item = this.cachedCharacterController(targetName);
    if (!item) {
      const token = this.selectedPendingCharacterToken(targetName);
      if (token != null) this.pendingCharacterCommands.queueRimLight(targetName, token, event);
      return Promise.resolve();
    }
    item.rimLight = {
      enabled: !item.rimLight.enabled,
      color: { ...event.color },
      shadowIntensity: event.shadowIntensity,
    };
    return Promise.resolve();
  }

  private applyLogicalTimedLipSync(
    state: LogicalCharacterState,
    seconds: number,
    speed: number,
    multiplier: number,
    timedMode: "oscillating" | "hold-open" = "oscillating",
    holdOpenLevel = 0,
  ): void {
    state.lipSync = {
      ...state.lipSync,
      enabled: true,
      source: "timed",
      timedMode,
      holdOpenLevel,
      timedRemaining: Math.max(0, finite(seconds)),
      stopRemaining: 0,
      speed: Math.max(0.001, finite(speed, 1)),
      multiplier: Math.max(0, finite(multiplier, 1)),
      mouthForm: 0,
      motionSyncPcm: null,
      sources: [],
    };
  }

  private resetLogicalLipSync(state: LogicalCharacterState): void {
    state.lipSync = {
      ...state.lipSync,
      enabled: false,
      source: "none",
      timedRemaining: 0,
      voiceRemaining: 0,
      stopRemaining: 0,
      motionSyncPcm: null,
      sources: [],
    };
  }

  startTimedPseudoLipSync(targets: string[] | string, talkLength: number, speed = 1, multiplier = 1): void {
    this.startTimedPseudoLipSyncSeconds(
      targets,
      Math.max(0, Math.trunc(finite(talkLength))) * PSEUDO_LIP_UNIT_TIME,
      speed,
      multiplier,
    );
  }

  startTimedHoldOpenPseudoLipSync(
    targets: string[] | string,
    mouthOpening: number,
    talkLength: number,
    speed = 1,
  ): void {
    const durationSeconds = Math.max(0, Math.trunc(finite(talkLength))) * PSEUDO_LIP_UNIT_TIME;
    const resolvedSpeed = Math.max(0.001, finite(speed, 1));
    const resolvedMouthOpening = finite(mouthOpening, 1) || 1;
    const queuedAtSeconds = this.authoredSeconds();
    for (const target of Array.isArray(targets) ? targets : [targets]) {
      if (this.seekIndexCompilationActive) {
        const logical = this.logicalCharacterByTarget(target);
        if (logical)
          this.applyLogicalTimedLipSync(logical, durationSeconds, resolvedSpeed, 1, "hold-open", resolvedMouthOpening);
        continue;
      }
      const item = this.cachedCharacterController(target);
      if (item) {
        this.applyTimedLipSync(item, durationSeconds, resolvedSpeed, 1, "hold-open", resolvedMouthOpening);
        continue;
      }
      const token = this.selectedPendingCharacterToken(target);
      if (token != null) {
        this.pendingCharacterCommands.queueLipSync(target, token, {
          source: "timed",
          timedMode: "hold-open",
          holdOpenLevel: resolvedMouthOpening,
          durationSeconds,
          speed: resolvedSpeed,
          multiplier: 1,
          queuedAtSeconds,
        });
      }
    }
  }

  startTimedPseudoLipSyncSeconds(targets: string[] | string, seconds: number, speed = 1, multiplier = 1): void {
    const durationSeconds = Math.max(0, finite(seconds));
    const resolvedSpeed = Math.max(0.001, finite(speed, 1));
    const resolvedMultiplier = Math.max(0, finite(multiplier, 1));
    const queuedAtSeconds = this.authoredSeconds();
    for (const target of Array.isArray(targets) ? targets : [targets]) {
      if (this.seekIndexCompilationActive) {
        const logical = this.logicalCharacterByTarget(target);
        if (logical) this.applyLogicalTimedLipSync(logical, durationSeconds, resolvedSpeed, resolvedMultiplier);
        continue;
      }
      const item = this.cachedCharacterController(target);
      if (item) {
        this.applyTimedLipSync(item, durationSeconds, resolvedSpeed, resolvedMultiplier);
        continue;
      }
      const token = this.selectedPendingCharacterToken(target);
      if (token != null) {
        this.pendingCharacterCommands.queueLipSync(target, token, {
          source: "timed",
          timedMode: "oscillating",
          durationSeconds,
          speed: resolvedSpeed,
          multiplier: resolvedMultiplier,
          queuedAtSeconds,
        });
      }
    }
  }

  startVoiceLipSync(
    targets: string[] | string,
    voiceEntries: readonly VegaVoiceAnalysisSource[],
    duration: number,
    speed = 1,
    multiplier = 1,
  ): boolean {
    const sources = voiceEntries.filter(Boolean) as VoiceAnalysisSource[];
    if (!sources.length) return false;
    const durationSeconds = Math.max(0, finite(duration));
    const resolvedSpeed = Math.max(0.001, finite(speed, 1));
    const resolvedMultiplier = Math.max(0, finite(multiplier, 1));
    const queuedAtSeconds = this.monotonicSeconds();
    let started = false;
    for (const target of Array.isArray(targets) ? targets : [targets]) {
      if (this.seekIndexCompilationActive) {
        const logical = this.logicalCharacterByTarget(target);
        if (logical) {
          logical.lipSync = {
            ...logical.lipSync,
            enabled: true,
            source: "voice",
            voiceRemaining: durationSeconds,
            voiceSpeed: resolvedSpeed,
            voiceMultiplier: resolvedMultiplier,
            voiceExpiresAtSeconds: queuedAtSeconds + durationSeconds / resolvedSpeed,
            speed: resolvedSpeed,
            multiplier: resolvedMultiplier,
            sources,
            motionSyncPcm: null,
          };
          started = true;
        }
        continue;
      }
      const item = this.cachedCharacterController(target);
      if (item) {
        this.applyVoiceLipSync(item, sources, durationSeconds, resolvedSpeed, resolvedMultiplier);
        started = true;
        continue;
      }
      const token = this.selectedPendingCharacterToken(target);
      if (
        token != null &&
        this.pendingCharacterCommands.queueLipSync(target, token, {
          source: "voice",
          sources,
          voiceSpeed: resolvedSpeed,
          voiceMultiplier: resolvedMultiplier,
          voiceExpiresAtSeconds: queuedAtSeconds + durationSeconds / resolvedSpeed,
          durationSeconds,
          speed: resolvedSpeed,
          multiplier: resolvedMultiplier,
          queuedAtSeconds,
        })
      ) {
        started = true;
      }
    }
    return started;
  }

  private monotonicSeconds(): number {
    return (globalThis.performance?.now?.() ?? Date.now()) / 1000;
  }

  private authoredSeconds(): number {
    return this.clockMode === "owned" ? this.animationClock.nowSeconds() : this.monotonicSeconds();
  }

  private replayCommandDuration(seconds: number): number {
    return this.deterministicReplayActive || this.seekIndexCompilationActive ? 0 : seconds;
  }

  private authoredClockHeld(): boolean {
    return (
      this.deterministicReplayActive ||
      Boolean(this.snapshotRestoreOwner) ||
      (this.clockMode === "owned" && (this.state.paused || !this.sceneClockStarted))
    );
  }

  private syncProviderClockOwnership(): void {
    const controllers = new Set<StoryCharacter>(this.cachedCharacterControllers.values());
    for (const { item } of this.stagedCharacterItems.values()) controllers.add(item);
    for (const item of this.characterItems.values()) controllers.add(item);
    for (const item of controllers)
      item.model.setClockSuspended?.(this.authoredClockHeld() || this.characterItems.get(item.target) !== item);
  }

  private readonly resourcePollItems = new Set<StoryCharacter>();

  private pollSceneResources(wallSeconds: number): void {
    this.pumpCharacterModelRecoveries(wallSeconds);
    if (this.contextLost || this.contextRestoreController) return;
    const controllers = this.resourcePollItems;
    controllers.clear();
    for (const item of this.cachedCharacterControllers.values()) controllers.add(item);
    for (const { item } of this.stagedCharacterItems.values()) controllers.add(item);
    for (const item of this.characterItems.values()) controllers.add(item);
    for (const item of controllers)
      if (item.model.pollResourceReadiness)
        this.invokeCharacterModel(item, "poll resource readiness", undefined, (model) =>
          model.pollResourceReadiness?.(),
        );
    controllers.clear();
  }

  private ownsCharacterTransition(signal: AbortSignal): boolean {
    return (
      !this.destroyed &&
      !this.lifecycleController.signal.aborted &&
      !signal.aborted &&
      this.transitionController.signal === signal
    );
  }

  private async waitAuthoredFrame(transitionSignal: AbortSignal): Promise<boolean> {
    if (!this.ownsCharacterTransition(transitionSignal)) return false;
    const readiness =
      this.clockMode === "legacy-wall" ||
      this.deterministicReplayActive ||
      this.seekIndexCompilationActive ||
      Boolean(this.contextRestoreController) ||
      Boolean(this.snapshotRestoreOwner);
    const parents = [this.lifecycleController.signal, transitionSignal];
    return new Promise<boolean>((resolve) => {
      let unsubscribe: (() => void) | undefined;
      let settled = false;
      const finish = (ticked: boolean): void => {
        if (settled) return;
        settled = true;
        unsubscribe?.();
        for (const parent of parents) parent.removeEventListener("abort", cancelled);
        resolve(ticked && this.ownsCharacterTransition(transitionSignal));
      };
      const cancelled = (): void => finish(false);
      if (parents.some((parent) => parent.aborted)) {
        cancelled();
        return;
      }
      for (const parent of parents) parent.addEventListener("abort", cancelled, { once: true });
      if (readiness) {
        void nextFrame().then(() => finish(true));
        return;
      }
      const remove = this.animationClock.subscribe(() => finish(true), cancelled);
      if (settled) remove();
      else unsubscribe = remove;
    });
  }

  private applyTimedLipSync(
    item: StoryCharacter,
    seconds: number,
    speed: number,
    multiplier: number,
    timedMode: "oscillating" | "hold-open" = "oscillating",
    holdOpenLevel = 0,
  ): void {
    Object.assign(item.lipSync, {
      enabled: true,
      source: "timed",
      timedMode,
      holdOpenLevel,
      timedRemaining: Math.max(0, finite(seconds)),
      stopRemaining: 0,
      speed: Math.max(0.001, finite(speed, 1)),
      multiplier: Math.max(0, finite(multiplier, 1)),
      mouthForm: 0,
      motionSyncPcm: null,
    });
  }

  private restoreTimedLipSyncAtTime(
    item: StoryCharacter,
    pending: PendingCharacterLipSync,
    pauseEvents: readonly PendingCharacterPauseEvent[],
    now: number,
  ): void {
    if (pending.sources?.length) item.lipSync.sources = [...pending.sources] as VoiceAnalysisSource[];
    item.lipSync.voiceSpeed = Math.max(0.001, finite(pending.voiceSpeed, 1));
    item.lipSync.voiceMultiplier = Math.max(0, finite(pending.voiceMultiplier, 1));
    item.lipSync.voiceExpiresAtSeconds = Math.max(0, finite(pending.voiceExpiresAtSeconds));
    const duration = Math.max(0, pending.durationSeconds);
    this.applyTimedLipSync(
      item,
      duration,
      pending.speed,
      pending.multiplier,
      pending.timedMode ?? "oscillating",
      finite(pending.holdOpenLevel),
    );
    const frameSeconds = 1 / Math.max(1, finite(this.runtime.targetFrameRate, 45));
    const start = pending.queuedAtSeconds;
    let paused = false;
    let playbackRate = 1;
    for (const event of pauseEvents) {
      if (event.queuedAtSeconds <= start) paused = event.paused;
    }
    for (const event of this.playbackSpeedEvents) {
      if (event.queuedAtSeconds <= start) playbackRate = event.rate;
    }
    const events = [
      ...pauseEvents
        .filter((event) => event.queuedAtSeconds > start && event.queuedAtSeconds <= now)
        .map((event) => ({ ...event, kind: "pause" as const })),
      ...this.playbackSpeedEvents
        .filter((event) => event.queuedAtSeconds > start && event.queuedAtSeconds <= now)
        .map((event) => ({ ...event, kind: "speed" as const })),
    ].sort((left, right) => left.queuedAtSeconds - right.queuedAtSeconds);
    let eventIndex = 0;
    // Replay complete native update frames only. In particular, do not use a
    // duration+tail continuous threshold: the crossing frame arms the close
    // tail without consuming it, which is observably one-frame later.
    for (let frameTime = start + frameSeconds; frameTime <= now + 1e-9; frameTime += frameSeconds) {
      while (eventIndex < events.length && events[eventIndex].queuedAtSeconds <= frameTime) {
        const event = events[eventIndex++];
        if (event.kind === "pause") paused = event.paused;
        else playbackRate = event.rate;
      }
      if (!paused) this.advanceTimedLipSyncFrame(item, frameSeconds, playbackRate);
      if (item.lipSync.source !== "timed") break;
    }
  }

  private applyVoiceLipSync(
    item: StoryCharacter,
    sources: VoiceAnalysisSource[],
    durationSeconds: number,
    speed: number,
    multiplier: number,
  ): void {
    const resolvedSpeed = Math.max(0.001, finite(speed, 1));
    const resolvedMultiplier = Math.max(0, finite(multiplier, 1));
    Object.assign(item.lipSync, {
      enabled: true,
      source: "voice",
      timedMode: "oscillating",
      holdOpenLevel: 0,
      timedRemaining: 0,
      voiceRemaining: Math.max(0, finite(durationSeconds)),
      voiceSpeed: resolvedSpeed,
      voiceMultiplier: resolvedMultiplier,
      voiceExpiresAtSeconds: this.monotonicSeconds() + Math.max(0, finite(durationSeconds)) / resolvedSpeed,
      stopRemaining: 0,
      speed: resolvedSpeed,
      multiplier: resolvedMultiplier,
      timer: 0,
      isOpen: false,
      mouthOpenY: 0,
      mouthForm: 0,
      motionSyncPcm: null,
      dampVelocity: { value: 0 },
      sources,
    });
    this.invokeCharacterModel(item, "start voice motion sync", undefined, (model) => model.resetMotionSync());
  }

  private restorePendingLipSync(
    item: StoryCharacter,
    pending: PendingCharacterLipSync,
    pauseEvents: readonly PendingCharacterPauseEvent[],
  ): void {
    const now = pending.source === "timed" ? this.authoredSeconds() : this.monotonicSeconds();
    if (pending.source === "timed") {
      this.restoreTimedLipSyncAtTime(item, pending, pauseEvents, now);
      return;
    }

    // The CRI/Howl voice player keeps advancing while the character animation
    // is paused or covered by timed pseudo lip-sync. Use its wall-clock
    // deadline rather than freezing an artificial controller countdown.
    const voiceSpeed = Math.max(0.001, finite(pending.voiceSpeed, pending.speed));
    const voiceMultiplier = Math.max(0, finite(pending.voiceMultiplier, pending.multiplier));
    const expiresAt = finite(
      pending.voiceExpiresAtSeconds,
      pending.queuedAtSeconds + Math.max(0, pending.durationSeconds) / voiceSpeed,
    );
    const remaining = Math.max(0, (expiresAt - now) * voiceSpeed);
    const sources = (pending.sources || []).filter(Boolean) as VoiceAnalysisSource[];
    if (sources.length) {
      this.applyVoiceLipSync(item, sources, remaining, voiceSpeed, voiceMultiplier);
    }
  }

  stopTimedPseudoLipSync(targets: string[] | string): void {
    for (const target of Array.isArray(targets) ? targets : [targets]) {
      if (this.seekIndexCompilationActive) {
        const logical = this.logicalCharacterByTarget(target);
        if (logical && logical.lipSync.source === "timed") this.resetLogicalLipSync(logical);
        continue;
      }
      const token = this.selectedPendingCharacterToken(target);
      if (token != null) this.pendingCharacterCommands.clearTimedLipSync(target, token);
      const item = this.cachedCharacterController(target);
      if (!item || item.lipSync.source !== "timed") continue;
      // Stopping timed pseudo lip sync does not run the
      // natural 0.3 s timeout release. For TimedPseudo/HoldOpen it clears the
      // timer, immediately returns to the available voice mode and refreshes
      // the mouth controller. The 0.3 s close is exclusive to a timer that
      // expires naturally in OnLateUpdate.
      this.stopTimedLipSyncNow(item);
    }
  }

  stopAllTimedPseudoLipSync(): void {
    if (this.seekIndexCompilationActive) {
      for (const logical of this.logicalCharacterStates.values()) {
        if (logical.lipSync.source === "timed") this.resetLogicalLipSync(logical);
      }
      return;
    }
    this.pendingCharacterCommands.clearAllTimedLipSync();
    for (const item of new Set(this.cachedCharacterControllers.values())) {
      if (item.lipSync.source === "timed") this.stopTimedLipSyncNow(item);
    }
  }

  /** StopTimedPseudoLipSync switches mode without calling ResetLip. */
  private stopTimedLipSyncNow(item: StoryCharacter): void {
    this.leaveTimedLipSync(item);
  }

  private leaveTimedLipSync(item: StoryCharacter): void {
    const voiceSpeed = Math.max(0.001, item.lipSync.voiceSpeed);
    Object.assign(item.lipSync, {
      // Native chooses LipMode 1/2 from controller configuration here; it
      // never disables merely because no browser voice source is bound.
      enabled: true,
      source: "voice",
      timedRemaining: 0,
      voiceRemaining: Math.max(0, (item.lipSync.voiceExpiresAtSeconds - this.monotonicSeconds()) * voiceSpeed),
      stopRemaining: 0,
      speed: voiceSpeed,
      multiplier: item.lipSync.voiceMultiplier,
      motionSyncPcm: null,
    });
  }

  stopSpeaking(targets: string[] | string): void {
    for (const target of Array.isArray(targets) ? targets : [targets]) {
      if (this.seekIndexCompilationActive) {
        const logical = this.logicalCharacterByTarget(target);
        if (logical) this.resetLogicalLipSync(logical);
        continue;
      }
      const token = this.selectedPendingCharacterToken(target);
      if (token != null) this.pendingCharacterCommands.clearLipSync(target, token);
      const item = this.cachedCharacterController(target);
      if (item) this.resetLipSync(item);
    }
  }

  stopAllSpeaking(): void {
    if (this.seekIndexCompilationActive) {
      for (const logical of this.logicalCharacterStates.values()) this.resetLogicalLipSync(logical);
      return;
    }
    this.pendingCharacterCommands.clearAllLipSync();
    for (const item of new Set(this.cachedCharacterControllers.values())) this.resetLipSync(item);
  }

  private currentFocusDataTable(): readonly AdvFocusDataRow[] {
    return (
      FOCUS_DATA_BY_KEY[this.focusDataSettingsKey] || this.runtime.focusData || FOCUS_DATA_BY_KEY["Settings-Default"]
    );
  }

  currentFocusData(distance: number): AdvFocusDataRow | null {
    const target = clampCameraDistance(Math.round(finite(distance)));
    return this.currentFocusDataTable().find((row) => row.cameraDistance === target) || null;
  }

  closestFocusDataByZoomRatio(ratio: number): AdvFocusDataRow | null {
    const rows = this.currentFocusDataTable();
    if (!rows.length) return null;
    const value = finite(ratio, 1);
    return rows.reduce((best, row) =>
      Math.abs(row.fieldZoomRatio - value) < Math.abs(best.fieldZoomRatio - value) ? row : best,
    );
  }

  private characterHeadWorldPosition(item: StoryCharacter): Vec3 {
    if (item.entry.profile?.framing)
      return computeAdvCharacterHeadWorldPosition(item.surface, this.characterFraming(item).head);
    const authoredHead = item.entry.profile?.anchors?.head?.position;
    if (authoredHead) {
      return computeAdvCharacterHeadWorldPosition(item.surface, vec3(authoredHead, ZERO_VEC3));
    }
    const bounds = this.invokeCharacterModel(
      item,
      "read character bounds",
      { x: -0.5, y: -1, width: 1, height: 2 },
      (model) => model.drawableBounds(true) || model.canvasBounds(),
    );
    return computeAdvCharacterHeadWorldPosition(item.surface, {
      x: bounds.x + bounds.width / 2,
      y: bounds.y + bounds.height,
      z: 0,
    });
  }

  private logicalCharacterHeadWorldPosition(state: LogicalCharacterState): Vec3 | null {
    const model =
      this.cachedCharacterControllers.get(state.controllerIdentity)?.model ?? this.portraitGeometry.get(state.entry);
    if (model) {
      this.applyTransforms();
      const item: CharacterLayout = { ...state, model, node: new Object3D(), surface: new Object3D() };
      item.node.add(item.surface);
      this.layoutCharacter(item);
      const bounds = model.drawableBounds(true) ?? model.canvasBounds();
      const head = (state.entry.profile?.framing
        ? this.characterFraming(item).head
        : state.entry.profile?.anchors?.head?.position) ?? {
        x: bounds.x + bounds.width / 2,
        y: bounds.y + bounds.height,
        z: 0,
      };
      try {
        return computeAdvCharacterHeadWorldPosition(item.surface, vec3(head, ZERO_VEC3));
      } finally {
        item.node.removeFromParent();
      }
    }
    const head = state.entry.profile?.anchors?.head?.position ?? state.entry.profile?.framing?.head;
    if (!head) return null;
    const stage = this.stageNode(state.positionType);
    this.applyTransforms();
    const node = new Object3D();
    const profile = state.entry.profile || {};
    const basePosition = vec3(profile.basePosition, { x: 0, y: -0.41, z: 0 });
    const scale = Math.max(0.001, finite(profile.baseScale, 1.6));
    if (state.worldPosition) {
      const fieldPosition = this.fieldPosition("character", { x: 0, y: 0, z: 0 });
      const stagePosition = this.stagePoint(state.positionType);
      const fieldScale = this.fieldScale("character");
      basePosition.x = (state.worldPosition.x - fieldPosition.x - stagePosition.x) / fieldScale;
      basePosition.y = (state.worldPosition.y - fieldPosition.y - stagePosition.y) / fieldScale;
      basePosition.z = (state.worldPosition.z - fieldPosition.z - stagePosition.z) / fieldScale;
    }
    unityVector3(basePosition, node.position);
    node.scale.setScalar(scale);
    stage.add(node);
    try {
      return computeAdvCharacterHeadWorldPosition(node, vec3(head, { x: 0, y: 0, z: 0 }));
    } finally {
      node.removeFromParent();
    }
  }

  private pendingCharacterHeadWorldPosition(target: string): Vec3 | null {
    const logical = this.logicalCharacterByTarget(target);
    if (logical) return this.logicalCharacterHeadWorldPosition(logical);
    const staged = this.stagedCharacterItems.get(target);
    if (staged && staged.token === this.characterLoadTokens.get(target)) {
      this.applyTransforms();
      return this.characterHeadWorldPosition(staged.item);
    }

    const pending = this.pendingCharacterPlacements.get(target);
    if (!pending || pending.token !== this.characterLoadTokens.get(target)) return null;
    const head = pending.entry.profile?.anchors?.head?.position ?? pending.entry.profile?.framing?.head;
    if (!head) return null;
    const pendingWorld = this.pendingCharacterWorldPositions.get(target);
    const positionType = pendingWorld?.token === pending.token ? pendingWorld.positionType : pending.positionType;
    const authoredWorld = pendingWorld?.token === pending.token ? pendingWorld.position : pending.worldPosition;
    const stage = this.stageNode(positionType);
    this.applyTransforms();
    const node = new Object3D();
    const profile = pending.entry.profile || {};
    const basePosition = vec3(profile.basePosition, { x: 0, y: -0.41, z: 0 });
    const scale = Math.max(0.001, finite(profile.baseScale, 1.6));
    if (authoredWorld) {
      const fieldPosition = this.fieldPosition("character", { x: 0, y: 0, z: 0 });
      const stagePosition = this.stagePoint(positionType);
      const fieldScale = this.fieldScale("character");
      basePosition.x = (authoredWorld.x - fieldPosition.x - stagePosition.x) / fieldScale;
      basePosition.y = (authoredWorld.y - fieldPosition.y - stagePosition.y) / fieldScale;
      basePosition.z = (authoredWorld.z - fieldPosition.z - stagePosition.z) / fieldScale;
    }
    unityVector3(
      {
        x: basePosition.x,
        y: basePosition.y,
        z: basePosition.z,
      },
      node.position,
    );
    node.scale.setScalar(scale);
    stage.add(node);
    try {
      return computeAdvCharacterHeadWorldPosition(node, vec3(head, { x: 0, y: 0, z: 0 }));
    } finally {
      node.removeFromParent();
    }
  }

  private characterHeadWorldPositionAtPosition(positionType: number, targetName?: string): Vec3 | null {
    if (targetName !== undefined) {
      // AdvPlaybackSession.TryGetPositionTypeToCharacter, not the renderer's
      // showing map, owns LookTarget resolution. Out leaves that mapping and
      // its cached controller alive, so a hidden character remains a valid
      // head target. Pending/staged entries are the Web-only async equivalent
      // of the already-loaded native controller.
      if (!targetName) return null;
      const pendingHead = this.pendingCharacterHeadWorldPosition(targetName);
      if (pendingHead) return pendingHead;
      const cached = this.cachedCharacterController(targetName);
      if (!cached) return null;
      this.applyTransforms();
      return this.characterHeadWorldPosition(cached);
    }
    const logical = this.logicalCharacterAtPosition(positionType);
    if (logical) return this.logicalCharacterHeadWorldPosition(logical);
    const item = this.characterAtPosition(positionType);
    if (item) {
      this.applyTransforms();
      return this.characterHeadWorldPosition(item);
    }
    for (const [target, pending] of this.pendingCharacterPlacements) {
      if (pending.positionType !== positionType) continue;
      const head = this.pendingCharacterHeadWorldPosition(target);
      if (head) return head;
    }
    return null;
  }

  private focusNamedControllerAlive(targetName: string): boolean {
    if (!targetName) return false;
    if (this.seekIndexCompilationActive) return this.logicalCharacterByTarget(targetName) !== null;
    return (
      this.cachedCharacterController(targetName) !== null || this.pendingCharacterHeadWorldPosition(targetName) !== null
    );
  }

  focusBaseCameraPosition(
    positionType: number,
    targetName = "",
    focusData: AdvFocusDataRow | null = null,
    cameraAnchor: "slot" | "character" = "slot",
  ): Vec3 {
    const point = this.focusPointInternal(positionType);
    const session = this.state.session as {
      targetNameToPositionTypeMap?: ReadonlyMap<string, number>;
      tryGetTargetNameToPositionType?: (name: string) => number;
    } | null;
    const namedPosition = targetName ? (session?.tryGetTargetNameToPositionType?.(targetName) ?? 0) : 0;
    const hasNamedMapping =
      Boolean(targetName) && (session?.targetNameToPositionTypeMap?.has(targetName) ?? Boolean(namedPosition));
    const logical =
      hasNamedMapping && this.seekIndexCompilationActive ? this.logicalCharacterByTarget(targetName) : null;
    const head = hasNamedMapping
      ? logical
        ? this.logicalCharacterHeadWorldPosition(logical)
        : this.characterHeadWorldPositionAtPosition(namedPosition, targetName)
      : null;
    return {
      x: cameraAnchor === "character" && head ? head.x : point.x,
      y: AdvCamera.focusTargetY(
        finite(focusData?.fieldZoomOffsetY),
        head?.y,
        finite(focusData?.characterHeadFocusOffsetY),
      ),
      z: 0,
    };
  }

  private beginCameraTween(keys: readonly string[]): Record<string, number> {
    this.releasePropertyChannels("scene-camera", keys);
    const token: Record<string, number> = {};
    for (const key of keys) {
      const next = (this.cameraTweenVersions[key] || 0) + 1;
      this.cameraTweenVersions[key] = next;
      token[key] = next;
    }
    return token;
  }

  private ownsCameraTween(token: Readonly<Record<string, number>>, key: string): boolean {
    return token[key] === this.cameraTweenVersions[key];
  }

  private fieldRendererValuesForDistance(distance: number, gateByFocusDataSettings: boolean) {
    const index = clampCameraDistance(Math.round(finite(distance)));
    const focus = this.currentFocusData(index);
    return {
      distance: index,
      blurRadiusMax: finite(this.runtime.fieldRenderer.blurRadiusMaxByCameraDistance[index], 0.75),
      curvedLensRate: finite(this.runtime.fieldRenderer.curvedLensIntensityRateByCameraDistance[index], 1),
      backgroundBlur:
        (!gateByFocusDataSettings || this.runtime.focusBackgroundBlurEnabled) &&
        this.qualityConfig.isBackgroundBlurEnabled()
          ? clamp(focus?.backgroundBlurIntensity)
          : 0,
      characterBlur:
        (!gateByFocusDataSettings || this.runtime.focusCharacterBlurEnabled) &&
        this.qualityConfig.isCharacterBlurEnabled()
          ? clamp(focus?.characterBlurIntensity)
          : 0,
    };
  }

  focusFrame(targets: readonly string[], cameraDistance: number): { position: Vec3; zoomRatio: number } | null {
    if (targets.length < 2) return null;
    this.applyTransforms();
    const subjects = [...new Set(targets)].flatMap((target) => {
      const head = this.characterHeadWorldPositionAtPosition(0, target);
      if (!head) return [];
      const item = this.cachedCharacterController(target),
        logical = this.logicalCharacterByTarget(target);
      const profile = item?.entry.profile ?? logical?.entry.profile;
      const scale = item
        ? Math.abs(item.surface.getWorldScale(new Vector3()).x)
        : finite(profile?.baseScale, 1.6) * this.fieldScale("character");
      const eyeSpan = item ? this.characterFraming(item).eyeSpan : profile?.framing?.eyeSpan;
      const eyeWidth = Math.max(0.04, finite(eyeSpan, 0.0735) * scale);
      return [{ head, halfWidth: eyeWidth * 2.5, headRoom: eyeWidth * 1.5 }];
    });
    if (subjects.length < 2) return null;
    const data = this.currentFocusData(clampCameraDistance(cameraDistance));
    const minX = Math.min(...subjects.map((value) => value.head.x - value.halfWidth));
    const maxX = Math.max(...subjects.map((value) => value.head.x + value.halfWidth));
    const position = {
      x: (minX + maxX) / 2,
      y:
        subjects.reduce((sum, value) => sum + value.head.y, 0) / subjects.length -
        finite(data?.characterHeadFocusOffsetY),
      z: 0,
    };
    const reference = this.coordinateReference();
    const aspect = Math.max(0.1, Math.min(this.camera.aspect, reference.width / reference.height));
    const requiredFov = Math.max(
      ...subjects.map((value) => {
        const depth = Math.max(0.1, Math.abs(value.head.z - position.z));
        const horizontal = (Math.abs(value.head.x - position.x) + value.halfWidth) / aspect;
        const vertical = Math.max(0, value.head.y + value.headRoom - position.y);
        return (2 * Math.atan(Math.max(horizontal, vertical) / (depth * 0.9)) * 180) / Math.PI;
      }),
    );
    return {
      position,
      zoomRatio: Math.max(
        0.001,
        Math.min(finite(data?.fieldZoomRatio, 1), this.stageFov() / Math.max(0.001, requiredFov)),
      ),
    };
  }

  focus({
    positionType = 5,
    targetName = "",
    cameraAnchor = "slot",
    focusTargets = [],
    cameraDistance = 0,
    sharp = false,
    duration = 0,
    ease = "OutQuad",
    signal,
  }: {
    positionType?: number;
    targetName?: string;
    cameraAnchor?: "slot" | "character";
    focusTargets?: readonly string[];
    cameraDistance?: number;
    sharp?: boolean;
    duration?: number;
    ease?: unknown;
    signal?: AbortSignal;
  }): Promise<void> {
    const session = this.state.session as {
      tryGetTargetNameToPositionType?: (name: string) => number;
      getCharacterAt?: (position: number) => string;
      CurrentPlacedCharacterPositionTypes?: readonly number[];
    } | null;
    const anchorPosition = AdvCamera.focusAnchorPositionType(positionType);
    const subjectPosition = AdvCamera.focusCommandPositionType(
      positionType,
      targetName,
      (name) => session?.tryGetTargetNameToPositionType?.(name) || 0,
      this.focusNamedControllerAlive(targetName),
    );
    const distance = clampCameraDistance(cameraDistance);
    const focusData = this.currentFocusData(distance);
    const frame = this.focusFrame(focusTargets, cameraDistance);
    const targetBase =
      frame?.position ?? this.focusBaseCameraPosition(anchorPosition, targetName, focusData, cameraAnchor);
    const rendererTarget = this.fieldRendererValuesForDistance(distance, true);
    if (sharp) {
      rendererTarget.backgroundBlur = 0;
      rendererTarget.characterBlur = 0;
    }
    const adjustBackgroundBlur =
      this.runtime.focusBackgroundBlurEnabled && this.qualityConfig.isBackgroundBlurEnabled();
    const adjustCharacterBlur = this.runtime.focusCharacterBlurEnabled && this.qualityConfig.isCharacterBlurEnabled();
    const hasFocusedCharacter = session?.getCharacterAt
      ? this.focusNamedControllerAlive(session.getCharacterAt(subjectPosition))
      : Boolean(this.characterAtPosition(subjectPosition));
    const startCamera = { ...this.cameraState };
    const startRenderer = { ...this.fieldRendererState };
    let backgroundBlurVersion = this.backgroundBlurTweenVersion;
    if (adjustBackgroundBlur) {
      this.cancelBackgroundBlurTween();
      backgroundBlurVersion = ++this.backgroundBlurTweenVersion;
    }
    const characterBlurPositions =
      session?.CurrentPlacedCharacterPositionTypes ??
      (this.seekIndexCompilationActive
        ? [...this.logicalCharacterStates.values()].filter((item) => item.visible).map((item) => item.positionType)
        : [...this.characterItems.values()].map((item) => item.positionType));
    const characterBlurTweens = adjustCharacterBlur
      ? [...new Set(characterBlurPositions)].map((positionType) => {
          this.cancelCharacterBlurTween(positionType);
          const version = (this.characterBlurTweenVersions.get(positionType) || 0) + 1;
          this.characterBlurTweenVersions.set(positionType, version);
          return {
            positionType,
            version,
            from: this.characterBlurIntensities.get(positionType) ?? 0,
            to: (
              focusTargets.length > 1
                ? focusTargets.some((target) => session?.tryGetTargetNameToPositionType?.(target) === positionType)
                : positionType === subjectPosition || !hasFocusedCharacter
            )
              ? 0
              : rendererTarget.characterBlur,
          };
        })
      : [];
    const token = this.beginCameraTween([
      "focusMeta",
      "baseX",
      "baseY",
      "baseZ",
      "rotationY",
      "stageRotationY",
      "zoomRatio",
      "panOffsetX",
      "panOffsetY",
      "renderer",
    ]);
    return this.runTween({
      duration,
      ease: resolveEase(ease, this.runtime.focusEase),
      signal,
      update: (progress) => {
        if (this.ownsCameraTween(token, "focusMeta")) {
          this.cameraState.focusPositionType = anchorPosition;
          this.cameraState.focusTargetName = targetName;
        }
        if (this.ownsCameraTween(token, "baseX"))
          this.cameraState.baseX = lerp(startCamera.baseX, targetBase.x, progress);
        if (this.ownsCameraTween(token, "baseY"))
          this.cameraState.baseY = lerp(startCamera.baseY, targetBase.y, progress);
        if (this.ownsCameraTween(token, "baseZ"))
          this.cameraState.baseZ = lerp(startCamera.baseZ, targetBase.z, progress);
        if (this.ownsCameraTween(token, "rotationY"))
          this.cameraState.rotationY = lerp(startCamera.rotationY, 0, progress);
        if (this.ownsCameraTween(token, "stageRotationY"))
          this.cameraState.stageRotationY = lerp(startCamera.stageRotationY, 0, progress);
        if (this.ownsCameraTween(token, "zoomRatio"))
          this.cameraState.zoomRatio = lerp(
            startCamera.zoomRatio,
            frame?.zoomRatio ?? Math.max(0.001, finite(focusData?.fieldZoomRatio, 1)),
            progress,
          );
        if (this.ownsCameraTween(token, "panOffsetX"))
          this.cameraState.panOffsetX = lerp(startCamera.panOffsetX, 0, progress);
        if (this.ownsCameraTween(token, "panOffsetY"))
          this.cameraState.panOffsetY = lerp(startCamera.panOffsetY, 0, progress);
        if (this.ownsCameraTween(token, "renderer")) {
          this.fieldRendererState.distance = lerp(startRenderer.distance, rendererTarget.distance, progress);
          this.fieldRendererState.blurRadiusMax = lerp(
            startRenderer.blurRadiusMax,
            rendererTarget.blurRadiusMax,
            progress,
          );
          this.fieldRendererState.curvedLensRate = lerp(
            startRenderer.curvedLensRate,
            rendererTarget.curvedLensRate,
            progress,
          );
          if (adjustCharacterBlur)
            this.fieldRendererState.characterBlur = lerp(
              startRenderer.characterBlur,
              rendererTarget.characterBlur,
              progress,
            );
        }
        if (adjustBackgroundBlur && backgroundBlurVersion === this.backgroundBlurTweenVersion) {
          this.fieldRendererState.backgroundBlur = lerp(
            startRenderer.backgroundBlur,
            rendererTarget.backgroundBlur,
            progress,
          );
        }
        for (const blur of characterBlurTweens) {
          if (blur.version !== this.characterBlurTweenVersions.get(blur.positionType)) continue;
          this.characterBlurIntensities.set(blur.positionType, lerp(blur.from, blur.to, progress));
        }
        this.syncFieldPostEffects();
        this.applyTransforms();
      },
    });
  }

  zoomByRatio(
    ratio: number,
    duration = 0,
    ease: unknown = "OutQuad",
    backgroundBlurOffset: number | null = null,
    adjustBackgroundBlur = true,
    signal?: AbortSignal,
  ): Promise<void> {
    adjustBackgroundBlur =
      adjustBackgroundBlur && this.runtime.focusBackgroundBlurEnabled && this.qualityConfig.isBackgroundBlurEnabled();
    const targetRatio = Math.max(0.001, finite(ratio, 1));
    const focus = this.closestFocusDataByZoomRatio(targetRatio);
    const targetRenderer = this.fieldRendererValuesForDistance(focus?.cameraDistance || 0, false);
    if (backgroundBlurOffset != null && this.qualityConfig.isBackgroundBlurEnabled()) {
      targetRenderer.backgroundBlur = clamp(finite(focus?.backgroundBlurIntensity) + finite(backgroundBlurOffset));
    }
    const startRatio = this.cameraState.zoomRatio;
    const startRenderer = { ...this.fieldRendererState };
    let backgroundBlurVersion = this.backgroundBlurTweenVersion;
    if (adjustBackgroundBlur) {
      this.cancelBackgroundBlurTween();
      backgroundBlurVersion = ++this.backgroundBlurTweenVersion;
    }
    const token = this.beginCameraTween(["zoomRatio", "renderer"]);
    return this.runTween({
      duration,
      ease: resolveEase(ease, this.runtime.focusEase),
      signal,
      update: (progress) => {
        if (this.ownsCameraTween(token, "zoomRatio"))
          this.cameraState.zoomRatio = lerp(startRatio, targetRatio, progress);
        if (this.ownsCameraTween(token, "renderer")) {
          this.fieldRendererState.distance = lerp(startRenderer.distance, targetRenderer.distance, progress);
          this.fieldRendererState.blurRadiusMax = lerp(
            startRenderer.blurRadiusMax,
            targetRenderer.blurRadiusMax,
            progress,
          );
          this.fieldRendererState.curvedLensRate = lerp(
            startRenderer.curvedLensRate,
            targetRenderer.curvedLensRate,
            progress,
          );
        }
        if (adjustBackgroundBlur && backgroundBlurVersion === this.backgroundBlurTweenVersion) {
          this.fieldRendererState.backgroundBlur = lerp(
            startRenderer.backgroundBlur,
            targetRenderer.backgroundBlur,
            progress,
          );
        }
        this.syncFieldPostEffects();
      },
    });
  }

  setCharacterStagesY(
    angle: number,
    duration = 0,
    easeValue: unknown = "OutQuad",
    signal?: AbortSignal,
  ): Promise<void> {
    const fieldFrom = this.cameraState.fieldRotationY;
    const cameraFrom = this.cameraState.rotationY;
    const target = finite(angle);
    // Reference Pan owns camera yaw and both field roots together.
    const token = this.beginCameraTween(["fieldRotationY", "rotationY"]);
    return this.runTween({
      duration,
      ease: resolveEase(easeValue, this.runtime.focusEase),
      signal,
      update: (progress) => {
        if (this.ownsCameraTween(token, "fieldRotationY"))
          this.cameraState.fieldRotationY = lerp(fieldFrom, target, progress);
        if (this.ownsCameraTween(token, "rotationY")) this.cameraState.rotationY = lerp(cameraFrom, target, progress);
        this.applyTransforms();
      },
    });
  }

  setTilt(angle: number, duration = 0, easeValue: unknown = "OutQuad", signal?: AbortSignal): Promise<void> {
    const from = this.cameraState.rotationX;
    const target = finite(angle);
    const token = this.beginCameraTween(["rotationX"]);
    return this.runTween({
      duration,
      ease: resolveEase(easeValue, this.runtime.focusEase),
      signal,
      update: (progress) => {
        if (!this.ownsCameraTween(token, "rotationX")) return;
        this.cameraState.rotationX = lerp(from, target, progress);
        this.applyTransforms();
      },
    });
  }

  panFocusDistance(focusPosition: { z?: number }): number {
    return Math.abs(this.fieldPosition("character", this.scratchCharacterPosition).z - finite(focusPosition.z));
  }

  panV2CameraOffset(rotationY: number, distance: number, focusSlideRate: number): Vec2 {
    return AdvCamera.panV2CameraOffset(rotationY, distance, focusSlideRate);
  }

  setPanV2CameraOffset(
    offset: { x?: number; y?: number },
    duration = 0,
    ease: unknown = "OutQuad",
    signal?: AbortSignal,
  ): Promise<void> {
    const from = { x: this.cameraState.panOffsetX, y: this.cameraState.panOffsetY };
    const target = { x: finite(offset.x), y: finite(offset.y) };
    const token = this.beginCameraTween(["panOffsetX", "panOffsetY"]);
    return this.runTween({
      duration,
      ease: resolveEase(ease, this.runtime.focusEase),
      signal,
      update: (progress) => {
        if (this.ownsCameraTween(token, "panOffsetX")) this.cameraState.panOffsetX = lerp(from.x, target.x, progress);
        if (this.ownsCameraTween(token, "panOffsetY")) this.cameraState.panOffsetY = lerp(from.y, target.y, progress);
      },
    });
  }

  setPanV2BaseCameraPosition(
    position: { x?: number; y?: number; z?: number },
    duration = 0,
    ease: unknown = "OutQuad",
    signal?: AbortSignal,
  ): Promise<void> {
    const from = { x: this.cameraState.baseX, y: this.cameraState.baseY, z: this.cameraState.baseZ };
    const target = { x: finite(position.x), y: finite(position.y), z: finite(position.z) };
    const token = this.beginCameraTween(["baseX", "baseY", "baseZ"]);
    return this.runTween({
      duration,
      ease: resolveEase(ease, this.runtime.focusEase),
      signal,
      update: (progress) => {
        if (this.ownsCameraTween(token, "baseX")) this.cameraState.baseX = lerp(from.x, target.x, progress);
        if (this.ownsCameraTween(token, "baseY")) this.cameraState.baseY = lerp(from.y, target.y, progress);
        if (this.ownsCameraTween(token, "baseZ")) this.cameraState.baseZ = lerp(from.z, target.z, progress);
      },
    });
  }

  panV2({
    rotationY = 0,
    cameraOffset = { x: 0, y: 0 },
    duration = 0,
    ease = "OutQuad",
    signal,
  }: {
    rotationY?: number;
    cameraOffset?: { x?: number; y?: number };
    cameraDistance?: number;
    duration?: number;
    ease?: unknown;
    signal?: AbortSignal;
  }): Promise<void> {
    const from = {
      rotationY: this.cameraState.rotationY,
      stageRotationY: this.cameraState.stageRotationY,
      panOffsetX: this.cameraState.panOffsetX,
      panOffsetY: this.cameraState.panOffsetY,
    };
    // AdvPanV2 rotates both ICamera.RotateY and the five character stage
    // transforms while applying the versine-derived X/Z camera offset.
    const token = this.beginCameraTween(["rotationY", "stageRotationY", "panOffsetX", "panOffsetY"]);
    return this.runTween({
      duration,
      ease: resolveEase(ease, this.runtime.focusEase),
      signal,
      update: (progress) => {
        if (this.ownsCameraTween(token, "rotationY"))
          this.cameraState.rotationY = lerp(from.rotationY, finite(rotationY), progress);
        if (this.ownsCameraTween(token, "stageRotationY"))
          this.cameraState.stageRotationY = lerp(from.stageRotationY, finite(rotationY), progress);
        if (this.ownsCameraTween(token, "panOffsetX"))
          this.cameraState.panOffsetX = lerp(from.panOffsetX, finite(cameraOffset.x), progress);
        if (this.ownsCameraTween(token, "panOffsetY"))
          this.cameraState.panOffsetY = lerp(from.panOffsetY, finite(cameraOffset.y), progress);
        this.applyTransforms();
      },
    });
  }

  private shakeScene(
    kind: "background" | "character" | "still" | "talk",
    strength: number,
    duration: number,
    vibrato: number,
    randomness: number,
    fadeOut: boolean,
    seed?: string,
  ): Promise<void> {
    // Each native target owns its own tween. A new Shake stops only a selected
    // target; disjoint layers from an earlier command continue independently.
    this.commandShakeControllers.get(kind)?.abort();
    this.resetCommandShake(kind);
    const controller = new AbortController();
    this.commandShakeControllers.set(kind, controller);
    const deterministicSeed = { value: 0x9e3779b9 };
    if (seed !== undefined) {
      for (const character of `${seed}/${kind}`)
        deterministicSeed.value = Math.imul(deterministicSeed.value ^ character.charCodeAt(0), 16777619);
    }
    const path = createAdvDotweenShakePath({
      duration: this.nativeTimelineSpan?.sourceDurationSeconds ?? duration,
      strength,
      vibrato,
      randomness,
      fadeOut,
      // AdvFieldBase receives Vector3(strength, strength, 0), while the two
      // UI views use DOShakeAnchorPos's scalar/ignore-Z overload.
      vectorBased: kind === "background" || kind === "character",
      ...(seed !== undefined ? { random: () => nextRandom(deterministicSeed) } : {}),
    });
    return this.runTween({
      duration,
      signal: controller.signal,
      update: (progress) => {
        if (this.commandShakeControllers.get(kind) !== controller) return;
        const { x, y } = sampleAdvDotweenShake(path, progress);
        if (kind === "background") this.backgroundShake = { x, y };
        else if (kind === "character") this.characterShake = { x, y };
        else if (kind === "still") {
          const uiScale = Math.max(0, finite(this.state.viewport.height)) / ADV_UI_REFERENCE_HEIGHT;
          this.overlay?.setStillOffset(x * uiScale, y * uiScale);
        } else {
          const uiScale = Math.max(0, finite(this.state.viewport.height)) / ADV_UI_REFERENCE_HEIGHT;
          this.state.talk.shakeX = x * uiScale;
          this.state.talk.shakeY = y * uiScale;
        }
      },
    }).finally(() => {
      if (this.commandShakeControllers.get(kind) !== controller) return;
      this.commandShakeControllers.delete(kind);
      this.resetCommandShake(kind);
    });
  }

  private resetCommandShake(kind: "background" | "character" | "still" | "talk"): void {
    if (kind === "background") this.backgroundShake = { x: 0, y: 0 };
    else if (kind === "character") this.characterShake = { x: 0, y: 0 };
    else if (kind === "still") this.overlay?.setStillOffset(0, 0);
    else {
      this.state.talk.shakeX = 0;
      this.state.talk.shakeY = 0;
    }
  }

  shakeCommand(
    fieldStrength: number,
    uiStrength: number,
    duration: number,
    vibrato: number,
    randomness: number,
    fadeOut: boolean,
    layers?: number[],
    seed?: string,
  ): Promise<void> {
    // CanvasLayers.Count == 0 is the native all-supported-layers branch.
    const layerSet = new Set((layers?.length ? layers : [0, 2, 7, 9]).map(Number));
    const tasks: Promise<void>[] = [];
    if (layerSet.has(0)) {
      tasks.push(this.shakeScene("background", fieldStrength, duration, vibrato, randomness, fadeOut, seed));
    }
    if (layerSet.has(2)) {
      tasks.push(this.shakeScene("character", fieldStrength, duration, vibrato, randomness, fadeOut, seed));
    }
    // AdvShakeCommand routes CanvasLayer.Still and CanvasLayer.Talk to their
    // independent UIAdvWidget shake targets. Other DOM layers are untouched.
    if (layerSet.has(7)) {
      tasks.push(this.shakeScene("still", uiStrength, duration, vibrato, randomness, fadeOut, seed));
    }
    if (layerSet.has(9)) {
      tasks.push(this.shakeScene("talk", uiStrength, duration, vibrato, randomness, fadeOut, seed));
    }
    return Promise.all(tasks).then(() => undefined);
  }

  private resetAllCommandShakes(): void {
    this.resetCommandShake("background");
    this.resetCommandShake("character");
    this.resetCommandShake("still");
    this.resetCommandShake("talk");
  }

  private resetShakeState(): void {
    for (const controller of this.commandShakeControllers.values()) controller.abort();
    this.commandShakeControllers.clear();
    this.resetAllCommandShakes();

    const cameraController = this.cameraShakeFadeController;
    this.cameraShakeFadeController = null;
    cameraController?.abort();
    this.cameraShakeStopPromise = null;
    this.timelineCameraShake = undefined;
    this.cameraShake = { x: 0, y: 0 };
    this.cameraShakeMode = "idle";
    this.cameraShakeCycleElapsed = 0;
    this.cameraShakeFadeElapsed = 0;
    this.cameraShakeFadeSeconds = 0;
    this.cameraShakeWeight = 0;
    this.cameraShakeStrength = 0;
    this.cameraShakeCycleSeconds = 1;
    this.cameraShakeVibrato = 2;
    this.cameraShakeRandomness = 60;
    this.cameraShakePath = null;
    this.cameraShakeCycleStart = { x: 0, y: 0 };
    this.cameraShakeWaitNextCycle = false;

    // WebGL field/camera offsets and DOM still/talk offsets must all observe
    // the same synchronous reset before snapshot restoration starts.
    this.applyTransforms();
  }

  isCameraShakePlaying(): boolean {
    return this.cameraShakeMode === "playing";
  }

  async enableCameraShake(
    strength: number,
    shakeDuration: number,
    vibrato: number,
    randomness: number,
    fadeDuration: number,
    window?: NativeTimelineSourceWindow,
    seed?: string,
  ): Promise<void> {
    const fadeSeconds = Math.max(0, finite(fadeDuration));
    // An already-Playing Enable is ignored, but Stopping is interruptible: a
    // new Enable refreshes the token and starts another Playing lifecycle.
    // The command still owns its fade delay in the ignored branch.
    if (this.cameraShakeMode === "playing") {
      await this.runTween({ duration: fadeSeconds });
      return;
    }
    const startup = this.cameraShakeMode === "stopping" ? { ...this.cameraShake } : { x: 0, y: 0 };
    if (seed !== undefined) {
      this.cameraShakeStrength = Math.max(0, finite(strength));
      this.cameraShakeCycleSeconds = Math.max(0.001, finite(shakeDuration, 1));
      this.cameraShakeVibrato = Math.max(1, finite(vibrato, 2));
      this.cameraShakeRandomness = finite(randomness, 60);
      await this.playTimelineCameraShake(seed, startup, false, fadeSeconds, window);
      return;
    }
    this.timelineCameraShake = undefined;
    this.cameraShakeFadeController?.abort();
    this.cameraShakeStopPromise = null;
    const controller = new AbortController();
    this.cameraShakeFadeController = controller;
    this.cameraShakeMode = "playing";
    this.cameraShake = startup;
    this.cameraShakeFadeElapsed = 0;
    this.cameraShakeFadeSeconds = fadeSeconds;
    this.cameraShakeWeight = fadeSeconds > 0 ? 0 : 1;
    this.cameraShakeStrength = Math.max(0, finite(strength));
    this.cameraShakeCycleSeconds = Math.max(0.001, finite(shakeDuration, 1));
    this.cameraShakeVibrato = Math.max(1, finite(vibrato, 2));
    this.cameraShakeRandomness = finite(randomness, 60);
    this.beginPersistentCameraShakeCycle(startup);
    try {
      await this.runTween({
        duration: fadeSeconds,
        signal: controller.signal,
      });
    } finally {
      if (this.cameraShakeFadeController === controller) this.cameraShakeFadeController = null;
    }
  }

  async disableCameraShake(fadeDuration: number, window?: NativeTimelineSourceWindow, seed?: string): Promise<void> {
    if (this.cameraShakeMode === "idle") return;
    if (seed !== undefined || this.timelineCameraShake) {
      const identity = seed ?? `${this.timelineCameraShake!.seed}/stop`;
      const fade = seed !== undefined ? fadeDuration : fadeDuration * this.playbackSpeedRate;
      await this.playTimelineCameraShake(identity, { ...this.cameraShake }, true, fade, window);
      return;
    }
    if (this.cameraShakeMode === "stopping") {
      await this.cameraShakeStopPromise;
      return;
    }
    this.cameraShakeFadeController?.abort();
    const controller = new AbortController();
    this.cameraShakeFadeController = controller;
    this.cameraShakeMode = "stopping";
    this.cameraShakeFadeElapsed = 0;
    this.cameraShakeFadeSeconds = this.replayCommandDuration(Math.max(0, finite(fadeDuration)));
    this.cameraShakeWeight = this.cameraShakeFadeSeconds > 0 ? 1 : 0;
    // Disable starts a fresh non-fading DOTween cycle and waits for that whole
    // cycle. If the fade is longer than one cycle, native recursively starts
    // another complete cycle until Time.time - disableStartTime reaches the
    // fade duration. Only that final completion restores the Boot position.
    const task: Promise<void> = (async () => {
      do {
        this.beginPersistentCameraShakeCycle({ ...this.cameraShake });
        await this.runTween({
          // Replay settles this internal completion, as it does command fades.
          // Restored pending character histories retain their positive continuations.
          duration: this.replayCommandDuration(this.cameraShakeCycleSeconds),
          signal: controller.signal,
        });
        if (this.cameraShakeFadeController !== controller || controller.signal.aborted) return;
      } while (this.cameraShakeFadeElapsed < this.cameraShakeFadeSeconds);
    })()
      .then(() => {
        if (this.cameraShakeFadeController !== controller || controller.signal.aborted) return;
        this.cameraShakeMode = "idle";
        this.cameraShakeWeight = 0;
        this.cameraShake = { x: 0, y: 0 };
        this.cameraShakePath = null;
        this.cameraShakeWaitNextCycle = false;
      })
      .finally(() => {
        if (this.cameraShakeFadeController === controller) this.cameraShakeFadeController = null;
        if (this.cameraShakeStopPromise === task) this.cameraShakeStopPromise = null;
      });
    this.cameraShakeStopPromise = task;
    await task;
  }

  private restoreTimelineCameraShake(state: NonNullable<ThreeStoryScene["timelineCameraShake"]>): void {
    this.cameraShakeFadeController?.abort();
    this.cameraShakeFadeController = null;
    this.cameraShakeStopPromise = null;
    this.timelineCameraShake = state;
    this.timelineCameraShakeCycle = -1;
    this.cameraShakeMode = state.stopping ? "stopping" : "playing";
    this.updateTimelineCameraShake(0);
  }

  private async playTimelineCameraShake(
    seed: string,
    origin: Vec2,
    stopping: boolean,
    fade: number,
    window?: NativeTimelineSourceWindow,
  ): Promise<void> {
    const age = window?.offsetSeconds ?? 0;
    const rate = window?.playbackRate ?? 1;
    this.restoreTimelineCameraShake({ seed: hashSeed(seed), origin, stopping, fade, age, rate });
    const duration = stopping ? this.cameraShakeStopTime(fade) : fade;
    const remaining = Math.max(0, duration - age) / rate;
    const wait = this.replayCommandDuration(
      Math.min(remaining, window?.durationSeconds ?? remaining) / this.playbackSpeedRate,
    );
    await this.runTween({ duration: wait });
  }

  private cameraShakeStopTime(fade: number): number {
    return this.cameraShakeCycleSeconds * Math.max(1, Math.ceil(fade / this.cameraShakeCycleSeconds));
  }

  private updateTimelineCameraShake(delta: number): void {
    const state = this.timelineCameraShake!;
    state.age += delta * state.rate * this.playbackSpeedRate;
    if (state.stopping && state.age >= this.cameraShakeStopTime(state.fade)) {
      this.timelineCameraShake = undefined;
      this.cameraShakeMode = "idle";
      this.cameraShake = { x: 0, y: 0 };
      this.cameraShakePath = null;
      return;
    }
    const cycleLength = this.cameraShakeCycleSeconds + (state.stopping ? 0 : 1 / 60);
    const cycle = Math.floor(state.age / cycleLength);
    if (cycle !== this.timelineCameraShakeCycle) {
      const random = { value: hashSeed(`${state.seed}/${cycle}`) };
      this.timelineCameraShakeCycle = cycle;
      this.cameraShakePath = createAdvDotweenShakePath({
        duration: this.cameraShakeCycleSeconds,
        strength: this.cameraShakeStrength,
        vibrato: this.cameraShakeVibrato,
        randomness: this.cameraShakeRandomness,
        fadeOut: false,
        vectorBased: true,
        random: () => nextRandom(random),
      });
    }
    const offset = sampleAdvDotweenShake(
      this.cameraShakePath!,
      clamp((state.age - cycle * cycleLength) / this.cameraShakeCycleSeconds),
    );
    const fade = state.fade > 0 ? clamp(state.age / state.fade) : 1;
    const weight = state.stopping ? 1 - fade : fade;
    this.cameraShake = { x: (state.origin.x + offset.x) * weight, y: (state.origin.y + offset.y) * weight };
  }

  private beginPersistentCameraShakeCycle(startup: Vec2): void {
    this.cameraShakeCycleStart = { ...startup };
    this.cameraShakeCycleElapsed = 0;
    this.cameraShakeWaitNextCycle = false;
    this.cameraShakePath = createAdvDotweenShakePath({
      duration: this.cameraShakeCycleSeconds,
      strength: this.cameraShakeStrength,
      vibrato: this.cameraShakeVibrato,
      randomness: this.cameraShakeRandomness,
      fadeOut: false,
      vectorBased: true,
    });
  }

  private updatePersistentCameraShake(deltaSeconds: number): void {
    if (this.timelineCameraShake) {
      this.updateTimelineCameraShake(Math.max(0, finite(deltaSeconds)));
      return;
    }
    if (this.cameraShakeMode === "idle") {
      this.cameraShake = { x: 0, y: 0 };
      return;
    }
    const delta = Math.max(0, finite(deltaSeconds));
    this.cameraShakeFadeElapsed += delta;
    this.cameraShakeWeight =
      this.cameraShakeMode === "playing"
        ? this.cameraShakeFadeSeconds > 0
          ? clamp(this.cameraShakeFadeElapsed / this.cameraShakeFadeSeconds)
          : 1
        : this.cameraShakeFadeSeconds > 0
          ? clamp(1 - this.cameraShakeFadeElapsed / this.cameraShakeFadeSeconds)
          : 0;

    // Enable recursively creates a freshly-randomized tween one frame after
    // each cycle completes. Preserve that NextFrame gap instead of wrapping a
    // single periodic waveform/path.
    if (this.cameraShakeWaitNextCycle) {
      if (this.cameraShakeMode === "playing") this.beginPersistentCameraShakeCycle(this.cameraShake);
      return;
    }
    if (!this.cameraShakePath) this.beginPersistentCameraShakeCycle(this.cameraShake);
    this.cameraShakeCycleElapsed += delta;
    const progress = clamp(this.cameraShakeCycleElapsed / this.cameraShakeCycleSeconds);
    const pathOffset = sampleAdvDotweenShake(this.cameraShakePath!, progress);
    const current = {
      x: this.cameraShakeCycleStart.x + pathOffset.x,
      y: this.cameraShakeCycleStart.y + pathOffset.y,
    };
    this.cameraShake = {
      x: current.x * this.cameraShakeWeight,
      y: current.y * this.cameraShakeWeight,
    };
    if (progress >= 1 && this.cameraShakeMode === "playing") {
      this.cameraShakePath = null;
      this.cameraShakeWaitNextCycle = true;
    }
  }

  private characterStageIndex(positionType: number): number {
    const value = Math.trunc(Number(positionType));
    return value >= 1 && value <= 9 && value % 2 === 1 ? (value - 1) / 2 : -1;
  }

  private characterPriority(positionType: number): number {
    const index = this.characterStageIndex(positionType);
    if (index < 0) return this.characterPriorityOrder.length;
    const priority = this.characterPriorityOrder.indexOf(index);
    return priority >= 0 ? priority : this.characterPriorityOrder.length;
  }
}
