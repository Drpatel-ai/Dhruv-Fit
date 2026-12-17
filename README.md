# MyFit AI (Phases 2 to 5, personal build)

Installable PWA: dashboard, onboarding, calorie/macro engine, food tracker (English + Gujarati), water, manual steps, weight trends, export/import/delete. Data is saved on-device in IndexedDB and survives refresh and closing the browser.

## Run it
It must be served over http(s); opening index.html directly (file://) will not work because it uses ES modules and IndexedDB.

    cd myfit-ai
    python3 -m http.server 8123        # or: npx serve .
    # open http://localhost:8123 in Chrome

To use on your Android phone, host the folder on any static host (Vercel, Netlify, GitHub Pages) and use Chrome menu > Install app.

## Tests
    node --test tests/calc.test.mjs tests/i18n.test.mjs     # 20 unit tests
    node tests/e2e.mjs                                       # browser run; needs the server above and Playwright

## What is real vs. still to come
Working now: onboarding with validation, BMI/BMR (Mifflin-St Jeor)/TDEE, capped-deficit calorie target, macros, fibre, water goal, food logging with Indian units (katori, piece, cup, glass...), custom foods and recipes, onion/garlic guard, 7-day average weight, trend and ETA range, EN/GU switch, JSON/CSV export, delete-all.
Not built yet: sign-in and cloud sync (Supabase), AI coach (Claude API, server-side), workouts and walking plans, reminders, PDF/weekly/monthly reports, Android Health Connect companion app.

## Honest limits
- Food values are approximate typical home-cooking figures, labelled "estimate". Check or edit against your own recipes.
- Steps are manual until the Android companion app exists (a web page cannot read Health Connect).
- Not medical advice. The plan caps deficits, refuses loss targets for minors, pregnancy, and underweight BMI.
