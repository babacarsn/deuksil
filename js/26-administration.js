/* ==========================================================================
   VUES : administration
   ========================================================================== */
route(/^\/admin\/dashboard$/, () => {
  const u = Auth.guard('admin'); if (!u) return false;
  const users = DB.getData(DB.K.users), props = DB.getData(DB.K.properties), pays = DB.getData(DB.K.payments);
  const revenue = pays.filter(p => p.status === 'paye').reduce((s, p) => s + p.amount, 0);
  const pending = props.filter(p => p.listingStatus === 'attente');
  const months = [...Array(6)].map((_, i) => {
    const d = new Date(); d.setMonth(d.getMonth() - (5 - i));
    const label = d.toLocaleDateString('fr-FR', {month:'short'});
    return [label, users.filter(x => new Date(x.createdAt) <= d).length];
  });
  return shellApp(u, `
    ${page('Administration DEUKSIL', 'Vue consolidée de la plateforme.', pending.length ? `<a class="btn" href="#/admin/listings">${pending.length} annonce(s) en attente</a>` : '')}
    <div class="kpis">
      ${kpiRich(users.length, 'Utilisateurs', 'users', 'brand', null)}
      ${kpiRich(users.filter(x => x.role === 'owner').length, 'Propriétaires', 'home', 'info', null)}
      ${kpiRich(users.filter(x => x.role === 'agency').length, 'Agences', 'building', 'gold', null)}
      ${kpiRich(props.length, 'Biens', 'grid', 'brand', null)}
      ${kpiRich(props.filter(p => p.listingStatus === 'publiee').length, 'Annonces publiées', 'checkCircle', 'ok', null)}
      ${kpiRich(DB.getData(DB.K.reports).filter(r => r.status === 'nouveau').length, 'Signalements à traiter', 'alert', 'bad', null)}
      ${kpiRich(DB.getData(DB.K.messages).length, 'Messages échangés', 'message', 'gold', null)}
      ${kpiRich(DB.getData(DB.K.visits).length, 'Visites', 'calendar', 'bad', null)}
    </div>
    <div class="two-col" style="margin-top:20px">
      <div class="card"><h3>Croissance des comptes</h3>${lineChart(months)}</div>
      <div class="card"><h3>Annonces par catégorie</h3>
        ${donutList(Object.entries(props.reduce((a, p) => (a[TRANSACTION_LABEL[p.transaction]] = (a[TRANSACTION_LABEL[p.transaction]] || 0) + 1, a), {})))}</div>
    </div>
    <div class="two-col" style="margin-top:18px">
      <div class="card"><h3>À valider</h3>${pending.length ? pending.map(p => { const o = DB.findItem(DB.K.users, p.ownerId) || {};
        return `<div class="list-item">
          <div class="ic-bubble" style="background:var(--warn-soft);color:var(--warn)">${icon('home', 15)}</div>
          <div class="body"><b class="small">${esc(p.title)}</b><div class="small muted">${esc(p.quartier)} · ${money(p.price)}</div></div>
          <div class="row" style="gap:6px"><button class="btn sm" data-action="validate" data-id="${p.id}">${icon('check', 15)}</button>
          <button class="btn ghost sm" data-action="reject" data-id="${p.id}">${icon('close', 15)}</button></div></div>`; }).join('')
        : '<p class="small muted">Aucune annonce en attente.</p>'}</div>
      <div class="card"><h3>Activité récente</h3>${DB.getData(DB.K.activity).slice(-7).reverse().map(a =>
        `<div class="list-item" style="cursor:default"><div class="ic-bubble" style="background:var(--brand-soft);color:var(--brand)">${icon('sparkle', 14)}</div>
          <div class="body"><b class="small" style="font-weight:500">${esc(a.text)}</b><div class="small muted">${dateTimeFr(a.createdAt)}</div></div></div>`).join('')}</div>
    </div>`);
});

route(/^\/admin\/users$/, () => {
  const u = Auth.guard('admin'); if (!u) return false;
  const users = DB.getData(DB.K.users).filter(x => x.role !== 'admin');
  return shellApp(u, page('Utilisateurs', `${users.length} comptes hors administration.`) + `
    <div class="table-wrap"><table><thead><tr><th>Utilisateur</th><th>CNI</th><th>Téléphone</th><th>Rôle</th><th>Statut</th><th>Inscrit le</th><th>Actions</th></tr></thead><tbody>
      ${users.map(x => `<tr><td><div class="row">${avatarHtml(x, 36)}
          <div><b class="small">${esc(displayName(x))}</b>${x.role === 'agency' ? `<div class="small muted">${esc(x.address || '')}</div>` : ''}</div></div></td>
        <td class="small">${esc(x.cni)}</td><td class="small">${esc(x.phone)}</td>
        <td>${badge({client:'Client', tenant:'Locataire', owner:'Propriétaire', agency:'Agence', manager:'Gestionnaire', agent:'Agent'}[x.role] || x.role, x.role === 'agency' ? 'gold' : 'info')}</td>
        <td>${badge(x.status, x.status === 'actif' ? 'ok' : x.status === 'suspendu' ? 'bad' : 'warn')}</td>
        <td class="small">${dateFr(x.createdAt)}</td>
        <td><div class="row" style="gap:6px">
          <button class="btn ghost sm" data-action="user-toggle" data-id="${x.id}">${x.status === 'suspendu' ? 'Réactiver' : 'Suspendre'}</button>
          <button class="btn ghost sm" data-action="user-del" data-id="${x.id}">Supprimer</button></div></td></tr>`).join('')}
    </tbody></table></div>`);
});

