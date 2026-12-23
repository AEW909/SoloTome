export function imageMarkup(source, className = "") {
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(source || ""))
    return "";
  return '<img class="' + className + '" src="' + source + '" alt="">';
}

export function compactJpeg(canvas) {
  // Images travel with the synced library, so keep each one small.
  let output = canvas.toDataURL("image/jpeg", 0.78);
  if (output.length <= 14500) return output;
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(canvas.width * 0.7));
  small.height = Math.max(1, Math.round(canvas.height * 0.7));
  small.getContext("2d").drawImage(canvas, 0, 0, small.width, small.height);
  output = small.toDataURL("image/jpeg", 0.62);
  return output.length <= 14500 ? output : compactJpeg(small);
}

export async function uploadedArtwork(file, avatar = false) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("Choose a JPEG, PNG or WebP image.");
  if (file.size > 15 * 1024 * 1024) throw Error("Choose an image under 15 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw Error("Could not open that image.");
    });
    const w = avatar
      ? Math.min(image.naturalWidth, image.naturalHeight)
      : image.naturalWidth;
    const h = avatar ? w : image.naturalHeight;
    const scale = Math.min(1, 240 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#102320";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      image,
      (image.naturalWidth - w) / 2,
      (image.naturalHeight - h) / 2,
      w,
      h,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    return compactJpeg(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}
