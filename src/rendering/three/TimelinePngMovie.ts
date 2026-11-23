interface Atom {
  readonly kind: string;
  readonly start: number;
  readonly end: number;
}

function* atoms(view: DataView, start: number, end: number): IterableIterator<Atom> {
  for (let offset = start; offset + 8 <= end;) {
    const kind = String.fromCharCode(...new Uint8Array(view.buffer, view.byteOffset + offset + 4, 4));
    const size32 = view.getUint32(offset);
    const header = size32 === 1 ? 16 : 8;
    if (offset + header > end) return;
    const size = size32 === 1 ? Number(view.getBigUint64(offset + 8)) : size32 || end - offset;
    if (size < header || size > end - offset) return;
    yield { kind, start: offset + header, end: offset + size };
    offset += size;
  }
}

function atom(view: DataView, parent: Atom, kind: string): Atom | undefined {
  for (const entry of atoms(view, parent.start, parent.end)) if (entry.kind === kind) return entry;
}

function table(view: DataView, entry: Atom | undefined, fieldsPerRow: number, header = 8): number | undefined {
  if (!entry || entry.end - entry.start < header) return;
  const count = view.getUint32(entry.start + header - 4);
  if (count * 4 * fieldsPerRow > entry.end - entry.start - header) return;
  return count;
}

function readPngSamples(view: DataView, media: Atom) {
  const header = atom(view, media, "mdhd");
  const info = atom(view, media, "minf");
  const samples = info && atom(view, info, "stbl");
  const description = samples && atom(view, samples, "stsd");
  if (
    !header ||
    header.end - header.start < 16 ||
    !samples ||
    !description ||
    description.end - description.start < 16 ||
    view.getUint32(description.start + 4) !== 1 ||
    view.getUint32(description.start + 12) !== 0x706e6720
  )
    return;
  const timeScaleOffset = header.start + (view.getUint8(header.start) === 1 ? 20 : 12);
  if (timeScaleOffset + 4 > header.end) return;
  const scale = view.getUint32(timeScaleOffset);
  if (!scale) return;
  const sizes = atom(view, samples, "stsz");
  if (!sizes || sizes.end - sizes.start < 12) return;
  const uniformSize = view.getUint32(sizes.start + 4);
  const count = table(view, sizes, uniformSize ? 0 : 1, 12);
  if (!count || count > view.byteLength / 45) return;
  const timing = atom(view, samples, "stts");
  const timingCount = table(view, timing, 2);
  const mapping = atom(view, samples, "stsc");
  const mappingCount = table(view, mapping, 3);
  const chunkOffsets = atom(view, samples, "stco") ?? atom(view, samples, "co64");
  const chunkFields = chunkOffsets?.kind === "co64" ? 2 : 1;
  const chunks = table(view, chunkOffsets, chunkFields);
  if (!timing || !timingCount || !mapping || !mappingCount || !chunkOffsets || !chunks) return;
  const startTimes = new Float64Array(count + 1);
  let index = 0;
  for (let row = 0; row < timingCount; row++) {
    const offset = timing.start + 8 + row * 8;
    const frames = view.getUint32(offset);
    const delta = view.getUint32(offset + 4) / scale;
    if (!delta || frames > count - index) return;
    for (let remaining = frames; remaining > 0; remaining--, index++)
      startTimes[index + 1] = startTimes[index]! + delta;
  }
  if (index !== count || view.getUint32(mapping.start + 8) !== 1) return;
  const offsets = new Float64Array(count);
  const lengths = new Uint32Array(count);
  let mappingRow = 0;
  index = 0;
  for (let chunk = 0; chunk < chunks; chunk++) {
    if (mappingRow + 1 < mappingCount && view.getUint32(mapping.start + 8 + (mappingRow + 1) * 12) === chunk + 1)
      mappingRow++;
    const descriptionIndex = view.getUint32(mapping.start + 16 + mappingRow * 12);
    const frames = view.getUint32(mapping.start + 12 + mappingRow * 12);
    if (descriptionIndex !== 1 || frames > count - index) return;
    const location = chunkOffsets.start + 8 + chunk * chunkFields * 4;
    let source = chunkFields === 2 ? Number(view.getBigUint64(location)) : view.getUint32(location);
    for (let remaining = frames; remaining > 0; remaining--, index++) {
      const size = uniformSize || view.getUint32(sizes.start + 12 + index * 4);
      if (size < 8 || source > view.byteLength - size) return;
      offsets[index] = source;
      lengths[index] = size;
      source += size;
    }
  }
  return index === count ? { offsets, lengths, startTimes } : undefined;
}

export class TimelinePngMovie {
  readonly canvas = document.createElement("canvas");
  private readonly context = this.canvas.getContext("2d")!;
  private index = -1;
  private disposed = false;

  private constructor(
    private readonly bytes: Readonly<Uint8Array>,
    private readonly samples: NonNullable<ReturnType<typeof readPngSamples>>,
  ) {}

  static open(bytes: Readonly<Uint8Array>): TimelinePngMovie | undefined {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const movie = atom(view, { kind: "", start: 0, end: bytes.byteLength }, "moov");
    if (!movie) return;
    for (const track of atoms(view, movie.start, movie.end)) {
      if (track.kind !== "trak") continue;
      const media = atom(view, track, "mdia");
      const samples = media && readPngSamples(view, media);
      if (samples) return new TimelinePngMovie(bytes, samples);
    }
  }

  async sample(seconds: number, loop = false): Promise<boolean> {
    const { offsets, lengths, startTimes } = this.samples;
    const duration = startTimes[offsets.length]!;
    const time = loop ? seconds % duration : Math.min(seconds, duration);
    let low = 0;
    let high = offsets.length;
    while (low + 1 < high) {
      const mid = (low + high) >>> 1;
      if (startTimes[mid]! <= time) low = mid;
      else high = mid;
    }
    if (low === this.index || this.disposed) return false;
    const start = offsets[low]!;
    const data = Uint8Array.from(this.bytes.subarray(start, start + lengths[low]!));
    const bitmap = await createImageBitmap(new Blob([data], { type: "image/png" }));
    try {
      if (this.disposed) return false;
      if (this.canvas.width !== bitmap.width || this.canvas.height !== bitmap.height) {
        this.canvas.width = bitmap.width;
        this.canvas.height = bitmap.height;
      } else this.context.clearRect(0, 0, bitmap.width, bitmap.height);
      this.context.drawImage(bitmap, 0, 0);
      this.index = low;
      return true;
    } finally {
      bitmap.close();
    }
  }

  dispose(): void {
    this.disposed = true;
  }
}
