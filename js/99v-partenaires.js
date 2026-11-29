/* ==========================================================================
   99v-partenaires.js — « Nos partenaires » sur l'accueil
   Logos dans des cartes de même taille, défilement automatique en boucle,
   flèches, survol (le logo passe du gris à la couleur), clic = site du
   partenaire dans un nouvel onglet.
   Ajouter un partenaire : déposer son logo dans img/partenaires/ (fichier
   600 x 260, logo centré, fond transparent) et ajouter une ligne ci-dessous.
   Sans adresse (url vide), le logo s'affiche mais n'est pas cliquable.
   ========================================================================== */
const PARTENAIRES = [
  {nom: 'InnovaDev', logo: 'img/partenaires/innovadev', url: ''},
  {nom: 'Bichri Global Services', logo: 'img/partenaires/bichri-global-services', url: ''}
];

function hxPartenaires() {
  const P = PARTENAIRES.filter(p => p && p.nom && p.logo);
  if (!P.length) return '';
  const carte = (p, copie) => {
    const lien = /^https?:\/\//i.test(p.url || '');
    const tag = lien ? 'a' : 'div';
    const attrs = lien ? ` href="${esc(p.url)}" target="_blank" rel="noopener" aria-label="${esc(p.nom)} (ouvre son site)"` : ` aria-label="${esc(p.nom)}"`;
    return `<${tag} class="pt-carte${lien ? ' pt-lien' : ''}"${attrs}${copie ? ' aria-hidden="true" tabindex="-1"' : ''}>
      <picture><source srcset="${esc(p.logo)}.webp" type="image/webp"><img src="${esc(p.logo)}.png" alt="${copie ? '' : esc(p.nom)}" width="600" height="260" loading="lazy" decoding="async"></picture>
      <span class="pt-nom">${esc(p.nom)}${lien ? ' ' + icon('arrowRight', 13) : ''}</span></${tag}>`;
  };
  /* La liste est répétée pour que le défilement tourne sans trou, même avec 2 ou 3 logos. */
  const tours = Math.max(2, Math.ceil(12 / P.length));
  let piste = '';
  for (let i = 0; i < tours; i++) piste += P.map(p => carte(p, i > 0)).join('');
  return `<section class="hx-sec pt" aria-labelledby="pt-t" data-pt-n="${P.length}">
    <div class="pt-tete"><div><p class="hx-kicker hx-kicker-line">Nos partenaires</p><h2 class="hx-h2" id="pt-t">Ils avancent avec DEUKSIL</h2></div>
      <div class="pt-fleches"><button type="button" class="pt-fl" data-pt="-1" aria-label="Partenaire précédent">${icon('arrowLeft', 20)}</button><button type="button" class="pt-fl" data-pt="1" aria-label="Partenaire suivant">${icon('arrowRight', 20)}</button></div></div>
    <div class="pt-cadre"><div class="pt-piste">${piste}</div></div>
  </section>`;
}

