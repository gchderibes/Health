/* ==========================================================================
   Séances : saisie par exercices, séance suggérée, historique, progression.
   Une séance = {date, heure, duree_min, rpe, kcal, statut, notes,
                 exercices: [{groupe, exercice, series, reps, charge} |
                             {groupe: 'Cardio', exercice, minutes, km}]}
   ========================================================================== */

/* ---------- Catalogue (du plus courant au moins courant) ---------- */
window.GROUPES_MUSCU = ['Pecs', 'Dos', 'Épaules', 'Biceps', 'Triceps', 'Abdos', 'Jambes', 'Cardio'];
window.EXOS = {
  'Pecs': ['Développé couché', 'Développé incliné haltères', 'Développé couché haltères', 'Développé incliné barre', 'Écarté poulie (vis-à-vis)', 'Écarté poulie basse', 'Pec deck', 'Écarté haltères', 'Dips', 'Pompes', 'Chest press machine'],
  'Dos': ['Tractions', 'Tirage vertical', 'Rowing barre', 'Tirage horizontal assis', 'Rowing haltère', 'Soulevé de terre', 'Pull-over poulie', 'Rowing machine', 'Shrugs', 'Extensions lombaires'],
  'Épaules': ['Développé militaire', 'Développé haltères assis', 'Développé épaules machine', 'Élévations latérales', 'Élévations latérales poulie', 'Élévations frontales', 'Oiseau', 'Face pull', 'Arnold press', 'Rowing menton'],
  'Biceps': ['Curl barre', 'Curl haltères', 'Curl marteau', 'Curl incliné', 'Curl pupitre', 'Curl poulie', 'Curl concentré'],
  'Triceps': ['Extension poulie corde', 'Barre au front', 'Dips', 'Extension nuque haltère', 'Développé couché prise serrée', 'Extension poulie barre', 'Kickback'],
  'Abdos': ['Crunch', 'Gainage (planche)', 'Relevés de jambes', 'Crunch poulie', 'Roue abdominale', 'Russian twist', 'Gainage latéral'],
  'Jambes': ['Squat', 'Presse à cuisses', 'Fentes', 'Leg extension', 'Leg curl', 'Soulevé de terre roumain', 'Hip thrust', 'Hack squat', 'Goblet squat', 'Mollets debout'],
  'Cardio': ['Course', 'Tapis de course', 'Vélo', 'Rameur', 'Elliptique', 'Sprints', 'Corde à sauter', 'HIIT', 'Marche rapide', 'Surf', 'Mobilité / étirements']
};
const estCardio = (g) => g === 'Cardio';
// Séries × répétitions par défaut : 2 premiers exercices de base 4×8, isolation 3×12, abdos 3×15
function scDefaut(groupe, exercice) {
  if (estCardio(groupe)) return {minutes: 20};
  if (groupe === 'Abdos') return {series: 3, reps: 15};
  if (groupe === 'Biceps' || groupe === 'Triceps') return {series: 3, reps: 10};
  const i = (EXOS[groupe] || []).indexOf(exercice);
  return i >= 0 && i < 2 ? {series: 4, reps: 8} : {series: 3, reps: 12};
}
// Valeurs par défaut complétées par la dernière performance (sans écraser par des vides)
window.scFusion = (base, d) => {
  const o = Object.assign({}, base);
  if (d) ['series', 'reps', 'charge', 'minutes', 'km'].forEach((k) => { if (d[k] != null) o[k] = d[k]; });
  return o;
};
const arrondi = (kg) => Math.round(kg * 2) / 2;
const e1rm = (charge, reps) => (charge && reps ? charge * (1 + Math.min(reps, 15) / 30) : null); // formule d'Epley

