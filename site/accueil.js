// Relie la page et la molécule : défilement, noms qui sortent des billes, plan en Z.
import { creerMolecule } from './molecule.js';

const racine = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const apps = $$('.app'), etapes = [$('#accueil'), ...apps, $('#fin')], points = $$('.plan a'), noms = $$('.noms a'), bulle = $('.bulle');

// Sur Android, l'appli Android passe devant
if (/android/i.test(navigator.userAgent)) for (const a of apps) {
  const b = a.querySelector('.btn.android');
  if (b) { a.querySelector('.btn.p')?.classList.remove('p'); b.classList.add('p'); b.parentNode.prepend(b); }
}

let hauts = [];
const releverHauts = () => { hauts = etapes.map(e => e.offsetTop); };
const position = () => {
  const y = scrollY;
  let k = 0;
  while (k < hauts.length - 2 && y >= hauts[k + 1]) k++;
  return Math.min(hauts.length - 1, Math.max(0, k + (y - hauts[k]) / (hauts[k + 1] - hauts[k])));
};
releverHauts();
new ResizeObserver(releverHauts).observe(document.body);

let actif = -1, survole = -1;
const scene = await creerMolecule($('#toile'), {
  couleurs: apps.map(a => a.dataset.couleur),
  images: apps.map(a => `img/symboles/${a.id}.webp`),
  calme,
  arrets: position,
  caseZ: () => { const r = $('.z').getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; },
  choisir: i => apps[i].scrollIntoView({ behavior: calme ? 'auto' : 'smooth' }),
  survoler: i => {
    survole = i;
    bulle.classList.toggle('vu', i >= 0 && actif < apps.length);
    if (i >= 0) bulle.textContent = apps[i].dataset.nom;
  },
  suivre: (p, v, age) => {
    const k = Math.round(v) - 1;
    if (k !== actif) {
      actif = k;
      points.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
      racine.classList.toggle('dedans', k >= 0);
      if (k >= apps.length) bulle.classList.remove('vu');
    }
    if (survole >= 0) bulle.style.transform = `translate(${p[survole].x}px,${p[survole].y + p[survole].r + 10}px) translateX(-50%)`;
    const fin = Math.min(1, Math.max(0, (v - apps.length - .75) * 5));
    $('.noms').style.opacity = fin;
    $('.noms').style.visibility = fin ? 'visible' : 'hidden';
    if (fin) noms.forEach((a, i) => { a.style.transform = `translate(${p[i].x}px,${p[i].y + p[i].r + 4}px) translateX(-50%)`; });
  },
});
racine.classList.add(scene ? 'gl' : 'sans-gl');

if (scene && !calme) {
  // Les lettres du nom sortent de la bille et prennent leur place
  for (const h of $$('.app h2')) {
    const mot = h.textContent;
    h.setAttribute('aria-label', mot);
    h.innerHTML = [...mot].map(c => `<span aria-hidden="true">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  }
  const jouer = a => {
    const [cx, cy] = scene.centre(apps.indexOf(a) + 1), bloc = a.querySelector('.fiche').getBoundingClientRect();
    const decale = bloc.top + bloc.height / 2 - innerHeight / 2;
    [...a.querySelectorAll('h2 span')].forEach((s, i) => {
      const r = s.getBoundingClientRect(), dx = cx - r.left - r.width / 2, dy = cy - (r.top - (innerWidth > innerHeight ? decale : 0)) - r.height / 2;
      s.animate([
        { transform: `translate(${dx}px,${dy}px) scale(.1) rotate(${i % 2 ? 50 : -50}deg)`, opacity: 0 },
        { opacity: 1, offset: .3 },
        { transform: 'none', opacity: 1 },
      ], { duration: 850, delay: i * 38, easing: 'cubic-bezier(.2,1.12,.32,1)', fill: 'backwards' });
    });
    a.querySelectorAll('.suite > *').forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateX(36px)' }, { opacity: 1, transform: 'none' }],
      { duration: 600, delay: 260 + i * 70, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'backwards' }));
  };
  const vues = new IntersectionObserver(l => {
    for (const e of l) {
      const a = e.target.closest('.app');
      if (e.isIntersecting && !a.classList.contains('la')) { a.classList.add('la'); jouer(a); }
    }
  }, { threshold: .55 });
  const parties = new IntersectionObserver(l => { for (const e of l) if (!e.isIntersecting) e.target.classList.remove('la'); });
  apps.forEach(a => { vues.observe(a.querySelector('.fiche')); parties.observe(a); });

  [...$$('.mot b')].forEach((s, i) => s.animate([{ transform: 'translateY(105%) rotate(9deg)' }, { transform: 'none' }],
    { duration: 950, delay: 300 + i * 65, easing: 'cubic-bezier(.2,1.05,.3,1)', fill: 'backwards' }));
  $('.acces').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 900, fill: 'backwards' });
}
