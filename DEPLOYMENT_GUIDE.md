# Arena — Free Deployment & Launch Checklist (MongoDB Ready)

## Cost Overview
- **GitHub (Free):** Host your code repository (`$0`).
- **MongoDB Atlas (Free M0 Tier):** Cloud MongoDB cluster (512 MB storage, `$0/month`).
- **Vercel (Hobby Free Tier):** Hosts the Next.js website & APIs with HTTPS (`$0/month`).
- **PWA Install on Android/iOS (`$0`):** Athletes can install Arena directly from Chrome / Safari once live.
- **Google Play Store (Optional — Paid later):** Google charges a **one-time $25 USD registration fee** only when you open a Google Play Console developer account and publish the Android TWA app in `android-twa/`.

---

## Step 1: Set Up MongoDB Atlas (5 minutes)
1. Create a free M0 cluster on https://www.mongodb.com/atlas.
2. Create a database user and allow network access (`0.0.0.0/0` for Vercel serverless or your specific IPs).
3. Copy your `mongodb+srv://...` connection string.
4. Paste it into `.env.local` for local development (never commit `.env.local`):
   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DB=arena
   ```

---

## Step 2: Push Your Code to GitHub
Inside the `arena` folder (never commit `.env.local`):
```bash
git status
git add .
git commit -m "Remove Supabase and prepare Arena for MongoDB"
git push -u origin main
```

---

## Step 3: Deploy Free on Vercel
1. Go to https://vercel.com and sign in with GitHub.
2. Click **Add New → Project** and select your `Arena` repository.
3. If your repository has the `arena` subfolder inside it, set **Root Directory** to `arena`.
4. Open **Environment Variables** and add:
   - `MONGODB_URI` → your MongoDB Atlas connection string
   - `MONGODB_DB` → `arena`
   - `NEXT_PUBLIC_SITE_URL` → your `https://<project>.vercel.app` URL
5. Click **Deploy**.

---

## Step 4: Verify Your Live App
1. Open `https://<your-vercel-url>/api/health`:
   - Confirm `"status": "ok"` and `"databaseProvider": "mongodb"`.
2. Open `https://<your-vercel-url>/` to explore the Tamil Nadu sports social feed in Demo Mode.
