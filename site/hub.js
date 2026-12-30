// Remplace les liens écrits à la fabrication par ceux de la toute dernière release.
// Si GitHub ne répond pas, les liens de la page restent valables.
{
  const PICK = {
    windows: n => /\.exe$/i.test(n),
    android: n => /\.apk$/i.test(n) && !/debug|arm64|armeabi|x86/i.test(n),
  };
  // L'installateur passe avant l'exe seul quand une release contient les deux.
  const pick = (files, kind) => {
    const l = files.filter(([n]) => PICK[kind](n));
    return l.find(([n]) => /setup/i.test(n)) || l[0];
  };
  const KEEP = 10 * 60 * 1000; // l'API publique accepte 60 demandes par heure

  const latest = async repo => {
    const key = 'zelyhub:' + repo;
    try {
      const old = JSON.parse(localStorage.getItem(key));
      if (old && Date.now() - old.at < KEEP) return old;
    } catch {}
    const r = await fetch(`https://api.github.com/repos/Zelyvaro/${repo}/releases/latest`);
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    const rel = { at: Date.now(), tag: d.tag_name, files: d.assets.map(a => [a.name, a.browser_download_url]) };
    try { localStorage.setItem(key, JSON.stringify(rel)); } catch {}
    return rel;
  };

  const refresh = () => {
    for (const app of document.querySelectorAll('.app[data-repo]')) {
      latest(app.dataset.repo).then(rel => {
        const links = [...app.querySelectorAll('.btn')].filter(b => PICK[b.dataset.kind])
          .map(b => [b, pick(rel.files, b.dataset.kind)]);
        if (links.some(([, f]) => !f)) return; // release encore en cours d'envoi
        for (const [b, f] of links) b.href = f[1];
        app.querySelector('.ver span').textContent = rel.tag.replace(/^v/, '');
      }).catch(() => {});
    }
  };
  refresh();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}
