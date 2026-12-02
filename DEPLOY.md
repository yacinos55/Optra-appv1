# Deploying OPTRA (no experience needed)

You will put the **backend** on Render (free) and the **frontend** on Vercel (free). Plan for about 30 minutes. Button names on these sites change occasionally; if one is worded slightly differently, pick the closest match.

Keep a scratch note open. You will copy two web addresses (URLs) along the way:
- **Backend URL** (from Render), looks like `https://optra-backend-abcd.onrender.com`
- **Frontend URL** (from Vercel), looks like `https://optra-app-xyz.vercel.app`

---

## Step 0: Put the code on GitHub (both sites deploy from GitHub)

1. Unzip `optra-app.zip`. Open the folder; you should see `backend`, `frontend`, `render.yaml`, `DEPLOY.md`, `README.md`.
2. Go to https://github.com/signup and create a free account (skip if you have one).
3. Click the **+** at the top right, then **New repository**. Name it `optra-app`. Leave everything else as is (do **not** tick "Add a README"). Click **Create repository**.
4. On the empty repo page, click the **uploading an existing file** link.
5. Open the unzipped folder on your computer, select **everything inside it** (`backend`, `frontend`, and the three files), and drag it into the browser window. Important: the repo's top level must show `backend` and `frontend` directly, not a single `optra-app` folder.
6. Wait for the upload to finish, then click **Commit changes**.

If GitHub refuses the upload (it allows about 100 files at a time), upload `backend` first, commit, then **Add file > Upload files** and upload `frontend` plus the other files.

---

## Step 1: Deploy the backend on Render

1. Go to https://render.com and click **Get Started**. Sign up with **GitHub** (easiest, since it links your repos).
2. On the Render dashboard click **New +**, then **Web Service**.
3. Choose **Build and deploy from a Git repository**, click **Next**, and select `optra-app`. If it is not listed, click **Configure account** and give Render access to that repository.
4. Fill in the form with exactly these values:

   | Setting | Value |
   |---|---|
   | Name | `optra-backend` |
   | Language / Runtime | `Python 3` |
   | Branch | `main` |
   | **Root Directory** | `backend` |
   | **Build Command** | `pip install -r requirements.txt` |
   | **Start Command** | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
   | Instance Type | `Free` |

   (Root Directory may be under an **Advanced** section.)
