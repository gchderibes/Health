/* ==========================================================================
   Moteur de l'app
   - garde les données sur le téléphone (localStorage) pour un affichage immédiat
   - les synchronise avec le dépôt privé GitHub « Health-data » (fichier data.json)
   - fournit à app.js / forms.js / dictee.js les mêmes fonctions qu'avant
     (dash.calc, dash.draw, dash.data, claude.use('db'))
   ========================================================================== */
(function () {
  'use strict';

  const DEPOT = 'gchderibes/Health-data';
  const FICHIER = 'data.json';
  const BRANCHE = 'main';
  const COLLS = ['pesees', 'mensurations', 'oura', 'journal', 'seances', 'repas', 'seances_mois'];
  const CLES = {base: 'sante.base', sha: 'sante.sha', ops: 'sante.ops', jeton: 'sante.jeton', synchro: 'sante.synchro', oura: 'sante.oura_lance'};

  /* ---------- Stockage local ---------- */
  const lire_ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const ecrire_ls = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage plein ou indisponible */ } };
  const vide = () => { const o = {format: 1}; COLLS.forEach((c) => { o[c] = {}; }); return o; };
  const normaliser = (d) => {
    const o = vide();
    if (d && typeof d === 'object') COLLS.forEach((c) => { if (d[c] && typeof d[c] === 'object' && !Array.isArray(d[c])) o[c] = d[c]; });
    return o;
  };
  const copie = (o) => JSON.parse(JSON.stringify(o));

  function appliquer(data, ops) {
    ops.forEach((o) => {
      if (!o || !COLLS.includes(o.c) || !o.id) return;
      const col = data[o.c] || (data[o.c] = {});
      if (o.t === 'set') col[o.id] = copie(o.row);
      else if (o.t === 'upd') { if (col[o.id]) Object.assign(col[o.id], copie(o.row)); }
      else if (o.t === 'del') delete col[o.id];
    });
    return data;
  }

  let base = normaliser(lire_ls(CLES.base, null)); // dernier état connu du dépôt
  let ops = lire_ls(CLES.ops, []);                   // modifications pas encore envoyées
  if (!Array.isArray(ops)) ops = [];
  let sha = lire_ls(CLES.sha, null);
  let etat = appliquer(copie(base), ops);
  const jeton = () => lire_ls(CLES.jeton, '') || '';
  // Données prêtes à afficher : déjà synchronisées une fois, ou pas encore de clé (saisie hors ligne)
  let pret = lire_ls(CLES.synchro, null) != null || ops.length > 0 || !jeton();

  /* ---------- Moteur d'affichage (remplace dash) ---------- */
  const calcs = {}, dessins = {}, memo = {};
  function executer(nom) {
    const fn = dessins[nom];
    if (!fn) return;
    document.querySelectorAll('[data-draw="' + nom + '"]').forEach((el) => {
      try { fn(el); } catch (e) { console.error('Affichage ' + nom, e); }
    });
  }
  function rafraichir() {
    Object.keys(memo).forEach((k) => { delete memo[k]; });
    Object.keys(dessins).forEach(executer);
  }

  window.dash = {
    colors: ['#3b6fd4', '#e0892c', '#2a9d8f', '#c4497e', '#7b5fd1', '#8c9b2e', '#8a867c'],
    calc(nom, def) { calcs[nom] = def; },
    data(nom) {
      if (!pret) return {status: 'loading'};
      if (nom in memo) return memo[nom];
      let r;
      try {
        if (COLLS.includes(nom)) {
          r = {status: 'ok', data: Object.entries(etat[nom] || {}).map(([id, row]) => Object.assign({id}, row))};
        } else if (calcs[nom]) {
          const entrees = calcs[nom].inputs.map((i) => { const d = window.dash.data(i); return d.status === 'ok' ? d.data : []; });
          r = {status: 'ok', data: calcs[nom].fn(...entrees)};
        } else r = {status: 'missing'};
      } catch (e) { console.error('Calcul ' + nom, e); r = {status: 'error'}; }
      memo[nom] = r;
      return r;
    },
    draw(nom, fn) { if (fn) dessins[nom] = fn; executer(nom); },
    setLink(id) { try { history.replaceState(null, '', '#' + id); } catch (e) { /* rien */ } }
  };

  /* ---------- Base de données (remplace claude.use('db')) ---------- */
  const chemin = (p) => { const s = String(p).split('/').filter(Boolean); return {c: s[2], id: s[3]}; };
  const nouvelId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  function operation(o) {
    if (!COLLS.includes(o.c) || !o.id) throw new Error('Chemin inconnu');
    o.at = new Date().toISOString();
    ops.push(o);
    ecrire_ls(CLES.ops, ops);
    appliquer(etat, [o]);
    pret = true;
    rafraichir();
    statut(jeton() ? 'attente' : 'sansjeton');
    planifier();
  }
  const db = {
    doc(p) {
      const {c, id} = chemin(p);
      return {
        set: async (row) => operation({t: 'set', c, id, row: copie(row)}),
        update: async (patch) => operation({t: 'upd', c, id, row: copie(patch)}),
        delete: async () => operation({t: 'del', c, id})
      };
    },
    collection(p) {
      const {c} = chemin(p);
      return {add: async (row) => { const id = nouvelId(); operation({t: 'set', c, id, row: copie(row)}); return {id}; }};
    }
  };
  window.claude = {use: async (k) => (k === 'db' ? db : null)};

  /* ---------- GitHub ---------- */
  const b64versTexte = (b) => new TextDecoder().decode(Uint8Array.from(atob(String(b).replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  const texteVersB64 = (t) => {
    const o = new TextEncoder().encode(t);
    let s = '';
    for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode.apply(null, o.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const URL_API = 'https://api.github.com/repos/' + DEPOT + '/contents/' + FICHIER;
  const entetes = (cle, brut) => ({
    Authorization: 'Bearer ' + cle,
    Accept: brut ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  });
  function erreurHttp(r) {
    if (r.status === 401) return new Error('Clé refusée par GitHub (invalide ou expirée).');
    if (r.status === 403) return new Error('Clé sans accès en écriture au dépôt Health-data.');
    if (r.status === 404) return new Error('Dépôt Health-data introuvable avec cette clé.');
    return new Error('GitHub a répondu ' + r.status + '.');
  }

  async function lireDepot(cle) {
    const r = await fetch(URL_API + '?ref=' + BRANCHE, {headers: entetes(cle), cache: 'no-store'});
    if (r.status === 404) {
      // Le fichier n'existe pas encore : on vérifie que le dépôt, lui, est accessible
      const d = await fetch('https://api.github.com/repos/' + DEPOT, {headers: entetes(cle), cache: 'no-store'});
      if (!d.ok) throw erreurHttp(d);
      return {sha: null, data: vide()};
    }
    if (!r.ok) throw erreurHttp(r);
    const j = await r.json();
    let texte;
    if (j.content && j.encoding === 'base64') texte = b64versTexte(j.content);
    else {
      const brut = await fetch(URL_API + '?ref=' + BRANCHE, {headers: entetes(cle, true), cache: 'no-store'});
      if (!brut.ok) throw erreurHttp(brut);
      texte = await brut.text();
    }
    let data;
    try { data = JSON.parse(texte); } catch (e) { throw new Error('Le fichier data.json du dépôt est illisible.'); }
    return {sha: j.sha, data: normaliser(data)};
  }

  async function ecrireDepot(cle, data, shaActuel, n) {
    const corps = {
      message: 'App : ' + n + ' modification' + (n > 1 ? 's' : ''),
      content: texteVersB64(JSON.stringify(data, null, 1) + '\n'),
      branch: BRANCHE
    };
    if (shaActuel) corps.sha = shaActuel;
    const r = await fetch(URL_API, {method: 'PUT', headers: Object.assign({'Content-Type': 'application/json'}, entetes(cle)), body: JSON.stringify(corps)});
    if (r.status === 409 || r.status === 422) return null; // quelqu'un a écrit entre-temps : on recommence
    if (!r.ok) throw erreurHttp(r);
    const j = await r.json();
    return j.content.sha;
  }

  /* ---------- Import Oura à la demande ---------- */
  // Si la nuit du jour manque, l'app lance le programme d'import (GitHub Actions),
  // au plus une fois toutes les 20 minutes, puis récupère le résultat.
  const URL_IMPORT = 'https://api.github.com/repos/' + DEPOT + '/actions/workflows/oura.yml/dispatches';
  let ouraEtat = '';
  const aujourdhuiParis = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'Europe/Paris'});
  const nuitManquante = () => { const o = (etat.oura || {})[aujourdhuiParis()]; return !o || o.readiness == null || o.sommeil_h == null; };
  async function lancerImportOura(force) {
    const cle = jeton();
    if (!cle) return false;
    if (!force) {
      if (!nuitManquante()) return false;
      const dernier = lire_ls(CLES.oura, 0);
      if (Date.now() - dernier < 20 * 60 * 1000) return false;
    }
    ecrire_ls(CLES.oura, Date.now());
    try {
      const r = await fetch(URL_IMPORT, {method: 'POST', headers: Object.assign({'Content-Type': 'application/json'}, entetes(cle)), body: JSON.stringify({ref: BRANCHE})});
      if (r.status === 204) {
        ouraEtat = 'Import Oura lancé à ' + heure(Date.now()) + ', résultat dans environ une minute.';
        statut(dernierStatut);
        [75, 150].forEach((sec) => setTimeout(synchroniser, sec * 1000));
        return true;
      }
      ouraEtat = r.status === 403 || r.status === 404
        ? 'Import Oura immédiat impossible : la clé n’a pas la permission « Actions : Read and write ».'
        : 'Import Oura non lancé (GitHub a répondu ' + r.status + ').';
    } catch (e) { ouraEtat = 'Import Oura non lancé (pas de réseau).'; }
    statut(dernierStatut);
    return false;
  }

  /* ---------- Synchronisation ---------- */
  let enCours = false, encore = false, minuteur = null, dernierStatut = 'ok', derniereErreur = '';
  function planifier() { clearTimeout(minuteur); minuteur = setTimeout(synchroniser, 700); }

  async function synchroniser() {
    const cle = jeton();
    if (!cle) { statut('sansjeton'); return; }
    if (enCours) { encore = true; return; }
    enCours = true;
    statut('encours');
    try {
      let fini = false;
      for (let essai = 0; essai < 4 && !fini; essai++) {
        const distant = await lireDepot(cle);
        const envoyes = ops.slice();
        if (!envoyes.length) { base = distant.data; sha = distant.sha; fini = true; break; }
        const fusion = appliquer(copie(distant.data), envoyes);
        const nouveauSha = await ecrireDepot(cle, fusion, distant.sha, envoyes.length);
        if (nouveauSha === null) continue;
        base = fusion; sha = nouveauSha;
        ops = ops.slice(envoyes.length);
        fini = true;
      }
      if (!fini) throw new Error('Conflit d’écriture répété, nouvel essai plus tard.');
      ecrire_ls(CLES.base, base); ecrire_ls(CLES.sha, sha); ecrire_ls(CLES.ops, ops); ecrire_ls(CLES.synchro, Date.now());
      etat = appliquer(copie(base), ops);
      pret = true;
      rafraichir();
      statut(ops.length ? 'attente' : 'ok');
      lancerImportOura(false);
    } catch (e) {
      derniereErreur = e && e.message ? e.message : String(e);
      const horsLigne = navigator.onLine === false || /Failed to fetch|NetworkError|Load failed/i.test(derniereErreur);
      if (!pret) { pret = true; rafraichir(); }
      statut(horsLigne ? 'horsligne' : 'erreur');
    }
    enCours = false;
    if (encore) { encore = false; synchroniser(); }
  }

  /* ---------- Indicateur de synchronisation ---------- */
  function heure(t) { return t ? new Date(t).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'}) : ''; }
  function texteStatut(s) {
    const n = ops.length, attente = n + ' modif. en attente';
    switch (s) {
      case 'ok': return 'Synchronisé ' + heure(lire_ls(CLES.synchro, null));
      case 'encours': return 'Synchronisation…';
      case 'attente': return attente;
      case 'horsligne': return 'Hors ligne' + (n ? ' · ' + attente : '');
      case 'sansjeton': return 'Non connecté';
      default: return 'Erreur de synchro';
    }
  }
  function statut(s) {
    dernierStatut = s;
    const el = document.getElementById('sync');
    if (el) {
      el.dataset.etat = s;
      const t = document.getElementById('sync-texte');
      if (t) t.textContent = texteStatut(s);
    }
    const r = document.getElementById('reg-etat');
    if (r) {
      let txt = texteStatut(s) + '.';
      if (s === 'erreur') txt += ' ' + derniereErreur;
      if (s === 'sansjeton') txt = 'Ce téléphone n’est pas encore relié à ton dépôt de données. Ce que tu saisis est gardé ici en attendant.';
      if (s === 'horsligne') txt += ' Tout sera envoyé au retour du réseau.';
      if (ouraEtat && s !== 'sansjeton') txt += ' ' + ouraEtat;
      r.textContent = txt;
    }
  }

  /* ---------- Réglages ---------- */
  async function definirJeton(cle) {
    cle = String(cle || '').trim();
    if (!cle) throw new Error('Colle la clé d’accès.');
    await lireDepot(cle); // test : lève une erreur si la clé ne convient pas
    ecrire_ls(CLES.jeton, cle);
    await synchroniser();
  }
  function oublierJeton() {
    ecrire_ls(CLES.jeton, null);
    statut('sansjeton');
  }
  async function exporter() {
    const nom = 'sante-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json';
    const texte = JSON.stringify(etat, null, 1);
    try {
      const f = new File([texte], nom, {type: 'application/json'});
      if (navigator.canShare && navigator.canShare({files: [f]})) { await navigator.share({files: [f], title: nom}); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texte], {type: 'application/json'}));
    a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
  }

  window.sante = {synchroniser, definirJeton, oublierJeton, exporter, rafraichir, statut: () => dernierStatut, jeton};

  /* ---------- Démarrage (appelé après le chargement des autres scripts) ---------- */
  window.sante.demarrer = function () {
    // Graphiques des onglets cachés : redessinés à l'ouverture de l'onglet et au changement de taille
    document.querySelectorAll('.sc-tab').forEach((b) => b.addEventListener('click', () => requestAnimationFrame(rafraichir)));
    let rz = null;
    let largeur = window.innerWidth;
    window.addEventListener('resize', () => {
      if (window.innerWidth === largeur) return; // le clavier iPhone change la hauteur, pas la largeur
      largeur = window.innerWidth;
      clearTimeout(rz); rz = setTimeout(rafraichir, 200);
    });

    const dlg = document.getElementById('reglages');
    const ouvrir = () => { statut(dernierStatut); if (dlg && dlg.showModal) dlg.showModal(); else if (dlg) dlg.setAttribute('open', ''); };
    const btn = document.getElementById('sync');
    if (btn) btn.addEventListener('click', ouvrir);
    const msg = document.getElementById('reg-msg');
    const dire = (t, ok) => { if (!msg) return; msg.hidden = !t; msg.textContent = t || ''; msg.className = 'sc-msg ' + (ok ? 'sc-ok' : 'sc-err'); };
    const champ = document.getElementById('reg-token');
    const enreg = document.getElementById('reg-enregistrer');
    if (enreg) enreg.addEventListener('click', async () => {
      enreg.disabled = true; dire('Vérification…', true);
      try { await definirJeton(champ ? champ.value : ''); if (champ) champ.value = ''; dire('Connecté. Tes données sont synchronisées.', true); }
      catch (e) { dire(e.message || String(e), false); }
      enreg.disabled = false;
    });
    const s = document.getElementById('reg-synchro');
    if (s) s.addEventListener('click', () => synchroniser());
    const io = document.getElementById('reg-oura');
    if (io) io.addEventListener('click', async () => { io.disabled = true; const ok = await lancerImportOura(true); dire(ok ? 'Import Oura lancé : les données arrivent dans environ une minute.' : ouraEtat, ok); io.disabled = false; });
    const x = document.getElementById('reg-export');
    if (x) x.addEventListener('click', () => exporter());
    const o = document.getElementById('reg-oublier');
    if (o) o.addEventListener('click', () => { oublierJeton(); dire('Clé retirée de ce téléphone.', true); });

    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') synchroniser(); });
    window.addEventListener('online', () => synchroniser());

    rafraichir();
    if (jeton()) synchroniser(); else { statut('sansjeton'); ouvrir(); }

    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  };
})();
