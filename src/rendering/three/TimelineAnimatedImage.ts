export function timelineAnimatedImageType(source: string): string | undefined {
  if (/^(?:data:image\/gif[;,])|\.gif(?:[?#]|$)/iu.test(source)) return "image/gif";
  if (/^(?:data:image\/apng[;,])|\.apng(?:[?#]|$)/iu.test(source)) return "image/png";
  return undefined;
}

export class TimelineAnimatedImage {
  readonly canvas = document.createElement("canvas");
  private readonly context = this.canvas.getContext("2d")!;
  private frameStart = -1;
  private frameEnd = -1;

  private constructor(
    private readonly decoder: ImageDecoder,
    private readonly frameCount: number,
    private readonly duration: number,
    private readonly repetitions: number,
  ) {}

  static async open(bytes: Readonly<Uint8Array>, type: string): Promise<TimelineAnimatedImage | undefined> {
    if (typeof ImageDecoder !== "function" || !(await ImageDecoder.isTypeSupported(type))) return;
    const decoder = new ImageDecoder({ type, data: Uint8Array.from(bytes), preferAnimation: true });
    let opened = false;
    try {
      await decoder.tracks.ready;
      const track = decoder.tracks.selectedTrack;
      if (!track || track.frameCount < 2) return;
      const count = track.frameCount;
      const { image: last } = await decoder.decode({ frameIndex: count - 1 });
      const duration = TimelineAnimatedImage.end(last);
      last.close();
      const result = new TimelineAnimatedImage(decoder, count, duration, track.repetitionCount);
      opened = true;
      return result;
    } finally {
      if (!opened) decoder.close();
    }
  }

  private static end(frame: VideoFrame): number {
    return (frame.timestamp + Math.max(1, frame.duration ?? 100_000)) / 1_000_000;
  }

  async sample(seconds: number, loop?: boolean): Promise<boolean> {
    const iterations = loop === undefined ? this.repetitions + 1 : loop ? Infinity : 1;
    const at = seconds >= iterations * this.duration ? this.duration - 0.000001 : seconds % this.duration;
    if (at >= this.frameStart && at < this.frameEnd) return false;
    let first = 0;
    let last = this.frameCount - 1;
    while (first <= last) {
      const index = (first + last) >>> 1;
      const { image: frame } = await this.decoder.decode({ frameIndex: index });
      try {
        const start = frame.timestamp / 1_000_000;
        const end = TimelineAnimatedImage.end(frame);
        if (at < start && index > 0) last = index - 1;
        else if (at >= end && index < this.frameCount - 1) first = index + 1;
        else {
          if (this.canvas.width !== frame.displayWidth || this.canvas.height !== frame.displayHeight) {
            this.canvas.width = frame.displayWidth;
            this.canvas.height = frame.displayHeight;
          } else this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
          this.context.drawImage(frame, 0, 0);
          this.frameStart = start;
          this.frameEnd = end;
          return true;
        }
      } finally {
        frame.close();
      }
    }
    return false;
  }

  dispose(): void {
    this.decoder.close();
  }
}
