# Memorica: database entity diagram

Source of truth: [src/db/schema.ts](../src/db/schema.ts) (content) and [src/db/auth-schema.ts](../src/db/auth-schema.ts) (admin auth). Migrations are in [drizzle/](../drizzle), with hand-written down files in [drizzle/down/](../drizzle/down).

Tables marked **(P)** are publishable: they carry `status`, `pending`, `version`, `sort_order`, `published_at`, `deleted_at`, `created_at/by` and `updated_at/by`.

```mermaid
erDiagram
  media_assets ||--o| media_assets : "poster"
  categories ||--o{ sub_events : has
  categories ||--o{ category_services : lists
  categories ||--o{ events : groups
  sub_events |o--o{ events : "optional type"
  events ||--o{ event_media : has
  media_assets ||--o{ event_media : "placed in"
  categories |o--o{ home_items : "chapter cards"
  categories ||--o{ journey_entries : "first/next moves"
  events |o--o{ journey_entries : "story of"
  events |o--o{ gallery_items : "from event"
  media_assets ||--o{ gallery_items : "photo / video"
  media_assets |o--o{ categories : "chapter images"
  media_assets |o--o{ sub_events : "drawer image"
  media_assets |o--o{ home_items : image
  media_assets |o--o{ services : "hover preview"
  media_assets |o--o{ testimonials : image
  media_assets |o--o{ content_items : image
  media_assets ||--o{ media_slots : "template image"
  admin_users ||--o{ admin_sessions : has
  admin_users ||--o{ admin_accounts : "password login"
  admin_users ||--o{ admin_two_factors : TOTP

  media_assets {
    uuid id PK
    enum kind "image | video | external_video"
    enum status "processing | ready | failed | trashed"
    enum provider "local | cloudinary | gdrive | youtube | vimeo"
    text public_id "Cloudinary id or external video id"
    text legacy_path UK "file in legacy/"
    jsonb legacy_variants "e.g. 2560 -> xl file"
    int width
    int height
    text alt_text "max 150"
    bool is_decorative
    bool shows_minor
    timestamptz consent_recorded_at
  }
  categories {
    int id PK
    text key UK "wedding (anchor)"
    text type UK "contact form option"
    text piece_glyph
    text accent_hex
    uuid media_id FK
  }
  sub_events {
    int id PK
    int category_id FK
    text name "unique per chapter"
    text_array points
  }
  category_services {
    int id PK
    int category_id FK
    text name
  }
  events {
    int id PK "(P)"
    text slug UK
    int category_id FK
    text title "3 to 120 chars"
    text summary "max 300"
    uuid cover_media_id FK
    text seo_description "max 160"
  }
  event_media {
    int event_id PK
    uuid media_id PK
    enum placement PK "gallery | hero"
  }
  gallery_items {
    int id PK "(P)"
    enum tab "photos | reels | videos"
    uuid media_id FK
    uuid poster_media_id FK
    text_array filter_tags
  }
  home_items {
    int id PK "(P)"
    enum section "hero_slide | highlight | chapter_card | chapter_card_mini"
    int category_id FK
    uuid media_id FK
  }
  services {
    int id PK "(P)"
    enum group "social | events"
    text_array points
    uuid preview_media_id FK
  }
  journey_entries {
    int id PK "(P)"
    enum kind "first_move | next_move"
    int category_id FK
    int event_id FK
  }
  testimonials {
    int id PK "(P)"
    text quote
    text poem "optional verse"
    text lang
  }
  faqs {
    int id PK "(P)"
  }
  team_members {
    int id PK "(P)"
    bool is_lead
  }
  content_items {
    int id PK "(P)"
    text collection "home.reasons, about.values, ..."
    jsonb data "validated per collection"
  }
  media_slots {
    text key PK "(P) e.g. about.hero"
    uuid media_id FK
  }
  site_settings {
    text key PK "contact, footer, page_meta, seed"
    jsonb value
  }
  contact_submissions {
    uuid id PK
    text email
    text event_type
    enum status "new | read | archived | spam"
    text ip_hash "never the raw IP"
  }
  revisions {
    bigint id PK
    text entity_type
    text entity_id
    jsonb data "snapshot"
    uuid_array media_ids "for safe media delete"
  }
  audit_log {
    bigint id PK "append-only (trigger)"
    text actor_user_id "no FK: outlives users"
    text action
  }
  redirects {
    int id PK
    text from_path UK
    smallint code "301 | 308 | 410"
  }
  admin_users {
    text id PK
    text email UK
    text role "owner | editor"
    text status "active | disabled"
    bool two_factor_enabled
  }
  admin_sessions {
    text id PK
    text token UK
    timestamptz expires_at
  }
  admin_accounts {
    text id PK
    text password "hash"
  }
  admin_two_factors {
    text id PK
    text secret
  }
```

`admin_verifications` (password-reset tokens) and `admin_rate_limits` (login throttling) have no relations and are left out of the diagram.

## How publishing works

- **Live values live in typed columns.** Public pages read only rows with `status = 'published'`.
- **Editing a published row** writes the new values to `pending` (jsonb, the same shape as the edit form). The live page doesn't change until the row is published again (BR-102). Publishing copies `pending` into the columns and clears it.
- **Child rows** (`sub_events`, `category_services`, `event_media`) are edited and versioned with their parent.
- **Every save and publish** appends a snapshot to `revisions`, including the media ids it uses. Safe media delete (BR-105) checks the typed foreign keys, which are `ON DELETE RESTRICT`, *and* `revisions.media_ids`.
- **Image alt text per placement:** each placement has its own `alt` column. NULL means "use the asset's alt text"; `''` means decorative. The static site uses different alt text for the same file in different places, so this keeps the output identical.