(() => {
  const css = document.createElement('style');
  css.textContent = `
.pt{margin-top:10px}
.pt-tete{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:6px}
.pt-tete .hx-h2{margin-bottom:12px}
.pt-fleches{display:flex;gap:10px;margin-bottom:14px;flex:none}
.pt-fl{width:46px;height:46px;border-radius:50%;border:1px solid var(--line);background:#fff;color:var(--logo-navy,#0C2745);display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 20px -12px rgba(12,39,69,.45);transition:background .2s,color .2s,transform .2s,box-shadow .2s}
.pt-fl:hover{background:var(--logo-navy,#0C2745);color:#fff;transform:translateY(-2px);box-shadow:0 12px 24px -12px rgba(12,39,69,.6)}
.pt-fl:active{transform:scale(.94)}
.pt-fl:focus-visible{outline:3px solid var(--logo-gold,#D0A361);outline-offset:2px}
.pt-cadre{position:relative;overflow:hidden;margin:0 -6px;padding:0 6px;
  -webkit-mask-image:linear-gradient(90deg,transparent 0,#000 7%,#000 93%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 7%,#000 93%,transparent 100%)}
.pt-piste{display:flex;gap:22px;padding:14px 0 26px;overflow-x:auto;scrollbar-width:none;-ms-overflow-style:none;overscroll-behavior-x:contain}
.pt-piste::-webkit-scrollbar{display:none}
.pt-carte{flex:0 0 280px;height:160px;position:relative;display:flex;align-items:center;justify-content:center;background:#fff;border:1px solid var(--line);border-radius:22px;
  box-shadow:0 10px 28px -20px rgba(12,39,69,.4);text-decoration:none;color:inherit;transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s,border-color .35s;overflow:hidden}
.pt-carte::before{content:"";position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 0%,rgba(208,163,97,.14),transparent 60%);opacity:0;transition:opacity .35s}
.pt-carte picture,.pt-carte img{display:block}
.pt-carte img{width:88%;height:auto;max-height:118px;object-fit:contain;margin:0 auto;filter:grayscale(1);opacity:.62;transition:filter .35s,opacity .35s,transform .35s}
.pt-carte picture{width:100%;display:flex;justify-content:center;transform:translateY(0);transition:transform .35s}
.pt-nom{position:absolute;left:0;right:0;bottom:12px;display:flex;align-items:center;justify-content:center;gap:5px;font-size:.78rem;font-weight:700;color:var(--logo-navy,#0C2745);opacity:0;transform:translateY(8px);transition:opacity .3s,transform .3s}
.pt-carte:hover,.pt-carte:focus-visible{transform:translateY(-6px);border-color:rgba(208,163,97,.7);box-shadow:0 22px 40px -22px rgba(12,39,69,.55)}
.pt-carte:hover::before,.pt-carte:focus-visible::before{opacity:1}
.pt-carte:hover img,.pt-carte:focus-visible img{filter:none;opacity:1;transform:scale(1.05)}
.pt-carte:hover picture,.pt-carte:focus-visible picture{transform:translateY(-10px)}
.pt-carte:hover .pt-nom,.pt-carte:focus-visible .pt-nom{opacity:1;transform:none}
.pt-carte:focus-visible{outline:3px solid var(--logo-gold,#D0A361);outline-offset:2px}
.pt-lien{cursor:pointer}
@media (hover:none){.pt-carte img{filter:none;opacity:1}}
@media (max-width:760px){.pt-tete{align-items:center}.pt-fl{width:40px;height:40px}.pt-carte{flex-basis:210px;height:124px;border-radius:18px}.pt-carte img{max-height:92px}.pt-piste{gap:14px}}
@media (prefers-reduced-motion:reduce){.pt-carte,.pt-carte img,.pt-carte picture{transition:none}}`;
  document.head.appendChild(css);

  /* Défilement : avance doucement en continu, s'arrête au survol, au toucher et
     quand l'onglet est caché ; les flèches avancent d'une carte. La liste étant
     répétée, on revient discrètement au début d'un tour pour tourner sans fin. */
  let anim = null;
  const demarrer = () => {
    const piste = document.querySelector('.pt-piste');
    if (!piste || piste.dataset.ok) return;
    piste.dataset.ok = '1';
    const sec = piste.closest('.pt'), n = +sec.dataset.ptN || 1;
    const pas = () => { const c = piste.querySelector('.pt-carte'); return c ? c.getBoundingClientRect().width + parseFloat(getComputedStyle(piste).columnGap || 22) : 280; };
    const tour = () => pas() * n;
    const boucler = () => { const t = tour(); if (piste.scrollLeft >= t * 2) piste.scrollLeft -= t; else if (piste.scrollLeft < 1) piste.scrollLeft += t; };
    piste.scrollLeft = tour();
    let pause = false, attente = 0, x = piste.scrollLeft;
    const lent = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const vitesse = innerWidth < 760 ? .5 : .7;
    const avancer = () => {
      if (!document.body.contains(piste)) { anim = null; return; }
      if (!pause && !lent && Date.now() > attente && !document.hidden) {
        /* x garde les fractions de pixel (le navigateur arrondit scrollLeft). */
        if (Math.abs(piste.scrollLeft - x) > 2) x = piste.scrollLeft;
        x += vitesse; const t = tour();
        if (x >= t * 2) x -= t;
        piste.scrollLeft = x;
      } else x = piste.scrollLeft;
      anim = requestAnimationFrame(avancer);
    };
    piste.addEventListener('mouseenter', () => pause = true);
    piste.addEventListener('mouseleave', () => pause = false);
    piste.addEventListener('focusin', () => pause = true);
    piste.addEventListener('focusout', () => pause = false);
    piste.addEventListener('touchstart', () => { attente = Date.now() + 4000; }, {passive: true});
    piste.addEventListener('scroll', () => { if (Date.now() < attente) boucler(); }, {passive: true});
    sec.querySelectorAll('[data-pt]').forEach(b => b.addEventListener('click', () => {
      attente = Date.now() + 2500; pause = false; boucler();
      piste.scrollBy({left: +b.dataset.pt * pas(), behavior: lent ? 'auto' : 'smooth'});
    }));
    if (anim) cancelAnimationFrame(anim);
    anim = requestAnimationFrame(avancer);
  };
  const avant = afterRender;
  afterRender = function () { const r = avant.apply(this, arguments); try { demarrer(); } catch (e) {} return r; };
})();
