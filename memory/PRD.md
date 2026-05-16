# SyncKin — PRD

## Vision
A private, verified social media community for neurodivergent people. Calm, accessible, intentionally pressure-free — no follower / following / like counts displayed anywhere. Users can still like, comment, follow, friend, share, and save — silently.

## MVP scope (this iteration)
Deep on: **Onboarding (quiz + signup/waitlist) · For You feed · Groups · Profile**. Events, Projects, Marketplace are stubbed with "Coming Soon" placeholders inside the 5-tab navigation, ready for next iteration.

## Onboarding flow
1. **Landing** — apply CTA.
2. **Quiz** — 30 questions across 7 categories (Social Communication, Attention & Focus, Sensory Processing, Executive Function, Patterns & Routines, Emotional Regulation, Learning & Processing). Scored 0–4 (Never→Always). Threshold: ≥35% in **any** category qualifies.
3a. **Success → Signup** — display name, @username, email, password, optional bio.
3b. **Waitlist** — collect email, framed as capacity, not failure.

## Navigation
Bottom tabs: For You · Groups · Events · Projects · Marketplace.

## For You
TikTok-style vertical scroll. Posts: avatar / username / caption / hashtags / media. Action icons: heart (like), comment, share, bookmark (save). **NO counts** anywhere. Floating "+" creates new post (text / image / video — Cloudinary).

## Groups (Reddit-style)
List with search. Anyone can create a group (name, description, rules). Group detail = about/rules + member composer + post feed (text/image/video).

## Profile
Centered avatar / display name / @username / bio / three centered action buttons (Follow · Friends · Message). Optional fundraiser bar (maroon, with goal/raised + PayPal URL). Optional project progress bar (chartreuse, %). Tabs: Posts · Events · Store · Projects. **No counts anywhere.**

## Design
- Primary: **Chartreuse** #7A9E00 (balanced, not dominant)
- Accent: **Maroon** #8B2222 (sparingly — only fundraiser bars + critical accents)
- Backgrounds: white + soft chartreuse tints (#F9FAF6, #F0F2EA)
- Type: **Montserrat** (400/500/600/700)
- 8pt spacing, pill buttons, calm motion, ≥48pt touch targets

## Auth
JWT-based custom auth. Password hashed with Argon2 (pwdlib). Token = 30-day TTL, stored in Expo SecureStore.

## Integrations
- **Cloudinary** (unsigned upload preset) for image/video posts. Env vars: `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`. Currently NOT configured — text posts work; image/video uploads show a friendly note until creds are added.

## Backend (FastAPI + MongoDB)
- /api/quiz/questions, /api/quiz/score
- /api/auth/signup, /api/auth/login, /api/auth/me (GET/PUT), /api/auth/waitlist
- /api/users/{username} (+ /follow, /friend toggles)
- /api/posts (create), /api/posts/feed, /api/posts/by/{username}, /api/posts/{id}/like, /save, /comments
- /api/groups (CRUD-lite + /join), /api/groups/{id}/posts

## Seed
4 demo users (maya, jordan, sam, aria), 8 posts, 5 groups. Aria has a fundraiser bar. Jordan has a progress bar. All passwords `password123`.
