# QST Certificate Manager — Full Setup & Deployment Guide

## What You're Setting Up

| Service | Purpose | Cost |
|---------|---------|------|
| **Firebase Authentication** | Staff login | Free |
| **Firestore** | Certificate + template database | Free (generous limits) |
| **Firebase Storage** | Template images, certificate PNGs | Free |
| **Vercel** | Host the web app (live URL) | Free |

---

## STEP 1 — Create a Firebase Project

1. Go to **https://console.firebase.google.com**
2. Click **"Add project"**
3. Name it something like `qst-certificates`
4. Disable Google Analytics (not needed) → **Create project**

---

## STEP 2 — Enable Firebase Services

### Authentication
1. In the Firebase console, click **Build → Authentication**
2. Click **Get started**
3. Click **Email/Password** → Enable → Save

### Firestore Database
1. Click **Build → Firestore Database**
2. Click **Create database**
3. Choose **Production mode**
4. Select a region close to Nepal (e.g., `asia-south1` for Mumbai)
5. Click **Enable**

### Storage
1. Click **Build → Storage**
2. Click **Get started**
3. Choose **Production mode** → same region → **Done**

---

## STEP 3 — Get Your Firebase Config Keys

1. Click the **gear icon ⚙️** → **Project settings**
2. Scroll to **"Your apps"** → Click **"</>" (Web app)**
3. Register app with any name (e.g., `qst-web`)
4. Copy the `firebaseConfig` object — it looks like:

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "qst-certificates.firebaseapp.com",
  projectId: "qst-certificates",
  storageBucket: "qst-certificates.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

---

## STEP 4 — Add Config to the App

**Option A — For local development:**

1. Copy `.env.local.example` → rename to `.env.local`
2. Fill in each value from your Firebase config:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=qst-certificates.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=qst-certificates
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=qst-certificates.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abc123
```

**Option B — For Vercel deployment (recommended):**

Add these as Environment Variables in Vercel → Project Settings → Environment Variables.

---

## STEP 5 — Deploy Security Rules

In the Firebase console:

1. **Firestore → Rules tab** → paste contents of `firestore.rules` → **Publish**
2. **Storage → Rules tab** → paste contents of `storage.rules` → **Publish**

---

## STEP 6 — Deploy to Vercel (Live URL)

### First time:
1. Push this project to a GitHub repository
2. Go to **https://vercel.com** → Sign in with GitHub
3. Click **"New Project"** → Import your `qst-certificates` repo
4. Vercel auto-detects Next.js — no config needed
5. Under **Environment Variables**, add all 6 `NEXT_PUBLIC_FIREBASE_*` values
6. Click **Deploy**

✅ You'll get a live URL like `https://qst-certificates.vercel.app`

### Future updates:
Just `git push` — Vercel auto-redeploys in ~2 minutes.

---

## STEP 7 — Create Your First Admin Account

1. Open your app's live URL
2. Click **"Create Account"** on the login page
3. Register with your QST email
4. In Firebase Console → **Firestore → users collection**
5. Find your user document → edit `role` field → change to `"admin"`

Now you have full admin access.

---

## STEP 8 — Configure the App

1. Sign in to the app
2. Go to **Settings**
3. Fill in Company Profile (name, email, address)
4. Set Certificate Numbering format (e.g., `QST-{YEAR}-{SEQ:4}`)
5. Set Verification Base URL to your Vercel URL
   - e.g., `https://qst-certificates.vercel.app`
6. Save Changes

---

## STEP 9 — Test the Full Workflow

1. **Create a Template**: Templates → Create Template → design → Save
2. **Import Data**: Import → upload an Excel file with candidate data
3. **Generate**: Generate → select template → select candidates → Generate
4. **Download**: Download individual PDFs or ZIP
5. **Verify**: Go to `/verify` → enter a certificate number → confirm it shows ✅

---

## Daily Workflow for QST Staff

```
Import Excel → Generate Certificates → Download ZIP → Done
```

That's 3 clicks. No technical knowledge needed.

---

## Troubleshooting

| Problem | Solution |
|---------|---------|
| "Missing permissions" on save | Check Firestore Rules are published |
| Template editor blank | Wait for Fabric.js to load (~2s) |
| PDF download fails | Regenerate the certificate (re-render from template) |
| Login not working | Check Authentication is enabled in Firebase |
| QR code on certificate is dead | Update Verification Base URL in Settings |

---

## File Structure Reference

```
/src
  /app
    /dashboard    ← Stats overview
    /templates    ← Template list + editor (Fabric.js)
    /import       ← Excel/CSV upload → Firestore queue
    /generate     ← Queue → bulk PDF generation + ZIP
    /database     ← All certs: search, revoke, export CSV
    /verify       ← Public verification portal
    /settings     ← Company config, numbering, account
    /login        ← Authentication
  /components
    Sidebar.tsx   ← Navigation
    Header.tsx    ← Top bar
    MainLayout.tsx ← Auth guard
  /lib
    firebase.ts   ← Firebase init
    auth-context.tsx ← Auth state
    generator.ts  ← Fabric rendering + PDF + ZIP
```

---

## Free Tier Limits (Firebase)

| Service | Free Limit | ~Equivalent |
|---------|-----------|-------------|
| Firestore reads | 50,000/day | 50,000 certificate views |
| Firestore writes | 20,000/day | 20,000 cert generations |
| Storage | 5 GB | ~50,000 certificate images |
| Auth users | Unlimited | No limit |

Well within limits for QST's usage volume.

---

*Built for QST Training and Consultancy — Kathmandu, Nepal*
