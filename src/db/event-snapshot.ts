/**
 * Everything a published event page shows, as one JSON document (F-2). Stored in
 * event_drafts (pending changes) and event_revisions (history). Bump `v` and add a
 * migration in parseEventSnapshot() if the shape ever changes.
 */
export interface EventSnapshotV1 {
  v: 1;
  event: {
    title: string;
    slug: string;
    categoryId: string;
    summary: string | null;
    content: string | null;
    eventDate: string | null;
    location: string | null;
    coverAssetId: string | null;
    isWeddingSpotlight: boolean;
  };
  media: { assetId: string; caption: string | null; altText: string | null }[];
  seo: {
    metaTitle: string | null;
    metaDescription: string | null;
    focusKeywords: string | null;
    canonicalUrl: string | null;
    ogTitle: string | null;
    ogDescription: string | null;
    ogImageAssetId: string | null;
    noIndex: boolean;
  } | null;
}

export type EventSnapshot = EventSnapshotV1;
