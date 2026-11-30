import calendar
import csv
import os
import secrets
import sqlite3
from datetime import date
from pathlib import Path

import click
from flask import Flask, abort, flash, g, redirect, render_template, request, session, url_for

ROOT = Path(__file__).resolve().parent
app = Flask(__name__)
app.config.update(SECRET_KEY=os.environ.get("SECRET_KEY") or secrets.token_hex(32),
                  DATABASE=os.environ.get("DATABASE_PATH", str(ROOT / "utsavika.sqlite")),
                  MAX_CONTENT_LENGTH=64000, SESSION_COOKIE_SAMESITE="Lax")
FIELDS = ("en", "te", "day", "place", "community", "masam", "story", "telugu", "credit", "source")


def db():
    if "db" not in g:
        g.db = sqlite3.connect(app.config["DATABASE"], timeout=10)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close(error):
    if "db" in g:
        g.db.close()


def initialize():
    conn = db()
    with conn:
        conn.execute("CREATE TABLE IF NOT EXISTS entries(id INTEGER PRIMARY KEY, en TEXT, te TEXT, day TEXT, place TEXT, community TEXT, masam TEXT, story TEXT, telugu TEXT, credit TEXT, source TEXT, status TEXT, parent INTEGER, origin TEXT UNIQUE)")
        with (ROOT / "festivals.csv").open(encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                values = (row["festival_name_en"] or row["title_en"], row["festival_name_te"] or row["title_te"],
                          row["gregorian_date"] or row["start"], "", row["community"].strip().title(),
                          row["telugu_masam_en"], row["description_en"], row["description_te"],
                          "Utsavika archive", "Original calendar CSV", "published", row["id"])
                conn.execute("INSERT OR IGNORE INTO entries(en,te,day,place,community,masam,story,telugu,credit,source,status,origin) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", values)
        conn.execute("CREATE INDEX IF NOT EXISTS calendar_index ON entries(status,day)")


@app.context_processor
def token():
    return {"token": session.setdefault("csrf", secrets.token_urlsafe(32))}


def published(i):
    row = db().execute("SELECT * FROM entries WHERE id=? AND status='published'", (i,)).fetchone()
    if not row:
        abort(404)
    return row


@app.get("/")
def home():
    q = request.args.get("q", "").strip()[:150]
    month = request.args.get("month", "")
    rows = db().execute("SELECT * FROM entries WHERE status='published' AND instr(lower(en||' '||te||' '||place||' '||community||' '||masam), lower(?))>0 ORDER BY day,id", (q,)).fetchall()
    weeks = []
    if month:
        try:
            first = date.fromisoformat(month + "-01")
        except ValueError:
            abort(400)
        weeks = calendar.monthcalendar(first.year, first.month)
        rows = [r for r in rows if r["day"].startswith(month+"-")]
    return render_template("page.html", view="home", rows=rows, q=q, month=month, weeks=weeks)


@app.get("/tradition/<int:i>")
def detail(i):
    return render_template("page.html", view="detail", item=published(i))


@app.route("/contribute", methods=["GET","POST"])
def contribute():
    parent = request.values.get("parent", type=int)
    original = published(parent) if parent else {}
    data = request.form if request.method == "POST" else original
    error = ""
    if request.method == "POST":
        if not session.get("csrf") or request.form.get("token") != session["csrf"]:
            abort(400)
        fields = {k: request.form.get(k,"").strip() for k in FIELDS}
        try:
            date.fromisoformat(fields["day"])
            if len(fields["day"]) != 10 or not (fields["en"] or fields["te"]) or not (fields["story"] or fields["telugu"]) or not fields["place"] or not fields["source"]:
                raise ValueError
            if any(len(v) > (4000 if k in ("story","telugu") else 300) for k,v in fields.items()):
                raise ValueError
        except ValueError:
            error = "Add a name, local date, place, account and source within the field limits."
        else:
            with db():
                db().execute("INSERT INTO entries("+",".join(FIELDS)+",status,parent) VALUES ("+",".join("?" for _ in range(12))+")", (*fields.values(),"pending",parent))
            flash("Thank you · ధన్యవాదాలు! Your contribution is waiting for review.")
            return redirect(url_for("home"))
    return render_template("page.html",view="form", data=data, parent=parent, error=error), 422 if error else 200


@app.cli.command("pending")
def pending():
    """Read submissions awaiting editorial review."""
    for row in db().execute("SELECT * FROM entries WHERE status='pending' ORDER BY id"):
        click.echo(dict(row))


@app.cli.command("review")
@click.argument("entry",type=int)
@click.argument("decision",type=click.Choice(["approve","reject"]))
def review(entry, decision):
    with db():
        db().execute("BEGIN IMMEDIATE")
        row = db().execute("SELECT * FROM entries WHERE id=? AND status='pending'",(entry,)).fetchone()
        if not row:
            raise click.ClickException("No pending entry with this ID.")
        status = "rejected"
        if decision == "approve":
            status = "published"
            if row["parent"]:
                published(row["parent"])
                db().execute("UPDATE entries SET "+",".join(k+"=?" for k in FIELDS)+" WHERE id=?", (*[row[k] for k in FIELDS],row["parent"]))
                status = "applied"
        db().execute("UPDATE entries SET status=? WHERE id=?",(status,entry))
    click.echo(status)


with app.app_context():
    initialize()