/* ---------- Historique par exercice ---------- */
dash.calc('exos_hist', {
  inputs: ['seances_c'],
  title: 'Historique des exercices',
  description: 'Pour chaque exercice : les séances faites, séries, répétitions, charge et 1RM estimé (Epley).',
  fn: (seances_c) => {
    const H = {}, ordre = {};
    let n = 0;
    // Ordre d'affichage : séance la plus récente d'abord, puis ordre des exercices dans la séance
    (seances_c || []).filter((s) => s.statut === 'faite').slice().reverse().forEach((s) => s.exercices.forEach((e) => { if (!(e.exercice in ordre)) ordre[e.exercice] = n++; }));
    (seances_c || []).filter((s) => s.statut === 'faite').forEach((s) => s.exercices.forEach((e) => {
      const k = e.exercice;
      (H[k] = H[k] || {exercice: k, groupe: e.groupe, seances: []}).seances.push({
        date: s.date, series: scN(e.series), reps: scN(e.reps), charge: scN(e.charge), minutes: scN(e.minutes), km: scN(e.km),
        rpe: s.rpe, e1rm: e1rm(scN(e.charge), scN(e.reps))});
    }));
    return Object.values(H).map((h) => ({...h, derniere: h.seances[h.seances.length - 1].date}))
      .sort((a, b) => ordre[a.exercice] - ordre[b.exercice]);
  }
});
const scHist = () => { const d = dash.data('exos_hist'); return d.status === 'ok' && d.data ? d.data : []; };
function scDernierePerf(exercice) {
  const h = scHist().find((x) => x.exercice === exercice);
  if (!h) return null;
  const avec = h.seances.filter((x) => x.series != null || x.reps != null || x.charge != null || x.minutes != null);
  return avec.length ? avec[avec.length - 1] : h.seances[h.seances.length - 1];
}
function scExosDuGroupe(groupe) {
  const recents = scHist().filter((h) => h.groupe === groupe).map((h) => h.exercice);
  const autres = (EXOS[groupe] || []).filter((e) => !recents.includes(e));
  return {recents, autres};
}

/* ---------- Séance suggérée ---------- */
dash.calc('suggestion', {
  inputs: ['seances_c', 'oura_j', 'exos_hist'],
  title: 'Séance suggérée',
  description: 'Les groupes travaillés il y a le plus longtemps (associations classiques), les exercices récents de ces groupes et leurs dernières charges, adaptés à la note de préparation Oura.',
  fn: (seances_c, oura_j, exos_hist) => {
    const today = scToday();
    const faites = (seances_c || []).filter((s) => s.statut === 'faite' && s.date <= today);
    const der = {};
    faites.forEach((s) => (s.exercices.length ? s.groupes : [s.type]).forEach((g) => {
      const k = g === 'Cardio / jambes' ? 'Jambes' : g === 'Pecs + biceps' ? 'Pecs' : g === 'Dos + abdos' ? 'Dos' : g;
      der[k] = s.date;
    }));
    const COMBOS = [['Pecs', 'Triceps'], ['Dos', 'Biceps'], ['Épaules', 'Abdos'], ['Jambes', 'Abdos']];
    const combo = COMBOS.slice().sort((a, b) => ((der[a[0]] || '') < (der[b[0]] || '') ? -1 : 1))[0];
    const ilYa = der[combo[0]] ? Math.round((Date.parse(today) - Date.parse(der[combo[0]])) / 864e5) : null;
    let R = null;
    for (let i = (oura_j || []).length - 1; i >= 0; i--) if (oura_j[i].readiness != null) { if (oura_j[i].date >= scAdd(today, -1)) R = oura_j[i].readiness; break; }
    const hist = exos_hist || [];
    const derniere = (ex) => { const h = hist.find((x) => x.exercice === ex); if (!h) return null; const a = h.seances.filter((x) => x.charge != null || x.series != null); return a.length ? a[a.length - 1] : null; };

    if (R != null && R < 60) {
      return [{groupes: ['Cardio', 'Abdos'], titre: 'récupération active', mode: 'leger', R, ilYa: null,
        raison: 'Préparation ' + R + ' : récupération active plutôt que musculation lourde.',
        exos: [{groupe: 'Cardio', exercice: 'Vélo', minutes: 30}, {groupe: 'Cardio', exercice: 'Mobilité / étirements', minutes: 15}, {groupe: 'Abdos', exercice: 'Gainage (planche)', series: 3, reps: 45}]}];
    }
    const allege = R != null && R < 70;
    const exos = [];
    combo.forEach((g, gi) => {
      const n = gi === 0 ? 3 : 2;
      const recents = hist.filter((h) => h.groupe === g).map((h) => h.exercice);
      const choix = [...new Set([...recents, ...(EXOS[g] || [])])].slice(0, n);
      choix.forEach((ex) => {
        const d = derniere(ex), base = scDefaut(g, ex);
        const l = {groupe: g, exercice: ex, series: d && d.series != null ? d.series : base.series, reps: d && d.reps != null ? d.reps : base.reps};
        if (d && d.charge != null) {
          // Progression : +2,5 kg (+1 kg sous 20 kg) si la dernière séance n'était pas à fond
          const pas = d.charge >= 20 ? 2.5 : 1;
          l.charge = allege ? arrondi(d.charge * 0.9) : (d.rpe != null && d.rpe <= 8 ? arrondi(d.charge + pas) : d.charge);
        }
        if (allege && l.series > 2) l.series -= 1;
        exos.push(l);
      });
    });
    const titre = combo.map((g) => g.toLowerCase()).join(' et ');
    return [{groupes: combo, titre, mode: allege ? 'allege' : 'normal', R, ilYa,
      raison: (ilYa != null ? 'Dernière séance de ' + combo[0].toLowerCase() + ' il y a ' + ilYa + ' j' : combo[0] + ' pas encore travaillé')
        + (R != null ? ' · préparation ' + R + (allege ? ' : volume et charges réduits' : '') : '') + '.',
      exos}];
  }
});

