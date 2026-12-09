export type DripperPositioningState = "POSITIONING" | "ALIGNED" | "READY";

export interface DripperPositioningConfig {
  stableMotionThreshold: number;
  unstableMotionThreshold: number;
  stableDurationMs: number;
  minimumStableSamples: number;
  unstableSamplesToReset: number;
  /** 濾杯口要看到幾成才算在圈裡（見 measureDripperRim） */
  rimFoundCoverage: number;
  /** 看到幾次才算放好了 */
  rimFoundSamples: number;
  /** 自動放好以後，低於多少、連續幾次就當作濾杯移走了 */
  rimLostCoverage: number;
  rimLostSamples: number;
}

export interface DripperPositioningSnapshot {
  state: DripperPositioningState;
  placementConfirmed: boolean;
  stableSinceMs: number | null;
  stableSamples: number;
  unstableSamples: number;
  lastMotionScore: number | null;
  /** 最近一次在圈裡看到濾杯口的程度；沒有量就是 null */
  rimCoverage: number | null;
  /** 怎麼確認放好的：rim＝鏡頭在圈裡看到濾杯口；manual＝使用者自己按 */
  placementSource: "rim" | "manual" | null;
  rimSeenSamples: number;
  rimLostSamples: number;
}

export const DEFAULT_DRIPPER_POSITIONING_CONFIG: Readonly<DripperPositioningConfig> = {
  stableMotionThreshold: 0.08,
  unstableMotionThreshold: 0.16,
  stableDurationMs: 1_200,
  minimumStableSamples: 8,
  unstableSamplesToReset: 3,
  rimFoundCoverage: 0.55,
  rimFoundSamples: 4,
  rimLostCoverage: 0.35,
  rimLostSamples: 6,
};

export class DripperPositioningTracker {
  private readonly config: DripperPositioningConfig;
  private snapshot: DripperPositioningSnapshot = this.initialSnapshot();

  constructor(config: Partial<DripperPositioningConfig> = {}) {
    this.config = { ...DEFAULT_DRIPPER_POSITIONING_CONFIG, ...config };
    if (this.config.stableMotionThreshold < 0
      || this.config.unstableMotionThreshold <= this.config.stableMotionThreshold
      || this.config.stableDurationMs <= 0
      || !Number.isInteger(this.config.minimumStableSamples) || this.config.minimumStableSamples < 2
      || !Number.isInteger(this.config.unstableSamplesToReset) || this.config.unstableSamplesToReset < 1
      || !(this.config.rimLostCoverage < this.config.rimFoundCoverage) || this.config.rimFoundCoverage > 1
      || !Number.isInteger(this.config.rimFoundSamples) || this.config.rimFoundSamples < 1
      || !Number.isInteger(this.config.rimLostSamples) || this.config.rimLostSamples < 1) {
      throw new RangeError("Dripper positioning thresholds and persistence values are invalid.");
    }
  }

  confirmPlacement(): DripperPositioningSnapshot {
    if (!this.snapshot.placementConfirmed) {
      this.snapshot = { ...this.snapshot, placementConfirmed: true, placementSource: "manual" };
    }
    return this.getSnapshot();
  }

  /**
   * 鏡頭在對準圈裡看到濾杯口：連續看到幾次就自動算放好了；自動放好的，濾杯移走了就回到對準。
   * 使用者自己按「放好了」的，不會因為看不到杯口被取消。
   */
  observeRim(coverage: number): DripperPositioningSnapshot {
    if (!Number.isFinite(coverage) || coverage < 0 || coverage > 1) throw new RangeError("Rim coverage must be between 0 and 1.");
    const found = coverage >= this.config.rimFoundCoverage, lost = coverage < this.config.rimLostCoverage;
    const rimSeenSamples = found ? this.snapshot.rimSeenSamples + 1 : 0;
    const rimLostSamples = lost ? this.snapshot.rimLostSamples + 1 : 0;
    this.snapshot = { ...this.snapshot, rimCoverage: coverage, rimSeenSamples, rimLostSamples };
    if (!this.snapshot.placementConfirmed && rimSeenSamples >= this.config.rimFoundSamples) {
      this.snapshot = { ...this.snapshot, placementConfirmed: true, placementSource: "rim" };
    } else if (this.snapshot.placementSource === "rim" && rimLostSamples >= this.config.rimLostSamples) {
      this.snapshot = { ...this.initialSnapshot(), rimCoverage: coverage, rimLostSamples };
    }
    return this.getSnapshot();
  }

  observe(timestampMs: number, motionScore: number): DripperPositioningSnapshot {
    if (!Number.isFinite(timestampMs) || timestampMs < 0
      || !Number.isFinite(motionScore) || motionScore < 0 || motionScore > 1) {
      throw new RangeError("Positioning observations require valid timestamps and normalized motion scores.");
    }
    if (!this.snapshot.placementConfirmed || this.snapshot.state === "READY") {
      if (this.snapshot.state === "READY" && motionScore >= this.config.unstableMotionThreshold) {
        const unstableSamples = this.snapshot.unstableSamples + 1;
        if (unstableSamples >= this.config.unstableSamplesToReset) {
          this.snapshot = {
            ...this.snapshot,
            state: "POSITIONING",
            stableSinceMs: null,
            stableSamples: 0,
            unstableSamples: 0,
            lastMotionScore: motionScore,
          };
        } else {
          this.snapshot = { ...this.snapshot, unstableSamples, lastMotionScore: motionScore };
        }
      } else {
        this.snapshot = { ...this.snapshot, unstableSamples: 0, lastMotionScore: motionScore };
      }
      return this.getSnapshot();
    }

    if (motionScore <= this.config.stableMotionThreshold) {
      const stableSinceMs = this.snapshot.stableSinceMs ?? timestampMs;
      const stableSamples = this.snapshot.stableSamples + 1;
      const state = timestampMs - stableSinceMs >= this.config.stableDurationMs
        && stableSamples >= this.config.minimumStableSamples
        ? "READY"
        : "ALIGNED";
      this.snapshot = {
        ...this.snapshot,
        state,
        stableSinceMs,
        stableSamples,
        unstableSamples: 0,
        lastMotionScore: motionScore,
      };
      return this.getSnapshot();
    }

    if (motionScore >= this.config.unstableMotionThreshold) {
      this.snapshot = {
        ...this.snapshot,
        state: "POSITIONING",
        stableSinceMs: null,
        stableSamples: 0,
        unstableSamples: 0,
        lastMotionScore: motionScore,
      };
      return this.getSnapshot();
    }

    this.snapshot = { ...this.snapshot, lastMotionScore: motionScore };
    return this.getSnapshot();
  }

  getSnapshot(): DripperPositioningSnapshot {
    return { ...this.snapshot };
  }

  reset(): DripperPositioningSnapshot {
    this.snapshot = this.initialSnapshot();
    return this.getSnapshot();
  }

  private initialSnapshot(): DripperPositioningSnapshot {
    return {
      state: "POSITIONING",
      placementConfirmed: false,
      stableSinceMs: null,
      stableSamples: 0,
      unstableSamples: 0,
      lastMotionScore: null,
      rimCoverage: null,
      placementSource: null,
      rimSeenSamples: 0,
      rimLostSamples: 0,
    };
  }
}
