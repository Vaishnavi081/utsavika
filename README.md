# Utsavika · ఉత్సవిక
A crowdsourced Telugu cultural calendar. Browse dated observances, explore a month, read Telugu and English accounts and submit local variations. Families, neighbourhoods and religious communities can describe their own practices. Oral accounts and firsthand observations are welcome.

## Run
Use Python 3.11+, install dependencies with `python -m pip install -r requirements.txt`, then run `flask --app app run`. Open http://127.0.0.1:5000. Set a persistent random SECRET_KEY and a persistent writable DATABASE_PATH before deployment. Use a production WSGI server for shared installations.

## Editorial workflow
Submissions and corrections enter a private queue. On the server run `flask --app app pending`, then `flask --app app review ID approve` or `flask --app app review ID reject`. Check dates with local sources, preserve contributor credit, and obtain permission before publishing someone else's account. Use a new entry for a different local observance. Corrections update an existing public entry.

## Migration & review
The Streamlit prototype rewrote a CSV on submission. Its nine supplied rows use two different sets of title and date columns. SQLite now imports both layouts once and preserves identifiers across restarts. The supplied dates remain historical archive claims, without automatic recurrence or independent verification. The interface supports Telugu text and English navigation. Search replaces the English question-answering model. The supplied files did not include months.csv. The app records contributed month names without inferring lunar dates.

Bonalu local context comes from the [Hyderabad District festival account](https://hyderabad.telangana.gov.in/festival/bonalu/). A public installation still needs backups and submission rate limits. Publication of this repository does not host the service.
