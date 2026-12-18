// Client-side WebP thumbnails only. Keep the original file on the user's device.
const prefix = "data:image/webp;base64,";
const maxChars = 108 * 1024 * 4 / 3;
const length = src => src ? src.length - prefix.length : 0;

export async function thumbnail(file, limit = maxChars, edge = 1600) {
  if (typeof file === "string") {
    if (!file.startsWith(prefix)) throw new Error("保存した写真を確認してください。");
    file = new Blob([Uint8Array.from(atob(file.slice(prefix.length)), c => c.charCodeAt(0))], {type:"image/webp"});
  }
  if (!["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("JPEG・PNG・WebPの写真を選んでください。");
  const photo = await createImageBitmap(file);
  try {
    const surface = document.createElement("canvas");
    const context = surface.getContext("2d");
    const longest = Math.max(photo.width, photo.height);
    for (let size = Math.min(longest, edge); size >= Math.min(longest, 96); size *= .8) {
      surface.width = Math.max(1, Math.round(photo.width * size / longest));
      surface.height = Math.max(1, Math.round(photo.height * size / longest));
      context.drawImage(photo, 0, 0, surface.width, surface.height);
      for (const quality of [.85, .68, .5]) {
        const url = surface.toDataURL("image/webp", quality);
        if (!url.startsWith(prefix)) throw new Error("このブラウザでは写真を変換できません。");
        if (length(url) <= limit) return url;
      }
    }
    throw new Error("写真が収まりません。写真の枚数を減らすか、表紙の素材を変更してください。");
  } finally {
    photo.close();
  }
}

// First fit the upload limit. If the complete page needs more space the
// renderer reports the precise excess, without saving an incomplete version.
export async function fitPhotos(style, excess = 0) {
  const images = style.itemImages || [];
  const count = images.filter(Boolean).length;
  const total = images.reduce((sum, src) => sum + length(src), length(style.image));
  const budget = Math.min(maxChars, total - excess);
  if (total <= budget) return false;
  if (budget <= 0) throw new Error("写真の余地がありません。表紙の素材を「抽象図案」に変更するか、文章を短くしてください。");
  const main = count ? Math.floor(budget * .56) : budget;
  if (main < length(style.image)) style.image = await thumbnail(style.image, main);
  let left = budget - length(style.image);
  const slots = images.map((src,i) => i).filter(i => images[i]).sort((a,b) => length(images[a])-length(images[b]));
  for (const [n, i] of slots.entries()) {
    const each = Math.floor(left / (count - n));
    if (length(images[i]) > each) images[i] = await thumbnail(images[i], each);
    left -= length(images[i]);
  }
  return true;
}
