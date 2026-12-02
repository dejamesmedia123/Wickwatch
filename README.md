# 4SCENDIS Christmas Lotto — Google Apps Script edition

## Files
- `index.html` — white/electric-blue responsive website, countdown, unique-code registration, WhatsApp group CTA, prizes, public winner reveal, admin dashboard.
- `Code.gs` — Google Apps Script backend using Google Sheets.

## 1. Set up Google Sheets + Apps Script
1. Create a new Google Sheet for the giveaway.
2. Open **Extensions → Apps Script**.
3. Replace the editor contents with `Code.gs` from this package.
4. In Apps Script, open **Project Settings → Script Properties**.
5. Add `ADMIN_PASSWORD` with a long, unique password. Do not use a password used elsewhere.
6. Save, select `setup` in the function dropdown and click Run. Approve permissions. This creates `Entries`, `Winners`, and `Settings` tabs.

## 2. Deploy the backend
1. Click **Deploy → New deployment → Web app**.
2. Execute as: **Me**.
3. Who has access: **Anyone**.
4. Deploy and copy the URL ending in `/exec`.
5. Paste that URL into `GAS_URL` near the top of the script in `index.html`.

If you edit `Code.gs` after deployment, use **Deploy → Manage deployments → Edit → New version → Deploy**.

## 3. Configure the website
In `index.html` replace:
- `PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL` with your `/exec` URL.
- `https://chat.whatsapp.com/REPLACE_WITH_GROUP_INVITE` with the actual WhatsApp group invitation URL.

Edit the prize descriptions and giveaway terms to match what the organiser has approved.

## 4. Deploy the website to Vercel
1. Put `index.html` in a GitHub repository (or deploy the folder using Vercel).
2. Import the repository into Vercel.
3. Deploy. No build command is required for this static page.

## Admin dashboard
Click **ADMIN LOGIN** at the bottom of the website and enter the `ADMIN_PASSWORD` you configured in Script Properties.
- View registered entries.
- Export entries to CSV.
- Close/reopen registration.
- Randomly draw winners on the Apps Script server.
- Publish selected winners to the public reveal section.

The admin session token is cached server-side for up to six hours. The admin password is sent to the Apps Script endpoint to authenticate; use a strong, unique password and do not share it. JSONP is used for cross-origin communication from Vercel to Apps Script. It is convenient for this small event but is not a substitute for a hardened production API.

## Important launch checklist
- Confirm the prize details, number of winners, eligibility and closing date.
- Publish clear rules and privacy information. Tell entrants that their name/WhatsApp number is collected for event administration.
- Have the organiser check applicable local promotion/lottery laws before accepting entries.
- Test registration, duplicate-number rejection, admin login, export, closing registration, draw and publishing with test entries before launch.
- Back up the Sheet and restrict who can edit it.
