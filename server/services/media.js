import { randomUUID } from "node:crypto";
import { HttpError } from "../utils/http-error.js";
import { transaction, one } from "../utils/database.js";

function imageType(bytes) {
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return { mime: "image/png", extension: "png" };
  if (
    bytes.length >= 3 &&
    bytes[0] === 255 &&
    bytes[1] === 216 &&
    bytes[2] === 255
  )
    return { mime: "image/jpeg", extension: "jpg" };
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  )
    return { mime: "image/webp", extension: "webp" };
  return null;
}
export function media(services) {
  return {
    async upload(userId, bookId, bytes, mime) {
      const book = await one(
        services.database(),
        "SELECT id,moderation_status FROM public.products WHERE id=$1 AND seller_id=$2",
        [bookId, userId],
      );
      if (book.moderation_status === "archived")
        throw new HttpError(
          409,
          "LISTING_ARCHIVED",
          "Archived books cannot be edited.",
        );
      if (!Buffer.isBuffer(bytes) || bytes.length > 5242880)
        throw new HttpError(
          415,
          "UNSUPPORTED_IMAGE",
          "Upload a JPEG, PNG or WebP image no larger than 5 MB.",
        );
      const type = imageType(bytes);
      if (!type || type.mime !== mime)
        throw new HttpError(
          415,
          "UNSUPPORTED_IMAGE",
          "The image contents do not match a supported image type.",
        );
      const path = `${userId}/${book.id}/${randomUUID()}.${type.extension}`,
        bucket = services.admin().storage.from("product-images");
      const uploaded = await bucket.upload(path, bytes, {
        contentType: type.mime,
        upsert: false,
        cacheControl: "3600",
      });
      if (uploaded.error)
        throw new HttpError(
          503,
          "IMAGE_UPLOAD_FAILED",
          "The image could not be uploaded.",
        );
      const url = bucket.getPublicUrl(path).data?.publicUrl;
      try {
        if (!url?.startsWith("https://"))
          throw new Error("Invalid public image URL");
        await transaction(services.database(), async (client) => {
          const current = await one(
            client,
            "SELECT image_path,moderation_status FROM public.products WHERE id=$1 AND seller_id=$2 FOR UPDATE",
            [book.id, userId],
          );
          if (current.moderation_status === "archived")
            throw new HttpError(
              409,
              "LISTING_ARCHIVED",
              "Archived books cannot be edited.",
            );
          await client.query(
            `UPDATE public.products SET image_url=$2,image_path=$3,updated_at=now(),
          moderation_status=CASE WHEN moderation_status IN ('published','pending_review') THEN 'draft' ELSE moderation_status END WHERE id=$1`,
            [book.id, url, path],
          );
          if (current.image_path)
            await client.query(
              "INSERT INTO public.storage_cleanup(path) VALUES($1) ON CONFLICT(path) DO NOTHING",
              [current.image_path],
            );
        });
      } catch (error) {
        let removed = false;
        try {
          removed = !(await bucket.remove([path])).error;
        } catch {}
        if (!removed)
          try {
            await services.query(
              "INSERT INTO public.storage_cleanup(path) VALUES($1) ON CONFLICT(path) DO NOTHING",
              [path],
            );
          } catch {
            console.error(
              `Storage cleanup required for product-images/${path}`,
            );
          }
        throw error;
      }
      return { id: book.id, image_url: url };
    },
  };
}