/* ---------- Formulaire : lignes d'exercices ---------- */
const scLignes = () => document.getElementById('seance-exos');
function scOptionsExos(select, groupe, valeur) {
  select.replaceChildren();
  const {recents, autres} = scExosDuGroupe(groupe);
  const ajoute = (parent, ex) => { const o = document.createElement('option'); o.value = ex; o.textContent = ex; parent.append(o); };
  if (recents.length) { const g = document.createElement('optgroup'); g.label = 'Récents'; recents.forEach((e) => ajoute(g, e)); select.append(g); }
  if (autres.length) { const g = document.createElement('optgroup'); g.label = recents.length ? 'Autres exercices' : 'Exercices'; autres.forEach((e) => ajoute(g, e)); select.append(g); }
  if (valeur && ![...select.options].some((o) => o.value === valeur)) ajoute(select, valeur);
  const o = document.createElement('option'); o.value = '__autre'; o.textContent = 'Autre…'; select.append(o);
  select.value = valeur || (recents[0] || autres[0] || '__autre');
}
function scAstuce(ligne) {
  const ex = ligne.querySelector('[name="exo"]').value;
  const p = ligne.querySelector('.sc-exo-astuce');
  const d = ex && ex !== '__autre' ? scDernierePerf(ex) : null;
  if (!d) { p.textContent = ''; return; }
  const bits = [];
  if (d.series != null || d.reps != null) bits.push((d.series ?? '?') + ' × ' + (d.reps ?? '?'));
  if (d.charge != null) bits.push(scFmt(d.charge, Number.isInteger(d.charge) ? 0 : 1) + ' kg');
  if (d.minutes != null) bits.push(d.minutes + ' min');
  if (d.km != null) bits.push(scFmt(d.km, 1) + ' km');
  p.textContent = 'Dernière fois (' + scDate(d.date) + ') : ' + (bits.join(' · ') || 'sans détail');
}
function scChampsLigne(ligne) {
  const cardio = estCardio(ligne.querySelector('[name="groupe"]').value);
  ligne.querySelectorAll('.sc-exo-muscu').forEach((x) => { x.hidden = cardio; });
  ligne.querySelectorAll('.sc-exo-cardio').forEach((x) => { x.hidden = !cardio; });
}
const champ = (nom, label, mode, cls) => `<label class="sc-exo-champ ${cls}"><span>${label}</span><input type="text" inputmode="${mode}" name="${nom}" autocomplete="off"></label>`;
// Ajoute une ligne. v : valeurs ; suggeree : valeurs affichées en transparence (placeholder)
window.scAjouterLigne = function (v, suggeree) {
  v = v || {};
  const ligne = document.createElement('div');
  ligne.className = 'sc-exo' + (suggeree ? ' sc-suggere' : '');
  ligne.innerHTML = `
    <div class="sc-exo-haut">
      <select class="dash-select" name="groupe" aria-label="Groupe musculaire">${GROUPES_MUSCU.map((g) => `<option>${g}</option>`).join('')}</select>
      <select class="dash-select" name="exo" aria-label="Exercice"></select>
      <button type="button" class="sc-exo-suppr" aria-label="Retirer cet exercice">×</button>
    </div>
    <input type="text" class="sc-exo-autre" name="exo_autre" placeholder="Nom de l’exercice" maxlength="40" autocomplete="off" hidden>
    <div class="sc-exo-bas">
      ${champ('series', 'Séries', 'numeric', 'sc-exo-muscu')}${champ('reps', 'Reps', 'numeric', 'sc-exo-muscu')}${champ('charge', 'Kg', 'decimal', 'sc-exo-muscu')}
      ${champ('minutes', 'Min', 'numeric', 'sc-exo-cardio')}${champ('km', 'Km', 'decimal', 'sc-exo-cardio')}
    </div>
    <p class="sc-exo-astuce"></p>`;
  const gSel = ligne.querySelector('[name="groupe"]'), eSel = ligne.querySelector('[name="exo"]'), autre = ligne.querySelector('[name="exo_autre"]');
  gSel.value = GROUPES_MUSCU.includes(v.groupe) ? v.groupe : 'Pecs';
  scOptionsExos(eSel, gSel.value, v.exercice);
  scChampsLigne(ligne);
  const remplir = (vals, commePlaceholder) => ['series', 'reps', 'charge', 'minutes', 'km'].forEach((k) => {
    const el = ligne.querySelector(`[name="${k}"]`);
    const x = vals[k] == null ? '' : String(vals[k]).replace('.', ',');
    if (commePlaceholder) { el.placeholder = x; el.value = ''; } else { el.value = x; el.placeholder = ''; }
  });
  remplir(v, !!suggeree);
  const activer = () => {
    if (!ligne.classList.contains('sc-suggere')) return;
    ligne.classList.remove('sc-suggere');
    ligne.querySelectorAll('input[name]').forEach((el) => { if (!el.value && el.placeholder && el.name !== 'exo_autre') { el.value = el.placeholder; } el.placeholder = ''; });
    scMajBandeau();
  };
  ligne.addEventListener('focusin', activer);
  ligne.addEventListener('change', activer);
  gSel.addEventListener('change', () => {
    scOptionsExos(eSel, gSel.value);
    autre.hidden = eSel.value !== '__autre';
    scChampsLigne(ligne);
    remplir(scFusion(scDefaut(gSel.value, eSel.value), scDernierePerf(eSel.value)), false);
    scAstuce(ligne);
  });
  eSel.addEventListener('change', () => {
    autre.hidden = eSel.value !== '__autre';
    if (!autre.hidden) autre.focus();
    const d = scDernierePerf(eSel.value);
    remplir(scFusion(scDefaut(gSel.value, eSel.value), d), false);
    scAstuce(ligne);
  });
  ligne.querySelector('.sc-exo-suppr').addEventListener('click', () => { ligne.remove(); scMajBandeau(); });
  scLignes().append(ligne);
  scAstuce(ligne);
  return ligne;
};

