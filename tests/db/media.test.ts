/**
 * Sprint 4: Cloudinary request signing and the media URL builder.
 * No network and no account: signatures are checked against Cloudinary's
 * published examples, URLs against their documented formats.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { mediaAssets } from "@/db/schema";
import { configFromEnv, sign, stringToSign } from "@/media/cloudinary";
import { cloudinaryPlayerUrl, cloudinaryUrl, CLOUDINARY_PLAYER_VERSION, MediaError, toImg, toVideo } from "@/data/media";

type Asset = typeof mediaAssets.$inferSelect;
const asset = (over: Partial<Asset>): Asset => ({
  id: "00000000-0000-0000-0000-000000000001", kind: "image", status: "ready", provider: "local", publicId: null,
  providerVersion: null, legacyPath: null, legacyVariants: null, variants: null, fileVersion: 1, mime: null, format: null,
  bytes: null, width: null, height: null, durationS: null, orientation: null, altText: "", isDecorative: false,
  caption: null, credit: null, focalX: null, focalY: null, showsMinor: false, consentRecordedAt: null, consentNote: null,
  checksumSha256: null, posterMediaId: null, uploadedBy: null, createdAt: new Date(0), updatedAt: new Date(0), deletedAt: null,
  previousFiles: null, originalName: null, failureReason: null,
  ...over,
});

describe("Cloudinary signatures", () => {
  // https://cloudinary.com/documentation/authentication_signatures (API secret "abcd")
  it("matches Cloudinary's published examples", () => {
    expect(sign({ timestamp: 1315060510 }, "abcd")).toBe("a21ad0f63beb4de2e5575204b79ab90bffb02c10");
    expect(sign({ eager: "w_400,h_300,c_pad|w_260,h_200,c_crop", public_id: "sample_image", timestamp: 1315060510 }, "abcd"))
      .toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });

  it("sorts by name, skips unsigned and empty params, comma-joins arrays", () => {
    expect(stringToSign({
      timestamp: 5, public_id: "memorica/site/img/a", file: "x", api_key: "k", cloud_name: "c", resource_type: "image",
      overwrite: false, tags: ["memorica", "memorica-legacy-site"], asset_folder: undefined, context: "",
    })).toBe("overwrite=false&public_id=memorica/site/img/a&tags=memorica,memorica-legacy-site&timestamp=5");
  });

  it("also accepts the console's single CLOUDINARY_URL line", () => {
    expect(configFromEnv({ CLOUDINARY_URL: "cloudinary://123456789012345:aB-c_D@my-cloud" }))
      .toEqual({ cloudName: "my-cloud", apiKey: "123456789012345", apiSecret: "aB-c_D" });
    expect(() => configFromEnv({ CLOUDINARY_URL: "https://my-cloud" })).toThrow(/not in the form cloudinary:\/\//);
    expect(() => configFromEnv({ CLOUDINARY_URL: "s3cr3t" })).not.toThrow(/s3cr3t/);
  });

  it("names missing keys without printing any value", () => {
    expect(() => configFromEnv({ CLOUDINARY_CLOUD_NAME: "demo", CLOUDINARY_API_KEY: "s3cr3t-key" }))
      .toThrow("Missing in .env.local: CLOUDINARY_API_SECRET (see .env.example)");
    try {
      configFromEnv({ CLOUDINARY_API_KEY: "s3cr3t-key" });
    } catch (e) {
      expect((e as Error).message).not.toContain("s3cr3t");
    }
  });
});

describe("media URLs", () => {
  const saved = process.env.CLOUDINARY_CLOUD_NAME;
  beforeEach(() => { process.env.CLOUDINARY_CLOUD_NAME = "demo-cloud"; });
  afterEach(() => { if (saved === undefined) delete process.env.CLOUDINARY_CLOUD_NAME; else process.env.CLOUDINARY_CLOUD_NAME = saved; });

  it("delivers uploaded files unchanged (no transformation in the URL)", () => {
    expect(cloudinaryUrl("image", "memorica/site/img/hero/bike", "1766400000", "webp"))
      .toBe("https://res.cloudinary.com/demo-cloud/image/upload/v1766400000/memorica/site/img/hero/bike.webp");
    expect(cloudinaryUrl("video", "memorica/site/video/holud-trailer", "17", "mp4"))
      .toBe("https://res.cloudinary.com/demo-cloud/video/upload/v17/memorica/site/video/holud-trailer.mp4");
  });

  it("builds src and srcset for a Cloudinary image with a larger copy, like the legacy markup", () => {
    const img = toImg(asset({
      provider: "cloudinary", publicId: "memorica/site/img/hero/bike", providerVersion: "11", format: "webp", width: 1800, height: 1200,
      legacyPath: "assets/img/hero/bike.webp", legacyVariants: { "2560": "assets/img/xl/hero-bike.webp" },
      variants: { "2560": { publicId: "memorica/site/img/xl/hero-bike", version: "12", format: "webp" } }, altText: "A bike",
    }), null);
    expect(img).toEqual({
      src: "https://res.cloudinary.com/demo-cloud/image/upload/v11/memorica/site/img/hero/bike.webp",
      srcSet: "https://res.cloudinary.com/demo-cloud/image/upload/v11/memorica/site/img/hero/bike.webp 1800w, "
        + "https://res.cloudinary.com/demo-cloud/image/upload/v12/memorica/site/img/xl/hero-bike.webp 2560w",
      alt: "A bike", width: 1800, height: 1200,
    });
  });

  it("keeps serving legacy files for local assets", () => {
    const img = toImg(asset({ legacyPath: "assets/img/hero/bike.webp", legacyVariants: { "2560": "assets/img/xl/hero-bike.webp" }, width: 1800 }), "");
    expect(img.src).toBe("assets/img/hero/bike.webp");
    expect(img.srcSet).toBe("assets/img/hero/bike.webp 1800w, assets/img/xl/hero-bike.webp 2560w");
    expect(img.alt).toBe("");
  });

  it("gives the lightbox a player URL per provider (Drive keeps the bare id, as legacy)", () => {
    const player = new URL(toVideo(asset({ kind: "video", provider: "cloudinary", publicId: "memorica/site/video/reel-birthday", orientation: "landscape" })).src);
    expect(player.origin + player.pathname).toBe("https://player.cloudinary.com/embed/");
    expect(Object.fromEntries(player.searchParams)).toEqual({
      cloud_name: "demo-cloud", public_id: "memorica/site/video/reel-birthday", vpv: CLOUDINARY_PLAYER_VERSION,
      "player[show_logo]": "false", "player[seek_thumbnails]": "false",
      "player[cloudinary_analytics]": "false", "player[allow_usage_report]": "false",
      "source[source_types][0]": "mp4",
    });
    expect(toVideo(asset({ kind: "external_video", provider: "gdrive", publicId: "1hAe0cXZrOnBTzxBB1WdtTxKM6oco6ZDo", orientation: "portrait" })))
      .toEqual({ src: "1hAe0cXZrOnBTzxBB1WdtTxKM6oco6ZDo", vertical: true });
    expect(toVideo(asset({ kind: "external_video", provider: "youtube", publicId: "dQw4w9WgXcQ" })).src)
      .toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0");
    expect(() => toVideo(asset({ kind: "video", provider: "local", legacyPath: "x.mp4" }))).toThrow(MediaError);
  });

  it("takes the cloud name from CLOUDINARY_URL when CLOUDINARY_CLOUD_NAME isn't set", () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    const saved = process.env.CLOUDINARY_URL;
    process.env.CLOUDINARY_URL = "cloudinary://123:abc@url-cloud";
    try {
      expect(cloudinaryUrl("image", "memorica/site/img/a", "1", "webp")).toBe("https://res.cloudinary.com/url-cloud/image/upload/v1/memorica/site/img/a.webp");
    } finally {
      if (saved === undefined) delete process.env.CLOUDINARY_URL;
      else process.env.CLOUDINARY_URL = saved;
    }
  });

  it("fails the build when a Cloudinary asset is rendered without a cloud name", () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    expect(() => toImg(asset({ provider: "cloudinary", publicId: "memorica/site/img/a", format: "webp" }), null)).toThrow(/CLOUDINARY_CLOUD_NAME is not set/);
    expect(() => cloudinaryPlayerUrl("memorica/site/video/a")).toThrow(MediaError);
  });
});
