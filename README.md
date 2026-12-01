# Utsavika · ఉత్సవిక

A community-edited Telugu cultural calendar. The independent static frontend in `frontend/` calls the Flask JSON API in `backend/`. Render serves the frontend as a Static Site and runs the backend with Gunicorn. A managed PostgreSQL database stores contributions and reviews.

[Deploy the Blueprint on Render](https://dashboard.render.com/blueprint/new?repo=https://github.com/Vaishnavi081/utsavika). Sign in, select your workspace and apply the blueprint. If Render assigns the API a different hostname, set the static site's API_URL to its public HTTPS origin and rebuild the static site. Open the static site's assigned URL. The free Render database is time limited. Export contributions or upgrade before expiration.

## Local development
Install backend/requirements.txt in a Python 3.11+ environment. From backend run `flask --app app init-db` then `flask --app app run`. From frontend run `python -m http.server 8000` and visit http://localhost:8000. For SQLite, DATABASE_PATH can point to the earlier application's existing database. On Render, DATABASE_URL selects PostgreSQL. Existing private SQLite contributions require a separate migration to PostgreSQL.

## Community review
Public submissions enter a pending queue. Run `flask --app app pending` and `flask --app app review ID approve` or `reject` in an authorized backend environment connected to the same database. Use a separate entry for a local variation. Imported dates are historical claims from the supplied archive. Bonalu local context links to the Hyderabad District account. English navigation accompanies Telugu and English narratives.

## Using the calendar

The calendar opens in the current Gregorian month in India Standard Time. The today marker follows midnight in India, and shared links open the selected month or date. Use the arrows, month picker, recorded-month selector or bilingual search to explore other dates. Hover or focus a marked date to preview its festivals. Select a day to read all its accounts and share a local tradition. Readers can suggest corrections and contribute significance, customs and sources for review. Historical dates stay attached to the year and place recorded.

### Telugu months

Choose a Gregorian year with the month picker, then choose a Telugu masam to browse its full civil-date range. The Gregorian view labels lunar month transitions. The bundled Hyderabad Amanta month ranges come from the [Jatakaphala regional calendar](https://jatakaphala.com/regional-calendar/telugu?year=2026&m=0), covering 22 January 2023 through 14 January 2029. Outside that range the Gregorian calendar remains available. A contributor's own month attribution stays with their account.