/* ---------- Bandeau de suggestion ---------- */
let scSuggestionVue = false; // la suggestion n'est posée qu'une fois par ouverture de page
function scPoserSuggestion() {
  const conteneur = scLignes();
  if (!conteneur) return;
  const d = dash.data('suggestion');
  const sug = d.status === 'ok' && d.data && d.data[0];
  if (!sug) return;
  conteneur.querySelectorAll('.sc-suggere').forEach((l) => l.remove());
  if (!conteneur.querySelector('.sc-exo')) sug.exos.forEach((e) => scAjouterLigne(e, true));
  document.querySelectorAll('#seance-sug-titre').forEach((t) => { t.textContent = 'Séance suggérée : ' + sug.titre; });
  document.querySelectorAll('#seance-sug-raison').forEach((t) => { t.textContent = sug.raison + ' Touche une ligne pour la garder, ou « Je fais cette séance ».'; });
  scMajBandeau();
}
window.scMajBandeau = function () {
  const b = document.getElementById('seance-sug');
  if (b) b.hidden = !scLignes().querySelector('.sc-suggere');
};
dash.draw('seance-suggestion', () => {
  if (!scSuggestionVue) {
    const d = dash.data('suggestion');
    if (d.status === 'ok' && d.data && d.data[0]) { scSuggestionVue = true; scPoserSuggestion(); }
  }
});
document.querySelectorAll('#seance-sug-ok').forEach((b) => b.addEventListener('click', () => {
  scLignes().querySelectorAll('.sc-suggere').forEach((l) => l.dispatchEvent(new Event('change')));
}));
document.querySelectorAll('#seance-ajouter-exo').forEach((b) => b.addEventListener('click', () => {
  // Nouvelle ligne : même groupe que la dernière ligne gardée
  const gardees = [...scLignes().querySelectorAll('.sc-exo:not(.sc-suggere)')];
  const g = gardees.length ? gardees[gardees.length - 1].querySelector('[name="groupe"]').value : 'Pecs';
  const deja = gardees.map((l) => l.querySelector('[name="exo"]').value);
  const {recents, autres} = scExosDuGroupe(g);
  const ex = [...recents, ...autres].find((e) => !deja.includes(e)) || recents[0] || autres[0];
  const d = scDernierePerf(ex);
  const l = scAjouterLigne(Object.assign({groupe: g, exercice: ex}, scFusion(scDefaut(g, ex), d)), false);
  l.querySelector('[name="groupe"]').focus();
}));