let bulkSelected = [];
/* Filtre de la modération (liste déroulante) : toutes, en vedette, ou un état. */
let admFiltre = 'toutes';
document.addEventListener('change', e => {
  const s = e.target.closest('[data-adm-filtre]'); if (!s) return;
  admFiltre = s.value; render();
});
/* Mettre en vedette / retirer de la vedette (administrateur seulement ; la base le vérifie). */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-action="vedette"]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const u = Auth.current(); if (!u || u.role !== 'admin') return;
  const p = DB.findItem(DB.K.properties, b.dataset.id); if (!p) return;
  const oui = !p.vedette;
  DB.updateItem(DB.K.properties, p.id, {vedette: oui, vedetteLe: oui ? new Date().toISOString() : null});
  toast(oui ? `« ${p.title} » est en vedette sur l'accueil.` : `« ${p.title} » n'est plus en vedette.`);
  render();
}, true);
route(/^\/admin\/listings$/, () => {
  const u = Auth.guard('admin'); if (!u) return false;
  const props = DB.getData(DB.K.properties);
  const tous = [['attente', 'Reçues avant la publication immédiate'], ['publiee', 'Publiées'], ['refusee', 'Refusées'], ['pause', 'En pause'], ['brouillon', 'Brouillons'], ['archivee', 'Archivées']];
  const nbVedette = props.filter(p => p.vedette && p.listingStatus === 'publiee').length;
  const groups = admFiltre === 'vedette' ? [['vedette', 'En vedette sur l\'accueil']] : admFiltre === 'toutes' ? tous : tous.filter(([k]) => k === admFiltre);
  const filtre = `<div class="adm-filtre"><label for="adm-filtre" class="small" style="font-weight:600">Afficher</label>
    <select class="input" id="adm-filtre" data-adm-filtre>
      <option value="toutes"${admFiltre === 'toutes' ? ' selected' : ''}>Toutes les annonces (${props.length})</option>
      <option value="vedette"${admFiltre === 'vedette' ? ' selected' : ''}>En vedette (${nbVedette})</option>
      ${tous.map(([k, l]) => { const n = props.filter(p => p.listingStatus === k).length; return n ? `<option value="${k}"${admFiltre === k ? ' selected' : ''}>${esc(l)} (${n})</option>` : ''; }).join('')}
    </select>
    <span class="small muted">${icon('star', 14, true)} Les biens en vedette passent en premier sur l'accueil du site.</span></div>`;
  return shellApp(u, page('Modération des annonces', 'Les annonces sont en ligne dès leur publication. Retirez ici celles qui posent problème, et choisissez celles à mettre en vedette.') + filtre +
    groups.map(([k, label]) => {
      const list = k === 'vedette' ? props.filter(p => p.vedette && p.listingStatus === 'publiee') : props.filter(p => p.listingStatus === k);
      if (!list.length && k === 'vedette') return '<p class="muted" style="margin-top:18px">Aucun bien en vedette : l\'accueil montre les plus consultés. Choisissez-en dans « Publiées » avec le bouton « Mettre en vedette ».</p>';
      if (!list.length) return '';
      const bulk = k === 'attente';
      const selHere = bulk ? bulkSelected.filter(id => list.some(p => p.id === id)) : [];
      return `<div class="row-between" style="margin:22px 0 10px"><h3 style="margin:0">${label} <span class="muted small">(${list.length})</span></h3>
          ${bulk && selHere.length ? `<div class="row" style="gap:8px">
            <span class="small muted">${selHere.length} sélectionnée${selHere.length > 1 ? 's' : ''}</span>
            <button class="btn sm" data-action="bulk-validate">${icon('checkSquare', 15)} Valider la sélection</button>
            <button class="btn ghost sm" data-action="bulk-reject">${icon('close', 15)} Refuser la sélection</button>
          </div>` : ''}</div>
        <div class="table-wrap"><table><thead><tr>
          ${bulk ? `<th style="width:34px"><input type="checkbox" data-action="bulk-toggle-all" ${selHere.length === list.length ? 'checked' : ''} aria-label="Tout sélectionner"></th>` : ''}
          <th>Annonce</th><th>Auteur</th><th>Prix</th><th>Localisation</th><th>Actions</th></tr></thead><tbody>
        ${list.map(p => { const o = DB.findItem(DB.K.users, p.ownerId) || {};
          return `<tr>${bulk ? `<td><input type="checkbox" data-action="bulk-toggle" data-id="${p.id}" ${bulkSelected.includes(p.id) ? 'checked' : ''} aria-label="Sélectionner ${esc(p.title)}"></td>` : ''}
            <td><b class="small">${esc(p.title)}</b><div class="small muted">${esc(p.type)} · ${TRANSACTION_LABEL[p.transaction]}</div></td>
            <td class="small">${esc(displayName(o))}</td><td>${money(p.price)}</td><td class="small">${esc(p.quartier)}, ${esc(p.city)}</td>
            <td><div class="row" style="gap:6px;flex-wrap:wrap"><a class="btn ghost sm" href="#/property/${p.id}">Voir</a>
              ${p.listingStatus === 'publiee' ? `<button type="button" class="btn ghost sm btn-vedette${p.vedette ? ' on' : ''}" data-action="vedette" data-id="${p.id}" aria-pressed="${!!p.vedette}">${icon('star', 15, !!p.vedette)} ${p.vedette ? 'En vedette' : 'Mettre en vedette'}</button>` : ''}
              ${k !== 'publiee' && k !== 'vedette' ? `<button class="btn sm" data-action="validate" data-id="${p.id}">${icon('check', 15)} Valider</button>` : ''}
              ${k !== 'refusee' ? `<button class="btn ghost sm" data-action="reject" data-id="${p.id}">${icon('close', 15)} Refuser</button>` : ''}</div></td></tr>`; }).join('')}
        </tbody></table></div>`;
    }).join(''));
});

