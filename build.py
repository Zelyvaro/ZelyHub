# -*- coding: utf-8 -*-
"""Fabrique le site dans dist/ : python build.py

Les liens de téléchargement de la dernière release de chaque appli sont écrits dans la page.
Dans le navigateur, site/hub.js les rafraîchit encore à chaque visite."""
import html
import json
import os
import pathlib
import re
import shutil
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
DIST = ROOT / "dist"
OWNER = "Zelyvaro"
# Mêmes règles de choix que dans site/hub.js.
PICK = {
    "windows": lambda n: n.lower().endswith(".exe"),
    "android": lambda n: n.lower().endswith(".apk") and not re.search(r"debug|arm64|armeabi|x86", n, re.I),
}
# L'installateur passe avant l'exe seul quand une release contient les deux (Parure).
SETUP = re.compile(r"setup", re.I)
LABEL = {"windows": "Télécharger pour Windows", "android": "Télécharger pour Android"}


def latest(repo):
    req = urllib.request.Request(f"https://api.github.com/repos/{OWNER}/{repo}/releases/latest",
                                 headers={"User-Agent": "zelyhub-build", "Accept": "application/vnd.github+json"})
    if os.environ.get("GITHUB_TOKEN"):
        req.add_header("Authorization", "Bearer " + os.environ["GITHUB_TOKEN"])
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def button(kind, href, label):
    return (f'<a class="btn {kind}" data-kind="{kind}" href="{html.escape(href)}">'
            f'<svg aria-hidden="true"><use href="#i-{kind}"/></svg>{label}</a>')


def card(app):
    rel = latest(app["repo"])
    page = f"https://github.com/{OWNER}/{app['repo']}"
    buttons = []
    if app["web"]:
        buttons.append(button("web", app["web"], "Accéder à la version web"))
    for kind in ("windows", "android"):
        if app[kind]:
            files = sorted((a for a in rel["assets"] if PICK[kind](a["name"])), key=lambda a: not SETUP.search(a["name"]))
            url = files[0]["browser_download_url"] if files else None
            if not url:
                raise SystemExit(f"{app['name']} {rel['tag_name']} : aucun fichier {kind}")
            buttons.append(button(kind, url, LABEL[kind]))
    print(f"{app['name']:12} {rel['tag_name']}")
    e = html.escape
    return f'''<article class="app {app['id']}" data-repo="{app['repo']}">
  <img src="img/{app['id']}.webp" width="256" height="256" alt="">
  <h2><a href="{e(app['web'] or page)}">{e(app['name'])}</a></h2>
  <p>{e(app['text'])}</p>
  <span class="ver">{e(rel['tag_name'].lstrip('v'))}</span>
  <div class="btns">{''.join(buttons)}</div>
</article>'''


def main():
    apps = json.loads((ROOT / "apps.json").read_text(encoding="utf-8"))
    cards = "\n".join(card(a) for a in apps)
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(ROOT / "site", DIST)
    page = DIST / "index.html"
    page.write_text(page.read_text(encoding="utf-8").replace("<!-- APPS -->", cards), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