/* ---------- Enregistrement ---------- */
(function () {
  const f = document.getElementById('form-seance');
  if (!f) return;
  const jour = f.elements.namedItem('jour');
  if (jour && !jour.value) jour.value = scToday();
  const msgs = (w, texte) => ['ok', 'bad', 'fail'].forEach((m) => document.querySelectorAll('#seance-' + m).forEach((p) => { p.hidden = m !== w; if (m === w && texte) p.textContent = texte; }));
  f.addEventListener('input', () => msgs(null));
  const num = (s) => { const t = String(s == null ? '' : s).trim().replace(/\s/g, '').replace(',', '.'); if (t === '') return undefined; const v = Number(t); return isFinite(v) ? v : NaN; };
  const ok = (v, a, b) => v === undefined || (isFinite(v) && v >= a && v <= b);
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const g = (n) => { const el = f.elements.namedItem(n); return el ? el.value : ''; };
    const d = g('jour');
    if (!(jour && jour.value && jour.validity.valid && scISO.test(d))) { msgs('bad', 'Indique la date de la séance.'); return; }
    const exercices = [];
    let erreur = '';
    scLignes().querySelectorAll('.sc-exo:not(.sc-suggere)').forEach((l) => {
      const q = (n) => l.querySelector(`[name="${n}"]`).value;
      const groupe = q('groupe');
      let exercice = q('exo') === '__autre' ? q('exo_autre').trim() : q('exo');
      if (!exercice) { erreur = 'Donne un nom à l’exercice « Autre ».'; return; }
      if (estCardio(groupe)) {
        const minutes = num(q('minutes')), km = num(q('km'));
        if (!ok(minutes, 1, 300) || !ok(km, 0, 100)) { erreur = 'Cardio : durée entre 1 et 300 min, distance entre 0 et 100 km.'; return; }
        exercices.push(Object.fromEntries(Object.entries({groupe, exercice, minutes, km}).filter(([, v]) => v !== undefined)));
      } else {
        const series = num(q('series')), reps = num(q('reps')), charge = num(q('charge'));
        if (!ok(series, 1, 20) || !ok(reps, 1, 200) || !ok(charge, 0, 500)) { erreur = 'Vérifie les chiffres : séries entre 1 et 20, répétitions entre 1 et 200, charge entre 0 et 500 kg.'; return; }
        exercices.push(Object.fromEntries(Object.entries({groupe, exercice, series, reps, charge: charge === undefined ? undefined : Math.round(charge * 10) / 10}).filter(([, v]) => v !== undefined)));
      }
    });
    if (erreur) { msgs('bad', erreur); return; }
    if (!exercices.length) { msgs('bad', 'Ajoute au moins un exercice, ou touche « Je fais cette séance » pour garder la suggestion.'); return; }
    const v = {duree_min: num(g('duree_min')), rpe: num(g('rpe')), kcal: num(g('kcal'))};
    if (!ok(v.duree_min, 5, 600) || !ok(v.rpe, 1, 10) || !ok(v.kcal, 0, 3000)) { msgs('bad', 'Vérifie la saisie : durée entre 5 et 600 min, intensité entre 1 et 10, kcal entre 0 et 3 000.'); return; }
    // Durée par défaut : 10 min par exercice de musculation + minutes de cardio
    if (v.duree_min === undefined) v.duree_min = Math.max(20, exercices.reduce((t, e) => t + (estCardio(e.groupe) ? (e.minutes || 20) : 10), 0));
    const km = exercices.reduce((t, e) => t + (e.km || 0), 0);
    const groupes = [...new Set(exercices.map((e) => e.groupe))];
    const heure = String(g('heure') || '');
    const row = {date: d, type: groupes.length === 1 ? groupes[0] : 'Mixte', duree_min: Math.round(v.duree_min), statut: g('statut') === 'planifiee' ? 'planifiee' : 'faite', exercices};
    if (/^\d{2}:\d{2}$/.test(heure)) row.heure = heure;
    if (v.rpe !== undefined) row.rpe = Math.round(v.rpe);
    if (v.kcal !== undefined) row.kcal = Math.round(v.kcal);
    if (km) row.distance_km = Math.round(km * 10) / 10;
    const notes = String(g('notes') || '').trim().slice(0, 200);
    if (notes) row.notes = notes;
    const btn = f.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      const db = await claude.use('db');
      await db.collection('data/sante/seances').add(row);
      ['duree_min', 'rpe', 'kcal', 'notes', 'heure'].forEach((n) => { const el = f.elements.namedItem(n); if (el) el.value = ''; });
      scLignes().replaceChildren();
      if (window.scDicteeInfo) { scDicteeInfo.seance = ''; dash.draw('dictee-seance-info'); }
      msgs('ok', 'Séance enregistrée : ' + exercices.length + ' exercice' + (exercices.length > 1 ? 's' : '') + '.');
      scPoserSuggestion();
    } catch (e) { msgs('fail'); }
    if (btn) btn.disabled = false;
  });
})();