route(/^\/admin\/properties$/, () => {
  const u = Auth.guard('admin'); if (!u) return false;
  const props = DB.getData(DB.K.properties);
  return shellApp(u, page('Tous les biens', `${props.length} biens référencés sur la plateforme.`) + `
    <div class="table-wrap"><table><thead><tr><th>Bien</th><th>Propriétaire</th><th>Transaction</th><th>Prix</th><th>Statut</th><th>Annonce</th><th>Vues</th></tr></thead><tbody>
    ${props.map(p => { const o = DB.findItem(DB.K.users, p.ownerId) || {};
      return `<tr><td><b class="small">${esc(p.title)}</b><div class="small muted">${esc(p.quartier)}, ${esc(p.city)}</div></td>
        <td class="small">${esc(displayName(o))}</td><td>${TRANSACTION_LABEL[p.transaction]}</td><td>${money(p.price)}</td>
        <td>${badge(STATUS_LABEL[p.status], STATUS_TONE[p.status])}</td><td>${badge(LISTING_LABEL[p.listingStatus], LISTING_TONE[p.listingStatus])}</td>
        <td>${p.views || 0}</td></tr>`; }).join('')}</tbody></table></div>`);
});



route(/^\/admin\/reports$/, () => {
  const u = Auth.guard('admin'); if (!u) return false;
  const props = DB.getData(DB.K.properties), users = DB.getData(DB.K.users), pays = DB.getData(DB.K.payments);
  const byRegion = Object.entries(props.reduce((a, p) => (a[p.region] = (a[p.region] || 0) + 1, a), {}));
  const revenueByType = Object.entries(pays.filter(p => p.status === 'paye').reduce((a, p) => (a[p.type] = (a[p.type] || 0) + p.amount, a), {}));
  return shellApp(u, page('Statistiques', 'Lecture consolidée de l\'activité.') + `
    <div class="two-col">
      <div class="card"><h3>Biens par région</h3>${barChart(byRegion.map(([r, n]) => [r.slice(0, 7), n]))}</div>
      <div class="card"><h3>Revenus par type</h3>${donutList(revenueByType.map(([t, v]) => [t + ' — ' + money(v), Math.round(v / 1000)]))}</div>
    </div>
    <div class="two-col" style="margin-top:18px">
      <div class="card"><h3>Comptes par rôle</h3>${donutList(Object.entries(users.reduce((a, x) => (a[x.role] = (a[x.role] || 0) + 1, a), {})))}</div>
      <div class="card"><h3>Transactions par type de bien</h3>${barChart(Object.entries(props.reduce((a, p) => (a[p.type] = (a[p.type] || 0) + 1, a), {})).map(([t, n]) => [t.slice(0, 6), n]))}</div>
    </div>`);
});

route(/^\/admin\/settings$/, () => {
  const u = Auth.guard('admin'); if (!u) return false;
  return shellApp(u, page('Paramètres', 'Modèle économique et sécurité de la plateforme.') + `
    <div class="two-col">
      <div class="card"><h3>Modèle économique</h3>
        <p class="small">DEUKSIL est <b>gratuit</b> : aucun frais d'inscription, aucun abonnement et aucune commission sur les loyers ou les ventes.</p>
        <p class="small muted">Les comptes sont actifs dès leur création. Les paiements visibles dans la plateforme sont ceux que les propriétaires et agences encaissent auprès de leurs propres locataires et clients.</p></div>
      <div class="card"><h3>Données et sauvegardes</h3>
        <p class="small muted">Les données sont enregistrées dans la base Supabase de DEUKSIL ; chaque compte ne voit que ce que les règles de sécurité de la base lui autorisent. Les sauvegardes et exports se font depuis le tableau de bord Supabase (voir README_SUPABASE.md).</p></div>
    </div>`);
});
