import { MAX_PHOTOS, MEDIA_LIMIT } from "./post-media";

export type PhotoEdit = {
  rotation: number;
  ratio: "original" | "1:1" | "4:5" | "16:9";
  filter: "original" | "warm" | "vivid" | "mono";
};
export const original: PhotoEdit = { rotation: 0, ratio: "original", filter: "original" };
export type ComposerItem = {
  file: File;
  alt: string;
  photo?: { source: File; edit: PhotoEdit };
  video?: { coverTime: number; subtitles: string };
};

// Reserve an equal share for each slot so adding a slide never recompresses
// earlier edits. Only the normalized copy is retained in the local draft.
export async function renderPhoto(file: File, edit: PhotoEdit): Promise<File> {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  try {
    await image.decode();
    const w = image.naturalWidth, h = image.naturalHeight;
    if (!w || !h || w * h > 50_000_000) throw Error("dimensions");
    const rotated = edit.rotation % 180 !== 0;
    const width = rotated ? h : w, height = rotated ? w : h;
    const ratio = edit.ratio === "original" ? width / height :
      edit.ratio === "1:1" ? 1 : edit.ratio === "4:5" ? 4 / 5 : 16 / 9;
    const cropWidth = Math.min(width, height * ratio);
    const cropHeight = cropWidth / ratio;
    const target = Math.floor(MEDIA_LIMIT / MAX_PHOTOS);
    for (const [edge, quality] of [[1800, .9], [1600, .8], [1280, .72], [960, .62]]) {
      const scale = Math.min(1, edge / Math.max(cropWidth, cropHeight));
      canvas.width = Math.max(1, Math.round(cropWidth * scale));
      canvas.height = Math.max(1, Math.round(cropHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error("canvas");
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(edit.rotation * Math.PI / 180);
      ctx.drawImage(image, -w * scale / 2, -h * scale / 2, w * scale, h * scale);
      if (edit.filter !== "original") {
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = pixels.data;
        for (let i = 0; i < data.length; i += 4) {
          const gray = .2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2];
          if (edit.filter === "mono") data[i] = data[i + 1] = data[i + 2] = gray;
          else if (edit.filter === "warm") {
            data[i] = data[i] * 1.08 + 6;
            data[i + 2] *= .88;
          } else {
            for (let c = i; c < i + 3; c++) data[c] = gray + (data[c] - gray) * 1.35;
          }
        }
        ctx.putImageData(pixels, 0, 0);
      }
      const encode = (type: string) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
      let blob = await encode("image/webp");
      // Older WebKit may return a PNG when WebP encoding isn't available.
      if (blob?.type === "image/png" && blob.size > target) {
        ctx.globalCompositeOperation = "destination-over";
        ctx.resetTransform();
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        blob = await encode("image/jpeg");
      }
      if (blob && blob.size <= target) return new File([blob], `photo.${blob.type.slice(6)}`, { type: blob.type });
    }
    throw Error("size");
  } finally {
    URL.revokeObjectURL(image.src);
    canvas.width = canvas.height = 0;
  }
}

export async function exportClip(file: File, start: number, end: number, progress: (percent: number) => void) {
  const { BlobSource, BufferTarget, Conversion, Input, MP4, WEBM, Mp4OutputFormat, WebMOutputFormat, Output, Quality } =
    await import("mediabunny");
  const mp4 = file.type === "video/mp4";
  const input = new Input({ formats: [mp4 ? MP4 : WEBM], source: new BlobSource(file) });
  try {
    const target = new BufferTarget();
    const output = new Output({ format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(), target });
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(end > start)) throw Error("clip");
    const width = await track.getDisplayWidth(), height = await track.getDisplayHeight();
    const compress = file.size > MEDIA_LIMIT;
    const conversion = await Conversion.init({
      input, output, tracks: "primary", trim: { start, end }, tags: {}, showWarnings: false,
      // Never retain inaccessible frames outside the selected portion.
      copy: { boundaryPolicy: "shrink", boundaryTolerance: .04 },
      video: compress ? {
        ...(width > height ? { width: Math.min(1280, width) } : { height: Math.min(1280, height) }),
        quality: new Quality({ bitrate: Math.max(180000, Math.min(4000000, Math.floor(MEDIA_LIMIT * 6.4 / (end - start)) - 128000)) }),
      } : undefined,
    });
    if (!conversion.isValid || !conversion.utilizedTracks.includes(track) ||
        conversion.discardedTracks.some(item => item.track.isAudioTrack())) throw Error("codec");
    conversion.onProgress = value => progress(Math.round(value * 100));
    await conversion.execute();
    if (!target.buffer || target.buffer.byteLength > MEDIA_LIMIT) throw Error("size");
    return new File([target.buffer], mp4 ? "clip.mp4" : "clip.webm", { type: file.type });
  } finally {
    input.dispose();
  }
}

export function uploadPost(post: string, items: ComposerItem[], progress: (percent: number) => void) {
  return new Promise<{ approved: boolean }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/posts");
    xhr.responseType = "json";
    xhr.timeout = 120000;
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) progress(Math.round(event.loaded * 100 / event.total));
    };
    xhr.onerror = xhr.onabort = xhr.ontimeout = () => reject(Error("network"));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response?.ok) {
        resolve({ approved: Boolean(xhr.response.data?.approved) });
      } else reject(Object.assign(Error(xhr.response?.error ?? ""), { status: xhr.status }));
    };
    if (items.length) {
      const form = new FormData();
      form.set("post", post);
      for (const item of items) form.append("file", item.file);
      xhr.send(form);
    } else {
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.send(post);
    }
  });
}
