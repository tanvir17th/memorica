import { relations } from "drizzle-orm";
import {
  adminSessions,
  admins,
  eventCards,
  eventCategories,
  eventMedia,
  galleryItems,
  inquiries,
  mediaAssets,
  pageSeo,
} from "./schema";

export const adminsRelations = relations(admins, ({ many }) => ({
  sessions: many(adminSessions),
}));

export const adminSessionsRelations = relations(adminSessions, ({ one }) => ({
  admin: one(admins, { fields: [adminSessions.adminId], references: [admins.id] }),
}));

export const eventCategoriesRelations = relations(eventCategories, ({ one, many }) => ({
  cover: one(mediaAssets, { fields: [eventCategories.coverAssetId], references: [mediaAssets.id] }),
  events: many(eventCards),
  galleryItems: many(galleryItems),
  seo: one(pageSeo),
}));

export const eventCardsRelations = relations(eventCards, ({ one, many }) => ({
  category: one(eventCategories, { fields: [eventCards.categoryId], references: [eventCategories.id] }),
  cover: one(mediaAssets, { fields: [eventCards.coverAssetId], references: [mediaAssets.id] }),
  media: many(eventMedia),
  galleryItems: many(galleryItems),
  seo: one(pageSeo),
}));

export const eventMediaRelations = relations(eventMedia, ({ one }) => ({
  event: one(eventCards, { fields: [eventMedia.eventCardId], references: [eventCards.id] }),
  asset: one(mediaAssets, { fields: [eventMedia.assetId], references: [mediaAssets.id] }),
}));

export const galleryItemsRelations = relations(galleryItems, ({ one }) => ({
  asset: one(mediaAssets, { fields: [galleryItems.assetId], references: [mediaAssets.id] }),
  category: one(eventCategories, { fields: [galleryItems.categoryId], references: [eventCategories.id] }),
  event: one(eventCards, { fields: [galleryItems.eventCardId], references: [eventCards.id] }),
}));

export const pageSeoRelations = relations(pageSeo, ({ one }) => ({
  event: one(eventCards, { fields: [pageSeo.eventCardId], references: [eventCards.id] }),
  category: one(eventCategories, { fields: [pageSeo.categoryId], references: [eventCategories.id] }),
  ogImage: one(mediaAssets, { fields: [pageSeo.ogImageAssetId], references: [mediaAssets.id] }),
}));

export const inquiriesRelations = relations(inquiries, ({ one }) => ({
  category: one(eventCategories, { fields: [inquiries.categoryId], references: [eventCategories.id] }),
}));