/* ---------- Recharger une séance dans le formulaire (Refaire / dictée) ---------- */
window.scChargerSeance = function (exos, options) {
  options = options || {};
  const f = document.getElementById('form-seance');
  scLignes().replaceChildren();
  exos.forEach((e) => scAjouterLigne(e, false));
  if (options.date) { const j = f.elements.namedItem('jour'); if (j) j.value = options.date; }
  const st = f.elements.namedItem('statut');
  if (st) st.value = options.date && options.date > scToday() ? 'planifiee' : 'faite';
  scMajBandeau();
  const det = f.closest('details');
  if (det) det.open = true;
  if (options.defiler !== false) (det || f).scrollIntoView({behavior: 'smooth', block: 'start'});
};

/* ---------- Séances faites : cartes ---------- */
const exoTexte = (e) => {
  const b = [];
  if (e.series != null || e.reps != null) b.push((e.series ?? '?') + ' × ' + (e.reps ?? '?'));
  if (e.charge != null) b.push(scFmt(e.charge, Number.isInteger(e.charge) ? 0 : 1) + ' kg');
  if (e.minutes != null) b.push(e.minutes + ' min');
  if (e.km != null) b.push(scFmt(e.km, 1) + ' km');
  return e.exercice + (b.length ? ' : ' + b.join(' · ') : '');
};
let scNbCartes = 10;
dash.draw('seances-liste', (ul) => {
  const m = dash.data('faites');
  if (m.status !== 'ok' || !m.data) { ul.replaceChildren(); return; }
  if (!m.data.length) { const li = document.createElement('li'); li.className = 'sc-empty'; li.textContent = 'Aucune séance enregistrée pour l’instant.'; ul.replaceChildren(li); return; }
  const cartes = m.data.slice(0, scNbCartes).map((s) => {
    const li = document.createElement('li'); li.className = 'sc-item sc-seance-carte';
    const main = document.createElement('div'); main.className = 'sc-item-main';
    const t = document.createElement('strong'); t.textContent = scDateJ(s.date) + (s.heure ? ' · ' + s.heure : '') + ' — ' + s.label;
    const meta = document.createElement('span'); meta.className = 'sc-item-meta';
    meta.textContent = [s.duree_min != null ? scFmt(s.duree_min, 0) + ' min' : '', s.rpe != null ? 'intensité ' + s.rpe + '/10' : '', s.kcal != null ? scFmt(s.kcal, 0) + ' kcal' : ''].filter(Boolean).join(' · ');
    main.append(t, meta);
    if (s.exercices.length) {
      const l = document.createElement('ul'); l.className = 'sc-seance-exos';
      s.exercices.forEach((e) => { const x = document.createElement('li'); x.textContent = exoTexte(e); l.append(x); });
      main.append(l);
    }
    if (s.notes) { const n = document.createElement('span'); n.className = 'sc-item-meta'; n.textContent = s.notes; main.append(n); }
    const act = document.createElement('div'); act.className = 'sc-actions';
    const refaire = document.createElement('button'); refaire.type = 'button'; refaire.className = 'sc-btn-sm'; refaire.textContent = 'Refaire';
    refaire.addEventListener('click', () => {
      const exos = s.exercices.length ? s.exercices.map((e) => ({...e})) : (s.groupes.length ? s.groupes : [s.type]).filter((g) => GROUPES_MUSCU.includes(g)).map((g) => {
        const {recents, autres} = scExosDuGroupe(g); const ex = recents[0] || autres[0]; return Object.assign({groupe: g, exercice: ex}, scDefaut(g, ex));
      });
      scChargerSeance(exos.length ? exos : [{groupe: 'Pecs', exercice: EXOS.Pecs[0], series: 4, reps: 8}], {date: scToday()});
    });
    const suppr = document.createElement('button'); suppr.type = 'button'; suppr.className = 'sc-btn-sm'; suppr.textContent = 'Supprimer';
    suppr.addEventListener('click', async () => {
      if (suppr.dataset.confirme !== '1') { suppr.dataset.confirme = '1'; suppr.textContent = 'Confirmer'; setTimeout(() => { suppr.dataset.confirme = ''; suppr.textContent = 'Supprimer'; }, 4000); return; }
      suppr.disabled = true;
      try { const db = await claude.use('db'); await db.doc('data/sante/seances/' + s.id).delete(); } catch (e) { suppr.disabled = false; }
    });
    act.append(refaire, suppr);
    li.append(main, act);
    return li;
  });
  if (m.data.length > scNbCartes) {
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sc-btn-sm sc-plus'; b.textContent = 'Voir 10 séances de plus';
    b.addEventListener('click', () => { scNbCartes += 10; dash.draw('seances-liste'); });
    li.append(b); cartes.push(li);
  }
  ul.replaceChildren(...cartes);
});

