# Food & GI Tracker

A small, phone-friendly Progressive Web App. The frontend is hosted on GitHub Pages; Google Sheets stores the data through Google Apps Script.

## 1. Create the spreadsheet

1. Create a new Google Sheet (for example, `Food & GI Tracker`).
2. Copy the spreadsheet ID from its URL: the long string between `/d/` and `/edit`.
3. The Apps Script backend creates these tabs and headers automatically on first use:
   - **Meals** — one row per meal, with meal ID and timestamp.
   - **MealItems** — one row per food item, with meal ID, timestamp, food, gluten, and lactose.
   - **Symptoms** — one row per symptom, with timestamp, type, and intensity.
   - **Foods** — canonical food names and first/last logged timestamps and count.

## 2. Deploy the Google Sheets backend

1. In the spreadsheet, open **Extensions → Apps Script**.
2. Replace the starter code in `Code.gs` with the contents of this project's `Code.gs`.
3. In `Code.gs`, replace `PASTE_GOOGLE_SHEET_ID_HERE` with your spreadsheet ID.
4. Create a long random access key (at least 32 characters). Replace `REPLACE_WITH_THE_SAME_LONG_RANDOM_SECRET` in `Code.gs` with it.
5. Save. Choose **Deploy → New deployment**.
6. Select **Web app** as the deployment type.
7. Set **Execute as** to **Me**. Set **Who has access** to **Anyone** (required for this static GitHub Pages integration).
8. Deploy, authorize the script, and copy the Web app URL ending in `/exec`.
https://script.google.com/macros/s/AKfycbyDPel2weUNEdOZg2em1EK23chJ3uWgimE5TpKuK8JwUWc-wbJvjeNiVQKmJI1zKLw_Fg/exec

### Privacy note

This is a personal-use convenience setup, not strong authentication. The Apps Script web app is publicly reachable and the access key is embedded in the frontend JavaScript, so someone who inspects the site can find it. Do not put highly sensitive information in this sheet. Keep the GitHub repository **private** if you do not want the source/config published, but note that a private repository does not make a GitHub Pages site or its client-side code secret. For stronger privacy, use an authenticated backend (for example, Firebase Authentication + Firestore) rather than a public Apps Script endpoint.

## 3. Configure the app

1. Open `config.js`.
2. Replace `PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE` with the `/exec` URL.
3. Replace `REPLACE_WITH_A_LONG_RANDOM_SECRET` with exactly the same access key used in `Code.gs`.
4. Save the file.

## 4. Publish on GitHub Pages

1. Create a GitHub repository and upload all project files, preserving the `assets` folder.
2. In the repository, go to **Settings → Pages**.
3. Under Build and deployment, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Wait for GitHub Pages to publish. Open the provided HTTPS URL.

## 5. Add it to your phone

- **iPhone:** Open the GitHub Pages URL in Safari → Share → Add to Home Screen.
- **Android:** Open the URL in Chrome → menu (⋮) → Install app / Add to Home screen.

The app shell is cached for quicker loading. Logging and loading records requires an internet connection.

## 6. Back up and analyze

Your Google Sheet is the source of truth. In Google Sheets use **File → Download → Microsoft Excel (.xlsx)** or **Comma-separated values (.csv)** for individual tabs. You can also connect R or Python to exported CSV files.

### Data model

`Meals` and `MealItems` are linked by `meal_id`. This means a meal with four foods is one meal and four item rows, rather than four separate meals. All records use spreadsheet date-time values; the app displays them in your device's local time zone.

## Notes

- G, D, and C are stored exactly as selected; the app does not assume what they stand for.
- Intensity is an ordinal 1–5 scale.
- Gluten and lactose levels are independent per food item.
- The recent screen displays the latest 100 events.
- The browser's autocomplete is a convenience; the Foods tab is the canonical list.
