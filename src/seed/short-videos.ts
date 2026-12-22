/**
 * The static site's Google Drive videos and where they go (OQ-105, decided
 * 2026-12-22): the short ones to Cloudinary (compressed with
 * scripts/compress-video.sh, uploaded by scripts/cloudinary-upload.ts), the
 * long films to YouTube (unlisted; ids go in media-manifest.json "youtube").
 * Source: the owner's Drive folder "Website pictures & videos".
 */
export type ShortVideo = { driveId: string; slug: string; source: string; sourceBytes: number };

export const SHORT_VIDEOS: ShortVideo[] = [
  { driveId: "1MSWQN6ijAk3I_4yhyaUgVoudhaMbV5_M", slug: "reel-welcome-to-the-wedding", source: "Imroj Weding/Video/copy_7A599847-BA9C-4053-B106-3E73ABC86C17.mov", sourceBytes: 39358048 },
  { driveId: "1hAe0cXZrOnBTzxBB1WdtTxKM6oco6ZDo", slug: "reel-grand-entrance", source: "Imroj Weding/Video/IMG_0428.MOV", sourceBytes: 34616982 },
  { driveId: "1oLJvDJ1t7cR_HYECvhh1Cl8-n2BSpwE-", slug: "reel-birthday", source: "Birthday Picture for Website/Video/reels/Birthday x Memorica (1).mp4", sourceBytes: 106805575 },
  { driveId: "1UtTU_9veQcb8oqOjg-vD-Qc5twYVe7Ie", slug: "reel-moyna-cholat-cholat", source: "Hasib Dream School College 1/Video/Moyna Cholat Cholat Chole Re.mp4", sourceBytes: 252801256 },
  { driveId: "1T1d8h1_qXSla43Ud_G6Bxbq_3ShVIWAj", slug: "wedding-trailer", source: "Imroj Weding/Video/Wedding Trailer.mp4", sourceBytes: 217457810 },
  { driveId: "15HAw9bVOr6lIb6bHJoDZkybvjzrXNOB1", slug: "wedding-trailer-2", source: "Imroj Weding/Video/Wedding Trailer 02.mp4", sourceBytes: 230551798 },
  { driveId: "1xAD9LYMKWvuymPkmqHn3Rsf65HSj0ucV", slug: "holud-trailer", source: "Imroj Weding/Video/Holud Trailer Crection.mp4", sourceBytes: 155634838 },
  { driveId: "1BJ6xAglprW7zOfT1JbHdQc832K9C0C8z", slug: "civic-spark-documentary", source: "Civic Spark/Documentary/Documentry_1.mp4", sourceBytes: 581388970 },
  { driveId: "1qcnHCUgdfEtAvBLg-wMewhAMGfhTrvZh", slug: "hdsc-advertisement", source: "Hasib Dream School College 2/Video/HDSC Advertisement.mp4", sourceBytes: 187126518 },
];

/** Too long for Cloudinary's free plan (100 MB per video): YouTube, unlisted. */
export const LONG_FILMS: { driveId: string; title: string; source: string; sourceBytes: number }[] = [
  { driveId: "1vNzZKcMSbmLP8qFO1UdU4VgPIs3Z_2Nh", title: "The Wedding Film", source: "Imroj Weding/Video/Wedding Movie.mp4", sourceBytes: 1887535081 },
  { driveId: "17YjMGw6IZepjsU1BBkN9JW2LLIYS6mif", title: "The Holud Film", source: "Imroj Weding/Video/Holud Movie.mp4", sourceBytes: 1979349732 },
  { driveId: "1icaBgc8GDTCu3C02PRbN0OEYXWT97hlW", title: "Hasib Dream School & College — Event film", source: "Hasib Dream School College 1/Video/Event Full Video - Trim.mp4", sourceBytes: 746927190 },
  { driveId: "1G0N1Oe48pQnqVD47PE3hBQpfmUBUwgqx", title: "HDSC Documentary", source: "Hasib Dream School College 2/Video/HDSC Documentary.mp4", sourceBytes: 396692892 },
];