5. **Environment variables:** find the **Environment Variables** section on the same form (afterwards it lives under your service's **Environment** tab). Click **Add Environment Variable**:
   - Key: `PYTHON_VERSION`  Value: `3.12.8`

   This keeps Render on a Python version the optimization library supports. You will add a second variable, `CORS_ORIGINS`, in Step 4.
6. Click **Create Web Service**. Render now builds it. Open the **Logs** tab. The first build takes roughly 3 to 8 minutes. It is finished when you see the service marked **Live** and a log line like `Application startup complete`.

*Shortcut:* the repo also contains `render.yaml`; **New + > Blueprint** can apply the same settings automatically.

---

## Step 2: Get the live backend URL

1. At the top of your service page on Render, under its name, is the address ending in `.onrender.com`. Click the copy icon and paste it into your scratch note.
2. Check it works: open `YOUR-BACKEND-URL/api/health` in a new tab. You should see:
   `{"status":"ok","service":"optra","modules":["optimize","analytics"]}`
   (The free server sleeps when idle, so the first load can take about a minute.)

---

## Step 3: Deploy the frontend on Vercel

1. Go to https://vercel.com/signup, choose the free **Hobby** plan, and **Continue with GitHub**.
2. Click **Add New... > Project**, find `optra-app` under **Import Git Repository**, and click **Import** (grant access if asked).
3. On the **Configure Project** screen set:

   | Setting | Value |
   |---|---|
   | Project Name | `optra-app` (any name) |
   | Framework Preset | `Vite` |
   | **Root Directory** | click **Edit**, choose `frontend` |
   | **Build Command** | `npm run build` |
   | **Output Directory** | `dist` |
   | Install Command | leave default |

   (Build and Output settings may be behind an **Override** toggle.)
4. Open **Environment Variables** on the same screen and add:
   - Name: `VITE_API_BASE_URL`
   - Value: your **Backend URL** from Step 2, pasted exactly, with **no trailing slash and no `/api`**.

   Click **Add**.
5. Click **Deploy**. It takes about 1 to 2 minutes.

---

## Step 4: Get the live frontend URL, then allow it on the backend

1. When Vercel shows the congratulations screen, click **Continue to Dashboard**. Your address is under **Domains** (ends in `.vercel.app`). Copy it into your scratch note.
2. **Tell the backend to trust this address (CORS).** Go back to Render > `optra-backend` > **Environment** tab > **Add Environment Variable**:
   - Key: `CORS_ORIGINS`  Value: your **Frontend URL**, no trailing slash (for example `https://optra-app-xyz.vercel.app`)

   Click **Save Changes**. Render redeploys automatically (1 to 2 minutes). Wait until it shows **Live** again.

---

## Step 5: Verify the live app

Open your **Frontend URL**.

1. **Bottom-left of the sidebar:** a green dot reading **API online**. If it says "Waking API...", wait up to a minute.
2. **Optimize** (sidebar): the sample model loads. Click **Run optimization**. You should land on **Results** with a profit of about **$101.6k per day**, plus charts and tables. Open the **Scenarios** tab, type a larger number into one scenario's **equipment capacity** field, and click **Compare scenarios**. A comparison table appears.
3. **Analytics** (sidebar): click **Load sample dataset**. Then work through the left steps: **Process > Run pipeline**, **Analyze > Compute**, **Model > Train model**, **Forecast > Run forecast**. Each step should show results, not an error.
4. Press **F12** and open the **Console** tab: there should be no red errors.
5. Refresh the page while on `/analytics`. It should reload normally (not a 404).

Done. Share the Frontend URL.

---

## Step 6: Troubleshooting

**"blocked by CORS policy" in the console, or the dot is red but the backend URL works in a tab**
The backend does not recognise your frontend address. On Render > Environment, check `CORS_ORIGINS` exactly equals your Vercel address: `https://`, no trailing slash, no typos. Save, wait for the redeploy. (Vercel "preview" URLs are different addresses; add them comma-separated, or set `CORS_ORIGIN_REGEX`.)

**Requests go to the wrong place / "Could not load sample model" / 404 on `/api/...`**
The variable name must be exactly `VITE_API_BASE_URL`. Frontend variables are baked in at build time, so after adding or fixing it you must redeploy: Vercel > **Deployments** > the latest one > **...** > **Redeploy**.

**Everything is slow or errors on first use, then works**
Free Render servers sleep after about 15 minutes idle and take about a minute to wake. Also, the data lives in server memory: after a sleep, Analytics forgets the dataset (you will see "No dataset loaded yet"). Go to **Ingest** and click **Load sample dataset** again.

**Render build fails (`ModuleNotFoundError`, pip errors, "no matching distribution")**
Check Root Directory is `backend`, the Build Command is exactly `pip install -r requirements.txt`, and `PYTHON_VERSION` is a 3.12 release (use another 3.12.x if Render rejects 3.12.8). Do not remove it: the default Python may be too new for the optimization library.

**Render says it ran out of memory**
The free plan has 512 MB. If the logs say so, upgrade the instance to the next paid size.

**Vercel build fails (`Failed to resolve import`, `Cannot find module`)**
Check Root Directory is `frontend` and that `frontend/package.json` is in your GitHub repo. A missing package usually means the upload missed files; re-upload `frontend`.

**Vercel shows 404 when refreshing a page**
Make sure `frontend/vercel.json` was uploaded.

---

## Limits of this demo setup

Data is held in the server's memory (no database): it resets on restart or sleep, and all visitors share one Analytics dataset. That is fine for a demo.

*Optional future step:* if you later need data that persists and is separate per user, add a hosted database such as **Supabase** (Postgres). This is not needed now and is not set up.