/* ---------- Séries par groupe sur 7 jours ---------- */
// Repère courant pour progresser : environ 10 à 20 séries par groupe musculaire et par semaine.
dash.draw('volume-groupes', (el) => {
  const m = dash.data('seances_c');
  if (m.status !== 'ok' || !m.data) return;
  const debut = scAdd(scToday(), -6);
  const S = {};
  let sansDetail = 0;
  m.data.filter((s) => s.statut === 'faite' && s.date >= debut).forEach((s) => {
    if (!s.exercices.length) { sansDetail++; return; }
    s.exercices.forEach((e) => { if (!estCardio(e.groupe)) S[e.groupe] = (S[e.groupe] || 0) + (scN(e.series) || 0); });
  });
  const lignes = GROUPES_MUSCU.filter((g) => !estCardio(g)).map((g) => {
    const n = S[g] || 0;
    const div = document.createElement('div'); div.className = 'sc-vol';
    const nom = document.createElement('span'); nom.className = 'sc-vol-nom'; nom.textContent = g;
    const barre = document.createElement('div'); barre.className = 'sc-vol-barre';
    const plein = document.createElement('div'); plein.className = 'sc-vol-plein' + (n >= 10 ? ' sc-vol-ok' : '');
    plein.style.width = Math.min(100, n / 20 * 100) + '%';
    const zone = document.createElement('div'); zone.className = 'sc-vol-zone';
    barre.append(zone, plein);
    const val = document.createElement('span'); val.className = 'sc-vol-val'; val.textContent = n + ' série' + (n > 1 ? 's' : '');
    div.append(nom, barre, val);
    return div;
  });
  const note = document.createElement('p'); note.className = 'sc-sub';
  note.textContent = 'Zone claire : 10 à 20 séries par semaine, le repère courant pour progresser.' + (sansDetail ? ' ' + sansDetail + ' séance(s) des 7 derniers jours sans détail d’exercices ne sont pas comptées.' : '');
  el.replaceChildren(...lignes, note);
});

