# Prevora — Connect. Create. Explore.

Prevora is an Instagram-style creative social platform built with React 19, TypeScript, Vite, Tailwind CSS v4, and Firebase (Auth, Cloud Firestore, and Firebase Storage).

## Features

- **Authentication**: Email/password sign-up & login, Google sign-in, email verification gate, password recovery, and unique `@username` onboarding.
- **Stories Strip & Viewer**: Unseen gradient-ring stories (`#7C3AED → #EC4899 → #F97316`), seen grey rings, full-screen 5s auto-advancing viewer, tap left/right or arrow keys to navigate, hold to pause.
- **Feed & Quick Orbit**: Following + own posts, live mood tags, `#DailyPrompt`, double-tap heart burst, multi-reaction sparks, live comments, private Collections bookmarks, and floating back-to-top + pull-to-refresh feel.
- **Explore & Search**: High-contrast For You / People / Moods / Prompts tabs, mood filters, varied-height masonry grid, and instant search across creators, captions, and `#hashtags`.
- **Profiles & Orbit**: Custom cover gradients or uploads, avatar upload with client-side compression, Orbit follower ring, private Collections, and Dark / Light / Auto themes.
- **Sample Content Toggle**: 18 curated creators, 72 sample posts (12 per mood), and 10 stories kept purely client-side and toggleable in Settings (`Show sample content`).

---

## Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Create `.env` from `.env.example`**
   ```bash
   cp .env.example .env
   ```
   Fill in your Firebase Web App credentials (`VITE_FIREBASE_*`).
3. **Start the dev server**
   ```bash
   npm run dev
   ```
4. **Verify production build locally**
   ```bash
   npm run build && npm run preview
   ```

---

## Deploy to Vercel (Step-by-Step)

### 1. Push your code to GitHub
```bash
git init
git add .
git commit -m "Initial Prevora release"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 2. Import into Vercel
1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Confirm the build settings (auto-detected via `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Node.js Version**: `18.x` or `20.x`

### 3. Add Environment Variables in Vercel
In **Project Settings → Environment Variables**, add the following keys for Production, Preview, and Development:

| Variable | Description |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase Web API Key |
| `VITE_FIREBASE_AUTH_DOMAIN` | e.g. `your-project.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Firebase Project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | e.g. `your-project.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Cloud Messaging Sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase Web App ID |
| `VITE_FIREBASE_DATABASE_ID` | *(Optional)* Named Firestore DB ID, or leave `(default)` |

### 4. Deploy
Click **Deploy**. Vercel builds `dist/` and applies the SPA rewrite in `vercel.json` so direct visits to `/explore`, `/profile/:uid`, `/notifications`, and `/settings` serve `index.html` cleanly with zero 404s.

### 5. Configure Firebase Console
1. **Authorized Domains (Required for Google Sign-In & Auth redirects)**:
   - Open **Firebase Console → Authentication → Settings → Authorized domains**.
   - Add your production domain (`your-app.vercel.app`) and any custom domain.
2. **Firestore Security Rules & Indexes**:
   - Deploy `firestore.rules` (`firebase deploy --only firestore:rules`) or paste `firestore.rules` into **Firestore Database → Rules**.
   - Deploy `firestore.indexes.json` (`firebase deploy --only firestore:indexes`) so feed and explore queries (`posts` ordered by `createdAt`, `authorId + createdAt`, `notifications` ordered by `createdAt`) run without missing-index errors.
3. **Storage Rules**:
   - Ensure Firebase Storage allows authenticated uploads to `posts/{uid}/*` and `avatars/{uid}/*` and public/authenticated reads.

### 6. Post-Deploy Verification Checklist
- [ ] Hard reload `https://your-app.vercel.app/explore` and `/settings` → zero 404s.
- [ ] Google Sign-In & Email/Password Sign-Up work cleanly.
- [ ] Home feed loads Stories strip, sample posts, and `"Follow people to personalise your feed"` banner for new accounts.
- [ ] Explore active `"For You"` pill text is crisp in both Dark and Light themes.
- [ ] Double-tap like heart burst, comment creation, bookmark saving, and image upload succeed.
- [ ] Console has zero uncaught errors or permission warnings.
