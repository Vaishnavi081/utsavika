import json
import os
import shutil
from pathlib import Path
out = Path("dist")
out.mkdir(exist_ok=True)
for name in ("index.html","calendar.css","masam.js","app.js"):
    shutil.copy(name, out/name)
(out/"config.js").write_text("window.API_URL="+json.dumps(os.environ["API_URL"].rstrip("/"))+";")

shutil.copytree("assets", out/"assets", dirs_exist_ok=True)