/* ---------- Progression par exercice ---------- */
let scExoProg = null;
dash.draw('prog-choix', (sel) => {
  // Exercices avec des charges : le plus suivi d'abord, puis le plus récent, puis le plus courant
  const rang = (x) => { const i = (EXOS[x.groupe] || []).indexOf(x.exercice); return i < 0 ? 99 : i; };
  const nb = (x) => x.seances.filter((s) => s.charge != null || s.minutes != null).length;
  const h = scHist().filter((x) => nb(x) > 0).sort((a, b) => nb(b) - nb(a) || (a.derniere < b.derniere ? 1 : a.derniere > b.derniere ? -1 : 0) || rang(a) - rang(b));
  const actuel = scExoProg && h.some((x) => x.exercice === scExoProg) ? scExoProg : (h[0] ? h[0].exercice : null);
  sel.replaceChildren(...h.map((x) => { const o = document.createElement('option'); o.value = x.exercice; o.textContent = x.exercice + ' (' + x.groupe.toLowerCase() + ')'; return o; }));
  sel.disabled = !h.length;
  if (actuel) sel.value = actuel;
  scExoProg = actuel;
  if (!sel.dataset.lie) { sel.dataset.lie = '1'; sel.addEventListener('change', () => { scExoProg = sel.value; dash.draw('ch-prog'); dash.draw('prog-resume'); }); }
});
dash.draw('ch-prog', (el) => {
  const h = scHist().find((x) => x.exercice === scExoProg);
  if (!h) { el.replaceChildren(); el.classList.remove('dash-skeleton'); el.textContent = 'Les courbes apparaîtront dès que tu auras enregistré des charges.'; return; }
  const cardio = estCardio(h.groupe);
  const rows = scFiltrePeriode('ch-prog', h.seances.filter((s) => (cardio ? s.minutes != null : s.charge != null)).map((s) => ({date: s.date, charge: s.charge, e1rm: s.e1rm != null ? Math.round(s.e1rm * 10) / 10 : null, minutes: s.minutes, km: s.km})));
  if (cardio) scLine(el, rows, {aria: 'Durée par séance', minPad: 2, series: [{key: 'minutes', label: 'Durée', color: dash.colors[0], unit: 'min', dec: 0}]});
  else scLine(el, rows, {aria: 'Progression de la charge et du 1RM estimé', minPad: 2,
    series: [{key: 'charge', label: 'Charge', color: dash.colors[0], unit: 'kg'}, {key: 'e1rm', label: '1RM estimé', color: dash.colors[1], unit: 'kg', width: 2.5}]});
});
dash.draw('prog-resume', (el) => {
  const h = scHist().find((x) => x.exercice === scExoProg);
  if (!h) { el.textContent = ''; return; }
  const avec = h.seances.filter((s) => s.charge != null);
  if (!avec.length) { el.textContent = h.seances.length + ' séance(s) enregistrée(s).'; return; }
  const z = avec[avec.length - 1];
  const rec = avec.reduce((a, b) => ((b.e1rm || 0) > (a.e1rm || 0) || (!a.e1rm && (b.charge || 0) > (a.charge || 0)) ? b : a), avec[0]);
  const ref = avec.filter((s) => s.date <= scAdd(z.date, -28)).pop();
  const bits = ['Dernière fois : ' + exoTexte({...z, exercice: ''}).replace(/^ : /, '') + ' (' + scDate(z.date) + ')'];
  bits.push('record : ' + scFmt(rec.charge, Number.isInteger(rec.charge) ? 0 : 1) + ' kg' + (rec.reps ? ' × ' + rec.reps : '') + (rec.e1rm ? ', 1RM estimé ' + scFmt(rec.e1rm, 0) + ' kg' : '') + ' (' + scDate(rec.date) + ')');
  if (ref && ref.e1rm && z.e1rm) bits.push(scSigned((z.e1rm / ref.e1rm - 1) * 100, 0) + ' % de 1RM estimé en 4 semaines');
  el.textContent = bits.join(' · ') + '.';
});
