import type { AdvWorldPosition } from "@haneoka/vega/renderer-kit";
import { Object3D } from "three";
import type {
  ThreeCharacterParameterBlend,
  ThreeCharacterParameterFrame,
  ThreeParameterLoopTimeline,
  ThreeStoryCharacterModel,
} from "../ThreeCharacterModel";
import type { LipSyncState, RimLightState, StoryCharacterEntry, StoryCharacterItem } from "./StorySceneTypes";
import type { VoiceMotionSyncInput } from "./VoiceMotionSync";
import type { PendingCharacterMotion } from "./PendingCharacterCommands";

const DEFAULT_RIM_LIGHT: RimLightState = {
  enabled: false,
  color: { r: 1, g: 1, b: 1, a: 1 },
  shadowIntensity: 0.8,
};

export class StoryCharacter implements StoryCharacterItem {
  readonly node = new Object3D();
  readonly surface = new Object3D();
  worldPosition: AdvWorldPosition | null = null;
  readonly offset = { x: 0, y: 0, z: 0 };
  alpha = 1;
  brightness = 1;
  facing: 1 | -1 = 1;
  roleAngle = 0;
  angle = 0;
  bodyAngle = 0;
  angleOverride = false;
  angleTweenController: AbortController | null = null;
  lookX = 0;
  lookY = 0;
  lookOverride = false;
  lookOriginalX = 0;
  lookOriginalY = 0;
  lookTweenController: AbortController | null = null;
  pendingPausedMotion: PendingCharacterMotion | null = null;
  pendingPausedExpression: { name: string; fadeInSeconds?: number } | null = null;
  /** Motion currently owned by the model, distinct from the pause queue. */
  currentMotionName = "";
  currentMotionFadeInSeconds: number | undefined;
  /** Latest loop key; provider state and timeline distinguish active/pending. */
  parameterLoopName = "";
  parameterLoopTimeline?: ThreeParameterLoopTimeline;
  /** Opcode 69 stop state of the auto eye blink. */
  eyeBlinkStopped = false;
  /** Provider model's logical expression channel head. */
  currentExpressionName = "";
  currentExpressionFadeInSeconds: number | undefined;
  /** Expression currently owned by the model, distinct from controller bookkeeping. */
  activeExpressionName = "";
  activeExpressionFadeInSeconds: number | undefined;
  /** Full-story animation resources proven ready for this controller. */
  readonly warmedMotionNames = new Set<string>();
  readonly warmedExpressionNames = new Set<string>();
  /** Unity world-position z captured by RegisterCharacterEntry. */
  sortingOrder = 0;
  rimLight: RimLightState = structuredClone(DEFAULT_RIM_LIGHT);
  lipSync: LipSyncState = {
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
    randomSeed: { value: 0x9e3779b9 },
    sources: [],
  };
  harmonicTime = 0;
  updateFailureCount = 0;
  updateRetryAtSeconds = 0;
  stalledUpdateCount = 0;
  drawFailureCount = 0;
  drawRetryAtSeconds = 0;
  stalledDrawCount = 0;
  /** Stable per-frame storage; the active character plugin consumes it synchronously. */
  readonly parameterFrame: ThreeCharacterParameterFrame = {};
  readonly harmonicBlends: ThreeCharacterParameterBlend[] = [];
  readonly voiceMotionSyncInput: VoiceMotionSyncInput = {
    pcm: null,
    rms: 0,
    playing: false,
    pending: false,
    analyzable: false,
  };
  private pausedValue = false;

  constructor(
    readonly target: string,
    readonly characterKey: string,
    public entry: StoryCharacterEntry,
    public model: ThreeStoryCharacterModel,
    public positionType: number,
    private readonly blurIntensities: Map<number, number>,
  ) {
    this.node.name = `ADV Character ${target}`;
    this.surface.name = `Character surface ${target}`;
    this.node.add(this.surface);
  }

  get blurIntensity(): number {
    return this.blurIntensities.get(this.positionType) ?? 0;
  }

  set blurIntensity(value: number) {
    if (this.blurIntensities.has(this.positionType)) this.blurIntensities.set(this.positionType, value);
  }

  get paused(): boolean {
    return this.pausedValue;
  }

  set paused(value: boolean) {
    // Keep scene truth independent from the SDK call. ThreeStoryScene applies
    // this value through its supervised model-command boundary so a failed
    // Resume cannot leave the controller and model silently disagreeing.
    this.pausedValue = Boolean(value);
  }
}
