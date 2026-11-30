import csv
import os
import secrets
from datetime import date
from pathlib import Path

from archive import CONTEXT

import click
from flask import Flask, abort, jsonify, request
from sqlalchemy import (Column, Integer, MetaData, Table, Text, create_engine,
                        inspect, select, update)
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

root = Path(__file__).resolve().parent
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 64000
url = os.getenv("DATABASE_URL") or "sqlite:///" + os.getenv("DATABASE_PATH", str(root.parent / "utsavika.sqlite"))
engine = create_engine(url.replace("postgresql://", "postgresql+psycopg://", 1), pool_pre_ping=True)
fields = "en te day place community masam story telugu credit source".split()
fields += ["significance", "customs"]
meta = MetaData()
entries = Table("entries", meta, Column("id", Integer, primary_key=True),
                *(Column(k, Text) for k in fields), Column("status", Text),
                Column("parent", Integer), Column("origin", Text, unique=True))


def initialize():
    meta.create_all(engine)
    insert = pg_insert if engine.dialect.name == "postgresql" else sqlite_insert
    with engine.begin() as conn, (root / "festivals.csv").open(encoding="utf-8-sig") as f:
        existing = {col["name"] for col in inspect(conn).get_columns("entries")}
        for name in ("significance", "customs"):
            if name not in existing:
                conn.exec_driver_sql(f"ALTER TABLE entries ADD COLUMN {name} TEXT")
        for r in csv.DictReader(f):
            data = dict(zip(fields, (r["festival_name_en"] or r["title_en"], r["festival_name_te"] or r["title_te"],
                r["gregorian_date"] or r["start"], "", r["community"].title(), r["telugu_masam_en"],
                r["description_en"], r["description_te"], "Utsavika archive", "Original calendar CSV")))
            conn.execute(insert(entries).values(**data, origin=r["id"], status="published").on_conflict_do_nothing(index_elements=["origin"]))


app.cli.command("init-db")(initialize)


@app.after_request
def cors(response):
    response.headers.update({"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"Content-Type",
                             "Access-Control-Allow-Methods":"GET, POST, OPTIONS"})
    return response


@app.get("/health")
def health():
    with engine.connect() as conn:
        conn.execute(select(entries.c.id).limit(1))
    return {"status":"ok"}


@app.get("/api/entries")
def listing():
    with engine.connect() as conn:
        rows = conn.execute(select(entries).where(entries.c.status=="published").order_by(entries.c.day, entries.c.id)).mappings()
        result = []
        for row in rows:
            item = dict(row)
            context = CONTEXT.get(item["origin"])
            if context:
                item["significance"] = item["significance"] or context[0]
                item["customs"] = item["customs"] or context[1]
                item["archive_reference"] = context[2]
            result.append(item)
        return jsonify(result)


@app.post("/api/submissions")
def submit():
    body = request.get_json()
    if not isinstance(body, dict):
        abort(400)
    data = {}
    for key in fields:
        v = body.get(key,"")
        if not isinstance(v,str) or len(v) > (4000 if key in ("story","telugu","significance","customs") else 300):
            abort(422)
        data[key] = v.strip()
    try:
        if date.fromisoformat(data["day"]).isoformat()!=data["day"]:
            raise ValueError
    except ValueError:
        abort(422)
    if not ((data["en"] or data["te"]) and (data["story"] or data["telugu"]) and data["place"] and data["source"]):
        abort(422)
    parent = body.get("parent")
    with engine.begin() as conn:
        if parent is not None and (type(parent) != int or not conn.scalar(select(entries.c.id).where(entries.c.id==parent, entries.c.status=="published"))):
            abort(422)
        conn.execute(entries.insert().values(**data,status="pending",parent=parent))
    return {"status":"pending"},201


@app.cli.command("pending")
def pending():
    with engine.connect() as conn:
        for row in conn.execute(select(entries).where(entries.c.status=="pending")).mappings():
            click.echo(dict(row))


@app.cli.command("review")
@click.argument("entry",type=int)
@click.argument("decision",type=click.Choice(["approve","reject"]))
def review(entry,decision):
    with engine.begin() as conn:
        row = conn.execute(update(entries).where(entries.c.id==entry,entries.c.status=="pending")
            .values(status="rejected" if decision=="reject" else "published").returning(*entries.c)).mappings().first()
        if not row:
            raise click.ClickException("No pending submission with that ID.")
        if decision=="approve" and row["parent"]:
            conn.execute(update(entries).where(entries.c.id==row["parent"]).values(**{k:row[k] for k in fields}))
            conn.execute(update(entries).where(entries.c.id==entry).values(status="applied"))
    click.echo("Review saved")
