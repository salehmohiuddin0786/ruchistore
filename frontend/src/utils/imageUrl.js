/**
 * Resolves product/category/shop image URLs safely across local uploads and external URLs.
 * Relative `/uploads/...` paths are proxied by Next.js `next.config.mjs` rewrites to the backend.
 */
export const FALLBACK_PRODUCT_IMAGE = "/placeholder-product.svg";

export function resolveImageUrl(src, categoryImage = null) {
  if (typeof src === "string" && src.trim()) {
    const clean = src.trim();
    if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("data:") || clean.startsWith("blob:")) {
      return clean;
    }
    if (clean.startsWith("/")) {
      return clean;
    }
    if (clean.startsWith("uploads/")) {
      return `/${clean}`;
    }
    return `/uploads/products/${clean}`;
  }

  if (typeof categoryImage === "string" && categoryImage.trim()) {
    return categoryImage.trim();
  }

  return FALLBACK_PRODUCT_IMAGE;
}
