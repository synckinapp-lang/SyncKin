# SyncKin — PRD

## Vision
A private, verified social media community for neurodivergent people. Calm, accessible, intentionally pressure-free — no follower / following / like counts displayed anywhere. Users can still like, comment, follow, friend, share, and save — silently.

## Modules
- **Onboarding**: Landing → 30-question quiz across 7 categories (≥35% in any qualifies) → success + signup OR waitlist.
- **For You** (TikTok-style vertical feed): text/photo/video posts. Silent like/comment/share/save. Floating "+" creates new post.
- **Groups** (Reddit-style): create with name/description/rules. Group detail with composer + post feed.
- **Profile**: Centered avatar/name/@username/bio + 3 silent action buttons (Follow/Friends/Message). Optional **maroon fundraiser bar** (PayPal-linked) and optional **chartreuse progress bar**. Tabs: Posts · Events · Store · Projects.
- **Marketplace** ✅ NEW
  - Storefront per user (unique): name, banner image, bio, PayPal URL.
  - Product listings per store: title, description, price (USD), up to 8 photos.
  - Marketplace tab lists all stores with banner/owner/bio/listing count + search.
  - "Open your own storefront" CTA for users without a store; "Your Store" shortcut for owners.
  - Product detail: photo carousel, title, price (chartreuse), description, store row, **maroon "Pay $X.XX with PayPal" CTA** that opens an external paypal.me URL (appends amount automatically).
  - Profile Store tab: shows the user's store card + product grid (or "Open my store" CTA for self when none).
  - **No in-app payments**. All transactions external via PayPal.
- **Events** / **Projects**: still "Coming Soon" placeholders.

## Design tokens
- Primary chartreuse `#7A9E00` (balanced)
- Accent maroon `#8B2222` (sparingly — fundraiser bars, PayPal buy button)
- Backgrounds: white + soft chartreuse tints
- Font: Montserrat 400/500/600/700
- Touch targets ≥ 44pt, pill buttons, gentle motion.

## Auth
JWT custom auth (pwdlib argon2). Token in Expo SecureStore. 30-day TTL.

## Integrations
- **Cloudinary** (unsigned): `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=dozbfhxlv`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET=rfu6rpod`. Used for post media, store banners, product photos.
- **PayPal**: external paypal.me redirect via Linking.openURL.

## Backend (FastAPI + MongoDB)
Routes (prefix `/api`):
- `quiz/questions`, `quiz/score`
- `auth/signup`, `auth/login`, `auth/me` (GET/PUT), `auth/waitlist`
- `users/{u}`, `users/{u}/follow`, `users/{u}/friend`
- `posts` (POST/feed), `posts/by/{u}`, `posts/{id}/like|save|comments`
- `groups` (list/create), `groups/{id}` (+ `/join`, `/posts`)
- `stores` (list/create), `stores/mine`, `stores/by-user/{u}`, `stores/{id}` (GET/PUT), `stores/{id}/products` (list/POST)
- `products/{id}` (GET/PUT/DELETE)

## Seed
- 4 users (maya, jordan, sam, aria) — all `password123`. Aria has fundraiser bar. Jordan has progress bar.
- 8 demo posts, 5 groups.
- 3 stores: Aria's Words, Sam's Sensory Lab, Jordan Builds — 7 products, each linked to a paypal.me/{owner}.

## Tests
- 41 backend pytest tests pass (16 marketplace-specific).
- Frontend manually verified on web + previewable in Expo Go.
