# -*- coding: utf-8 -*-
"""Fabrique le site dans dist/ : python build.py

Les liens de téléchargement de la dernière release de chaque appli sont écrits dans la page.
Dans le navigateur, site/hub.js les rafraîchit encore à chaque visite."""
import hashlib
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
# L'installateur passe avant l'exe seul quand une release contient les deux.
SETUP = re.compile(r"setup", re.I)
LABEL = {"windows": "Télécharger pour Windows", "android": "Télécharger pour Android"}


def latest(repo):
    req = urllib.request.Request(f"https://api.github.com/repos/{OWNER}/{repo}/releases/latest",
                                 headers={"User-Agent": "zelyhub-build", "Accept": "application/vnd.github+json"})
    if os.environ.get("GITHUB_TOKEN"):
        req.add_header("Authorization", "Bearer " + os.environ["GITHUB_TOKEN"])
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def button(kind, href, label, first):
    return (f'<a class="btn {kind}{" p" if first else ""}" data-kind="{kind}" href="{html.escape(href)}">'
            f'<svg aria-hidden="true"><use href="#i-{kind}"/></svg>{label}</a>')


def card(app):
    native = app["windows"] or app["android"]
    rel = latest(app["repo"]) if native else {"tag_name": "web", "assets": []}
    buttons = []
    if app["web"]:
        buttons.append(button("web", app["web"], app.get("action", "Accéder à la version web"), True))
    for kind in ("windows", "android"):
        if app[kind]:
            files = sorted((a for a in rel["assets"] if PICK[kind](a["name"])), key=lambda a: not SETUP.search(a["name"]))
            url = files[0]["browser_download_url"] if files else None
            if not url:
                raise SystemExit(f"{app['name']} {rel['tag_name']} : aucun fichier {kind}")
            buttons.append(button(kind, url, "Essayer la bêta sur Windows" if app.get("beta") else LABEL[kind], not buttons))
    print(f"{app['name']:12} {rel['tag_name']}")
    e = html.escape
    ver = f'<span class="ver">Version <span>{e(rel["tag_name"].lstrip("v"))}</span></span>' if native else ""
    source = f' data-repo="{app["repo"]}"' if native else ""
    beta = f'<p class="beta"><strong>Bêta</strong>{e(app["beta"])}</p>' if app.get("beta") else ""
    return f'''<section class="app" id="{app['id']}" data-nom="{e(app['name'])}{", bêta" if app.get("beta") else ""}"{source} data-couleur="{app['color']}">
  <div class="fiche">
    <img src="img/symboles/{app['id']}.webp" width="512" height="512" alt="" loading="lazy">
    <h2>{e(app['name'])}</h2>
    <div class="suite">{beta}
      <p>{e(app['text'])}</p>
      {ver}
      <div class="btns">{''.join(buttons)}</div>
    </div>
  </div>
</section>'''


def links(apps, attrs=lambda a: "", text=True):
    name = lambda a: html.escape(a["name"]) + ("<small>bêta</small>" if a.get("beta") else "")
    return "\n".join(f'<a href="#{a["id"]}"{attrs(a)}>{name(a) if text else ""}</a>' for a in apps)


def main():
    apps = json.loads((ROOT / "apps.json").read_text(encoding="utf-8"))
    cards = "\n".join(card(a) for a in apps)
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(ROOT / "site", DIST)
    page = DIST / "index.html"
    text = page.read_text(encoding="utf-8")
    for mark, value in (
        ("APPS", cards),
        ("PLAN", links(apps, lambda a: f' style="--c:{a["color"]}" title="{html.escape(a["name"])}" aria-label="{html.escape(a["name"])}"', False)),
        ("ACCES", links(apps)),
        ("NOMS", links(apps, lambda a: ' tabindex="-1"')),
    ):
        text = text.replace(f"<!-- {mark} -->", value)
    # Une adresse par version : le navigateur ne mélange jamais la page avec d'anciens scripts en cache.
    files = ("accueil.css", "accueil.js", "molecule.js", "hub.js")
    version = hashlib.sha256(b"".join((DIST / f).read_bytes() for f in files)).hexdigest()[:10]
    for f in files:
        text = text.replace(f'"{f}"', f'"{f}?v={version}"')
    main_js = DIST / "accueil.js"
    main_js.write_text(main_js.read_text(encoding="utf-8").replace("./molecule.js", f"./molecule.js?v={version}"), encoding="utf-8", newline="\n")
    page.write_text(text, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
