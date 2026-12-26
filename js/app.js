/* ---------- Objectifs (repères fixés) ---------- */
window.OBJ = {gras15: 15, gras10: 10, kcal_cible: 2100, deficit: 500, proteines: 160, pas: 10000, sommeil: 7.5, facteur_activite: 1.4, kcal_par_kg: 7700, muscle: 35, surplus_defaut: 500, oura_reduction: 15};

/* ---------- Outils ---------- */
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
window.scISO = /^\d{4}-\d{2}-\d{2}$/;
window.scN = (v) => (v === null || v === undefined || v === '' || !isFinite(Number(v))) ? null : Number(v);
window.scIso = (d) => d.toISOString().slice(0, 10);
window.scToday = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'Europe/Paris'});
window.scAdd = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return scIso(d); };
window.scLundi = (s) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return scIso(d); };
window.scDateD = (d) => d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()];
window.scDate = (s) => (s && scISO.test(s)) ? scDateD(new Date(s + 'T00:00:00Z')) : '—';
window.scDateJ = (s) => { if (!s || !scISO.test(s)) return '—'; const d = new Date(s + 'T00:00:00Z'); return JOURS[d.getUTCDay()] + ' ' + scDateD(d); };
window.scMoisL = MOIS_L;
window.scFmt = (v, dec = 1) => (v == null || !isFinite(v)) ? '—' : Number(v).toLocaleString('fr-FR', {minimumFractionDigits: dec, maximumFractionDigits: dec});
window.scSigned = (v, dec = 1) => {
  if (v == null || !isFinite(v)) return '—';
  const r = Math.round(v * 10 ** dec) / 10 ** dec;
  return (r > 0 ? '+' : r < 0 ? '−' : '±') + Math.abs(r).toLocaleString('fr-FR', {minimumFractionDigits: dec, maximumFractionDigits: dec});
};

/* ---------- Calculs ---------- */
dash.calc('mesures', {
  inputs: ['pesees'],
  title: 'Pesées avec masses calculées',
  description: 'Chaque pesée, avec le gras et la masse maigre en kg, et la moyenne du poids sur les 7 derniers jours.',
  fn: (pesees) => {
    const t = (s) => Date.parse(s + 'T00:00:00Z');
    const r1 = (v) => Math.round(v * 10) / 10;
    const rows = pesees
      .map((r) => ({date: String(r.date || r.id), poids: Number(r.poids), graisse: Number(r.graisse), muscle: Number(r.muscle), metabolisme: Number(r.metabolisme)}))
      .filter((r) => scISO.test(r.date) && isFinite(r.poids))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    return rows.map((r) => {
      const fenetre = rows.filter((q) => t(q.date) <= t(r.date) && t(q.date) > t(r.date) - 7 * 864e5);
      const mg = r.poids * r.graisse / 100;
      const moy = (f) => fenetre.reduce((s, q) => s + f(q), 0) / fenetre.length;
      return {...r, masse_grasse_kg: r1(mg), masse_maigre_kg: r1(r.poids - mg),
        moyenne_7j: r1(moy((q) => q.poids)),
        graisse_7j: r1(moy((q) => q.graisse)),
        mg_7j: r1(moy((q) => q.poids * q.graisse / 100)),
        muscle_7j: r1(moy((q) => q.muscle))};
    });
  }
});

dash.calc('dernier', {
  inputs: ['mesures'],
  title: 'Dernière pesée et écarts',
  description: 'La dernière pesée, les écarts depuis la première, et le poids cible aux deux objectifs de masse grasse, à masse maigre constante.',
  fn: (mesures) => {
    if (!mesures || !mesures.length) return [];
    const r1 = (v) => Math.round(v * 10) / 10;
    const a = mesures[0], z = mesures[mesures.length - 1];
    const cible15 = r1(z.masse_maigre_kg / (1 - OBJ.gras15 / 100));
    const cible10 = r1(z.masse_maigre_kg / (1 - OBJ.gras10 / 100));
    return [{date: z.date, debut: a.date, poids: z.poids, graisse: z.graisse, muscle: z.muscle, metabolisme: z.metabolisme,
      masse_grasse_kg: z.masse_grasse_kg, d_poids: r1(z.poids - a.poids), d_graisse: r1(z.graisse - a.graisse),
      d_muscle: r1(z.muscle - a.muscle), d_mg_kg: r1(z.masse_grasse_kg - a.masse_grasse_kg),
      cible15, cible10, reste15: r1(Math.max(0, z.poids - cible15))}];
  }
});

dash.calc('mensu', {
  inputs: ['mensurations'],
  title: 'Mensurations',
  description: 'Tours de taille, poitrine, bras et cuisse en cm, par date.',
  fn: (mensurations) => mensurations
    .map((r) => ({date: String(r.date || r.id), taille: scN(r.taille), poitrine: scN(r.poitrine), bras: scN(r.bras), cuisse: scN(r.cuisse)}))
    .filter((r) => scISO.test(r.date))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
});

dash.calc('mensu_dernier', {
  inputs: ['mensu'],
  title: 'Dernier tour de taille',
  description: 'Le dernier tour de taille mesuré et l’écart depuis le premier.',
  fn: (mensu) => {
    const t = (mensu || []).filter((r) => r.taille != null);
    if (!t.length) return [];
    const z = t[t.length - 1];
    return [{date: z.date, taille: z.taille, d_taille: Math.round((z.taille - t[0].taille) * 10) / 10}];
  }
});

dash.calc('oura_j', {
  inputs: ['oura'],
  title: 'Nuits Oura',
  description: 'Sommeil, scores, HRV, FC au repos, pas et dépense, par date de réveil.',
  fn: (oura) => oura
    .map((r) => ({date: String(r.date || r.id), sommeil_h: scN(r.sommeil_h), score_sommeil: scN(r.score_sommeil), readiness: scN(r.readiness),
      hrv: scN(r.hrv), fc_repos: scN(r.fc_repos), pas: scN(r.pas), kcal_totales: scN(r.kcal_totales), kcal_actives: scN(r.kcal_actives), temp_ecart: scN(r.temp_ecart),
      score_activite: scN(r.score_activite)}))
    .filter((r) => scISO.test(r.date))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
});

dash.calc('oura_dernier', {
  inputs: ['oura_j'],
  title: 'Dernière nuit Oura',
  description: 'La dernière nuit enregistrée.',
  fn: (oura_j) => (oura_j && oura_j.length ? [oura_j[oura_j.length - 1]] : [])
});

dash.calc('seances_c', {
  inputs: ['seances', 'mesures'],
  title: 'Séances avec kcal',
  description: 'Toutes les séances, faites ou planifiées. Sans kcal saisies : course = 1 kcal par kg et par km, sinon intensité type (MET) × poids × durée.',
  fn: (seances, mesures) => {
    const MET = {'Pecs': 5, 'Dos': 5, 'Épaules': 5, 'Abdos': 4, 'Biceps': 5, 'Triceps': 5, 'Cardio / jambes': 6, 'Pecs + biceps': 5, 'Dos + abdos': 5, 'Mixte': 5, 'Jambes': 5.5, 'Cardio': 7, 'Course': 10, 'Surf': 3.5, 'Marche': 4, 'Vélo': 7, 'Mobilité': 2.5, 'Autre': 5};
    // Groupes travaillés : liste des exercices (séances mixtes) ou type (anciennes séances)
    const ANCIENS = {'Pecs + biceps': ['Pecs', 'Biceps'], 'Dos + abdos': ['Dos', 'Abdos'], 'Course': ['Cardio'], 'Vélo': ['Cardio'], 'Marche': ['Cardio'], 'Surf': ['Cardio'], 'Mobilité': [], 'Autre': [], 'Mixte': []};
    const poidsAu = (d) => { let p = null; (mesures || []).forEach((m) => { if (m.date <= d) p = m.poids; }); return p ?? (mesures && mesures.length ? mesures[0].poids : 79); };
    return seances.map((r) => {
      const exercices = Array.isArray(r.exercices) ? r.exercices.filter((e) => e && e.exercice) : [];
      const groupes = exercices.length ? [...new Set(exercices.map((e) => String(e.groupe || 'Autre')))] : (ANCIENS[r.type] || [String(r.type || 'Autre')]);
      const type = exercices.length ? (groupes.length === 1 && MET[groupes[0]] ? groupes[0] : 'Mixte') : (MET[r.type] ? String(r.type) : 'Autre');
      const date = String(r.date || '');
      const duree = scN(r.duree_min), dist = scN(r.distance_km), saisi = scN(r.kcal), p = poidsAu(date);
      let kcal = null;
      if (saisi != null) kcal = Math.round(saisi);
      else if (type === 'Course' && dist != null) kcal = Math.round(dist * p);
      else if (duree != null) kcal = Math.round(MET[type] * p * duree / 60);
      const statut = ['faite', 'planifiee', 'annulee'].includes(r.statut) ? r.statut : 'faite';
      return {id: String(r.id), date, heure: String(r.heure || ''), type, duree_min: duree, rpe: scN(r.rpe), distance_km: dist,
        kcal, kcal_source: saisi != null ? 'Saisie' : (kcal != null ? 'Estimation' : ''), statut, notes: String(r.notes || ''),
        exercices, groupes, label: exercices.length ? groupes.join(' + ') : type, n_groupes: Math.max(1, groupes.length)};
    }).filter((r) => scISO.test(r.date)).sort((a, b) => ((a.date + a.heure) < (b.date + b.heure) ? -1 : 1));
  }
});

dash.calc('a_venir', {
  inputs: ['seances_c'],
  title: 'Séances planifiées à venir',
  description: 'Les séances planifiées à partir d’aujourd’hui, dans l’ordre.',
  fn: (seances_c) => (seances_c || []).filter((s) => s.statut === 'planifiee' && s.date >= scToday()).slice(0, 10)
});

dash.calc('faites', {
  inputs: ['seances_c'],
  title: 'Séances faites',
  description: 'Les séances faites, de la plus récente à la plus ancienne.',
  fn: (seances_c) => (seances_c || []).filter((s) => s.statut === 'faite').reverse().slice(0, 60)
});

dash.calc('par_mois', {
  inputs: ['seances_c', 'seances_mois'],
  title: 'Séances par mois',
  description: 'Séances faites par groupe musculaire et par mois : le détail jour par jour quand il existe, sinon le résumé du mois saisi.',
  fn: (seances_c, seances_mois) => {
    const G = {'Pecs': 'pecs', 'Pecs + biceps': 'pecs', 'Dos': 'dos', 'Dos + abdos': 'dos', 'Épaules': 'epaules', 'Abdos': 'abdos', 'Biceps': 'biceps',
      'Cardio / jambes': 'cardio_jambes', 'Jambes': 'cardio_jambes', 'Cardio': 'cardio_jambes', 'Course': 'cardio_jambes', 'Vélo': 'cardio_jambes'};
    const K = ['pecs', 'dos', 'epaules', 'abdos', 'cardio_jambes', 'biceps', 'autres'];
    const M = {};
    (seances_c || []).filter((s) => s.statut === 'faite').forEach((s) => {
      const m = s.date.slice(0, 7);
      const r = M[m] || (M[m] = {mois: m, source: 'Détail par jour', jours: new Set(), total: null});
      K.forEach((k) => { if (r[k] == null) r[k] = 0; });
      (s.exercices.length ? s.groupes : [s.type]).forEach((g) => { r[G[g] || 'autres']++; });
      r.jours.add(s.date);
    });
    (seances_mois || []).forEach((d) => {
      const m = String(d.mois || d.id);
      if (!/^\d{4}-\d{2}$/.test(m) || M[m]) return;
      const r = {mois: m, source: 'Résumé du mois', jours: null, total: scN(d.total)};
      K.forEach((k) => { r[k] = scN(d[k]); });
      M[m] = r;
    });
    return Object.values(M).sort((a, b) => (a.mois < b.mois ? -1 : 1)).map((r) => {
      const somme = K.reduce((s, k) => s + (r[k] || 0), 0);
      const out = {mois: r.mois, total: r.total != null ? r.total : somme, jours: r.jours ? r.jours.size : null, source: r.source};
      K.forEach((k) => { out[k] = r[k] == null ? null : r[k]; });
      return out;
    });
  }
});

dash.calc('repas_c', {
  inputs: ['repas'],
  title: 'Repas',
  description: 'Chaque repas ou snack saisi : kcal, protéines, alcool.',
  fn: (repas) => repas
    .map((r) => ({id: String(r.id), date: String(r.date || ''), heure: String(r.heure || ''), moment: String(r.moment || 'Repas'), nom: String(r.nom || ''),
      kcal: scN(r.kcal), proteines: scN(r.proteines), alcool: scN(r.alcool)}))
    .filter((r) => scISO.test(r.date))
    .sort((a, b) => ((a.date + a.heure) < (b.date + b.heure) ? -1 : 1))
});

dash.calc('repas_recents', {
  inputs: ['repas_c'],
  title: 'Repas des 7 derniers jours',
  description: 'Les repas des 7 derniers jours, du plus récent au plus ancien.',
  fn: (repas_c) => (repas_c || []).filter((r) => r.date >= scAdd(scToday(), -6)).reverse()
});

dash.calc('jours', {
  inputs: ['journal', 'repas_c', 'oura_j', 'seances_c', 'mesures'],
  title: 'Bilan calorique par jour',
  description: 'Somme des repas du jour (ou correction saisie) moins la dépense. Dépense : saisie si elle existe, sinon kcal totales Oura réduites de 15 %, sinon métabolisme × facteur d’activité + séances du jour. Jour passé sans repas : dépense mesurée (ou moyenne des 7 jours précédents) et mangé = dépense + 500 kcal par défaut.',
  fn: (journal, repas_c, oura_j, seances_c, mesures) => {
    const J = {}, O = {}, S = {}, NS = {}, R = {};
    journal.forEach((r) => { const d = String(r.date || r.id); if (scISO.test(d)) J[d] = r; });
    (repas_c || []).forEach((r) => {
      const t = R[r.date] || (R[r.date] = {kcal: 0, prot: 0, alcool: 0, n: 0, p: false, a: false});
      t.kcal += r.kcal || 0; t.n++;
      if (r.proteines != null) { t.prot += r.proteines; t.p = true; }
      if (r.alcool != null) { t.alcool += r.alcool; t.a = true; }
    });
    (oura_j || []).forEach((r) => { O[r.date] = r; });
    (seances_c || []).filter((s) => s.statut === 'faite').forEach((s) => { S[s.date] = (S[s.date] || 0) + (s.kcal || 0); NS[s.date] = (NS[s.date] || 0) + s.n_groupes; });
    const bmrAu = (d) => { let b = null; (mesures || []).forEach((m) => { if (m.date <= d && isFinite(m.metabolisme)) b = m.metabolisme; }); return b ?? (mesures && mesures.length ? mesures[0].metabolisme : 1760); };
    const today = scToday(), hier = scAdd(today, -1);
    // Début du suivi alimentaire : premier jour avec un repas ou une correction
    const debuts = [...Object.keys(R), ...Object.keys(J).filter((d) => scN(J[d].kcal_mangees) != null)].sort();
    const debut = debuts[0] || null;
    const plage = [];
    if (debut) for (let d = debut; d <= hier; d = scAdd(d, 1)) plage.push(d);
    const dates = [...new Set([...Object.keys(J), ...Object.keys(O), ...Object.keys(R), ...plage])].sort();
    const L = dates.map((d) => {
      const j = J[d] || {}, o = O[d] || {}, rr = R[d];
      // Une correction saisie (« Corriger une journée ») l'emporte sur la somme des repas
      const mangees = scN(j.kcal_mangees) != null ? Math.round(scN(j.kcal_mangees)) : (rr ? Math.round(rr.kcal) : null), saisie = scN(j.kcal_depensees);
      let dep = null, src = '';
      if (saisie != null) { dep = Math.round(saisie); src = 'Saisie'; }
      else if (o.kcal_totales != null) { dep = Math.round(o.kcal_totales * (1 - OBJ.oura_reduction / 100)); src = 'Oura −' + OBJ.oura_reduction + ' %'; }
      else if (mangees != null) { dep = Math.round(bmrAu(d) * OBJ.facteur_activite + (S[d] || 0)); src = 'Estimation'; }
      return {date: d, kcal_mangees: mangees, kcal_depensees: dep, depense_source: src,
        bilan: mangees != null && dep != null ? Math.round(mangees - dep) : null,
        proteines: rr && rr.p ? Math.round(rr.prot * 10) / 10 : scN(j.proteines),
        alcool: rr && rr.a ? Math.round(rr.alcool * 10) / 10 : scN(j.alcool),
        repas: rr ? rr.n : 0, seances: NS[d] || 0, defaut: false};
    });
    // Jours passés sans aucune saisie : valeurs par défaut (surplus de 500 kcal)
    L.forEach((x) => {
      if (x.kcal_mangees != null || !debut || x.date < debut || x.date >= today) return;
      let dep = x.kcal_depensees, src = x.depense_source;
      if (dep == null) {
        const v = L.filter((y) => y.date < x.date && y.date >= scAdd(x.date, -7) && y.kcal_depensees != null && !y.defaut).map((y) => y.kcal_depensees);
        dep = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : Math.round(bmrAu(x.date) * OBJ.facteur_activite);
        src = 'Moyenne 7 j';
      }
      Object.assign(x, {kcal_depensees: dep, kcal_mangees: dep + OBJ.surplus_defaut, bilan: OBJ.surplus_defaut,
        depense_source: 'Par défaut · ' + src, defaut: true});
    });
    return L;
  }
});

dash.calc('aujourdhui', {
  inputs: ['jours'],
  title: 'Aujourd’hui',
  description: 'Total mangé aujourd’hui et ce qui reste par rapport aux objectifs de kcal et de protéines.',
  fn: (jours) => {
    const d = scToday();
    const j = (jours || []).find((r) => r.date === d) || {};
    const k = j.kcal_mangees || 0, p = j.proteines || 0;
    return [{date: d, kcal: k, proteines: p, repas: j.repas || 0, reste_kcal: Math.round(OBJ.kcal_cible - k),
      reste_prot: Math.round((OBJ.proteines - p) * 10) / 10, depense: j.kcal_depensees ?? null, bilan: j.bilan ?? null}];
  }
});

dash.calc('jour_dernier', {
  inputs: ['jours'],
  title: 'Dernier jour saisi',
  description: 'Le dernier jour où les kcal mangées ont été saisies.',
  fn: (jours) => { const j = (jours || []).filter((r) => r.kcal_mangees != null && !r.defaut); return j.length ? [j[j.length - 1]] : []; }
});

dash.calc('semaines', {
  inputs: ['jours', 'mesures', 'seances_c', 'oura_j'],
  title: 'Synthèse par semaine',
  description: 'Par semaine du lundi au dimanche, sur les 12 dernières : moyennes, totaux et gras théorique (bilan ÷ kcal par kg de gras).',
  fn: (jours, mesures, seances_c, oura_j) => {
    const today = scToday(), cur = scLundi(today), W = {};
    const get = (d) => { const k = scLundi(d); return W[k] || (W[k] = {semaine: k, b: [], p: [], pm: [], s: [], h: [], f: [], a: [], n: [], faites: 0, prevues: 0}); };
    get(today);
    // Bilan et protéines : jour en cours exclu (journée incomplète)
    (jours || []).forEach((j) => { const w = get(j.date); if (j.bilan != null && j.date < today) w.b.push(j.bilan); if (j.proteines != null && j.date < today) w.p.push(j.proteines); if (j.alcool != null) w.a.push(j.alcool); });
    (mesures || []).forEach((m) => get(m.date).pm.push(m.poids));
    (oura_j || []).forEach((o) => { const w = get(o.date); if (o.sommeil_h != null) w.s.push(o.sommeil_h); if (o.hrv != null) w.h.push(o.hrv); if (o.fc_repos != null) w.f.push(o.fc_repos); if (o.pas != null) w.n.push(o.pas); });
    (seances_c || []).forEach((s) => { if (s.statut === 'annulee') return; const w = get(s.date); w.prevues += s.n_groupes; if (s.statut === 'faite') w.faites += s.n_groupes; });
    const moy = (a, d) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10 ** d) / 10 ** d : null);
    const som = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) * 10) / 10 : null);
    return Object.values(W).filter((w) => w.semaine <= cur).sort((a, b) => (a.semaine < b.semaine ? -1 : 1)).slice(-12).map((w) => {
      const b = som(w.b);
      return {semaine: w.semaine, jours_bilan: w.b.length, bilan_total: b == null ? null : Math.round(b),
        gras_theorique: b == null ? null : Math.round(b / OBJ.kcal_par_kg * 10) / 10,
        poids_moy: moy(w.pm, 1), seances_faites: w.faites, seances_prevues: w.prevues, proteines_moy: moy(w.p, 0),
        alcool_total: som(w.a), sommeil_moy: moy(w.s, 1), hrv_moy: moy(w.h, 0), fc_moy: moy(w.f, 0), pas_moy: moy(w.n, 0)};
    });
  }
});

dash.calc('semaine', {
  inputs: ['semaines'],
  title: 'Semaine en cours',
  description: 'La ligne de la semaine en cours dans la synthèse par semaine.',
  fn: (semaines) => (semaines || []).filter((w) => w.semaine === scLundi(scToday()))
});

/* ---------- Couleurs des légendes ---------- */
document.querySelectorAll('[data-sw]').forEach((s) => { s.style.background = dash.colors[Number(s.dataset.sw) % dash.colors.length]; });

/* ---------- Valeurs des objectifs ---------- */
Object.keys(OBJ).forEach((k) => {
  dash.draw('obj-' + k, (el) => { const v = OBJ[k]; el.textContent = scFmt(v, Number.isInteger(v) ? 0 : 1); });
});

/* ---------- Textes et tuiles ---------- */
function scText(name, src, field, fmt, tone) {
  dash.draw(name, (el) => {
    const d = dash.data(src);
    if (d.status !== 'loading') el.classList.remove('dash-skeleton');
    el.classList.remove('sc-good', 'sc-bad');
    if (d.status !== 'ok' || !d.data || !d.data.length) { el.textContent = '—'; return; }
    const v = d.data[0][field];
    el.textContent = fmt(v);
    if (tone && v != null && isFinite(v) && Math.round(v * 10) !== 0) el.classList.add((tone === 'down' ? v < 0 : v > 0) ? 'sc-good' : 'sc-bad');
  });
}
const f0 = (v) => scFmt(v, 0), f1 = (v) => scFmt(v, 1), s1 = (v) => scSigned(v, 1), s0 = (v) => scSigned(v, 0);
const fA = (v) => (v == null ? '—' : scFmt(v, Number.isInteger(v) ? 0 : 1));

// En-tête
scText('s-bilan', 'semaine', 'bilan_total', s0);
scText('s-gras', 'semaine', 'gras_theorique', s1);
scText('s-faites', 'semaine', 'seances_faites', f0);
scText('s-prevues', 'semaine', 'seances_prevues', f0);
scText('t-date', 'dernier', 'date', scDate);
// Synthèse
scText('y-poids', 'dernier', 'poids', f1);
scText('y-dpoids', 'dernier', 'd_poids', s1, 'down');
scText('y-graisse', 'dernier', 'graisse', f1);
scText('y-dgraisse', 'dernier', 'd_graisse', s1, 'down');
scText('y-bilan', 'semaine', 'bilan_total', s0, 'down');
scText('y-jours', 'semaine', 'jours_bilan', f0);
scText('y-faites', 'semaine', 'seances_faites', f0);
scText('y-prevues', 'semaine', 'seances_prevues', f0);
scText('y-sommeil', 'semaine', 'sommeil_moy', f1);
scText('y-hrv', 'semaine', 'hrv_moy', f0);
scText('y-fc', 'semaine', 'fc_moy', f0);
scText('y-prot', 'semaine', 'proteines_moy', f0);
scText('y-alcool', 'semaine', 'alcool_total', fA);
scText('y-pas', 'semaine', 'pas_moy', f0);
// Corps
scText('r-dpoids', 'dernier', 'd_poids', s1);
scText('r-dgras', 'dernier', 'd_graisse', s1);
scText('r-debut', 'dernier', 'debut', scDate);
scText('r-reste15', 'dernier', 'reste15', f1);
scText('t-poids', 'dernier', 'poids', f1);
scText('t-dpoids', 'dernier', 'd_poids', s1, 'down');
scText('t-mg', 'dernier', 'masse_grasse_kg', f1);
scText('t-dmg', 'dernier', 'd_mg_kg', s1, 'down');
scText('t-muscle', 'dernier', 'muscle', f1);
scText('t-dmuscle', 'dernier', 'd_muscle', s1, 'up');
scText('t-taille', 'mensu_dernier', 'taille', f1);
scText('t-dtaille', 'mensu_dernier', 'd_taille', s1, 'down');
scText('t-cible15', 'dernier', 'cible15', f1);
scText('t-cible10', 'dernier', 'cible10', f1);
dash.draw('r-switch', () => {
  const d = dash.data('dernier');
  const done = !!(d.status === 'ok' && d.data && d.data.length && d.data[0].reste15 <= 0);
  document.querySelectorAll('.sc-obj-todo').forEach((n) => { n.hidden = done; });
  document.querySelectorAll('.sc-obj-done').forEach((n) => { n.hidden = !done; });
});
// Sommeil
scText('o-date', 'oura_dernier', 'date', scDate);
scText('o-sommeil', 'oura_dernier', 'sommeil_h', f1);
scText('o-score', 'oura_dernier', 'score_sommeil', f0);
scText('o-readiness', 'oura_dernier', 'readiness', f0);
scText('o-hrv', 'oura_dernier', 'hrv', f0);
scText('o-fc', 'oura_dernier', 'fc_repos', f0);
scText('o-pas', 'pas_dernier', 'pas', f0);
// Alimentation
scText('a-date', 'jour_dernier', 'date', scDate);
scText('a-mangees', 'jour_dernier', 'kcal_mangees', f0);
scText('a-depense', 'jour_dernier', 'kcal_depensees', f0);
scText('a-source', 'jour_dernier', 'depense_source', (v) => v || '—');
scText('a-bilan', 'jour_dernier', 'bilan', s0, 'down');
scText('a-prot', 'jour_dernier', 'proteines', f0);
scText('a-alcool', 'jour_dernier', 'alcool', fA);
// Repas : aujourd'hui
scText('aj-kcal', 'aujourdhui', 'kcal', f0);
scText('aj-prot', 'aujourdhui', 'proteines', fA);
scText('aj-reste-kcal', 'aujourdhui', 'reste_kcal', (v) => (v == null ? '—' : v >= 0 ? scFmt(v, 0) : '0 (dépassé de ' + scFmt(-v, 0) + ')'));
scText('aj-reste-prot', 'aujourdhui', 'reste_prot', (v) => (v == null ? '—' : v > 0 ? fA(v) : '0, objectif atteint'));
scText('aj-depense', 'aujourdhui', 'depense', f0);
scText('aj-bilan', 'aujourdhui', 'bilan', s0);
function scBarre(name, field, cible, tropEstMal) {
  dash.draw(name, (el) => {
    const d = dash.data('aujourdhui');
    const v = d.status === 'ok' && d.data && d.data.length ? (d.data[0][field] || 0) : 0;
    const fill = document.createElement('div');
    fill.className = 'sc-bar-fill';
    fill.style.width = Math.min(100, v / OBJ[cible] * 100) + '%';
    fill.style.background = tropEstMal && v > OBJ[cible] ? 'var(--color-bad)' : (v >= OBJ[cible] ? 'var(--color-ok)' : dash.colors[0]);
    el.replaceChildren(fill);
  });
}
scBarre('aj-bar-kcal', 'kcal', 'kcal_cible', true);
scBarre('aj-bar-prot', 'proteines', 'proteines', false);
async function scSupprRepas(id) {
  let ok = true;
  try {
    const db = await claude.use('db');
    if (!db) throw new Error('db');
    await db.doc('data/sante/repas/' + id).delete();
  } catch (e) { ok = false; }
  document.querySelectorAll('#repas-suppr-fail').forEach((p) => { p.hidden = ok; });
}
dash.draw('repas-liste', (ul) => {
  const m = dash.data('repas_recents');
  const li = (t, cls) => { const l = document.createElement('li'); l.className = cls; l.textContent = t; return l; };
  if (m.status === 'error' || m.status === 'missing') { ul.replaceChildren(li('Impossible de charger les repas.', 'sc-err')); return; }
  if (m.status !== 'ok' || !m.data) { ul.replaceChildren(); return; }
  if (!m.data.length) { ul.replaceChildren(li('Aucun repas saisi ces 7 derniers jours.', 'sc-empty')); return; }
  const J = dash.data('jours'), T = {};
  if (J.status === 'ok' && J.data) J.data.forEach((j) => { T[j.date] = j; });
  const today = scToday(), out = [];
  let cur = null;
  m.data.forEach((r) => {
    if (r.date !== cur) {
      cur = r.date;
      const t = T[r.date] || {};
      out.push(li((r.date === today ? 'Aujourd’hui' : scDateJ(r.date)) + ' · ' + scFmt(t.kcal_mangees, 0) + ' kcal · ' + fA(t.proteines) + ' g de protéines', 'sc-jour-tete'));
    }
    const l = document.createElement('li'); l.className = 'sc-item sc-repas';
    const main = document.createElement('div'); main.className = 'sc-item-main';
    const t = document.createElement('strong'); t.textContent = r.moment + (r.heure ? ' · ' + r.heure : '');
    const meta = document.createElement('span'); meta.className = 'sc-item-meta';
    meta.textContent = [scFmt(r.kcal, 0) + ' kcal', r.proteines != null ? fA(r.proteines) + ' g prot.' : '', r.alcool ? fA(r.alcool) + ' verre(s)' : '', r.nom].filter(Boolean).join(' · ');
    main.append(t, meta);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sc-btn-sm'; b.textContent = 'Supprimer';
    b.addEventListener('click', () => { b.disabled = true; scSupprRepas(r.id); });
    l.append(main, b);
    out.push(l);
  });
  ul.replaceChildren(...out);
});

/* ---------- Graphiques ---------- */
window.scAxes = function (svg, x, y, W, mL, mT, iw, ih, xt, yt, tf) {
  svg.append('g').selectAll('line').data(yt).join('line')
    .attr('x1', mL).attr('x2', mL + iw).attr('y1', (d) => y(d)).attr('y2', (d) => y(d)).style('stroke', 'var(--cds-chart-grid)');
  const gy = svg.append('g').attr('transform', `translate(${mL},0)`).call(d3.axisLeft(y).tickValues(yt).tickSize(0).tickPadding(6).tickFormat(tf));
  gy.select('.domain').remove();
  const gx = svg.append('g').attr('transform', `translate(0,${mT + ih})`).call(d3.axisBottom(x).tickValues(xt).tickSize(0).tickPadding(8).tickFormat(scDateD));
  gx.select('.domain').style('stroke', 'var(--cds-chart-axis)');
  gx.selectAll('.tick text').each(function (d) {
    const L = this.getComputedTextLength(), px = x(d);
    if (px + L / 2 > W - 2) d3.select(this).attr('text-anchor', 'end');
    else if (px - L / 2 < 2) d3.select(this).attr('text-anchor', 'start');
  });
};

window.scRef = function (svg, y, r, mL, iw) {
  if (!isFinite(r.v)) return;
  const ry = y(r.v);
  svg.append('line').attr('x1', mL).attr('x2', mL + iw).attr('y1', ry).attr('y2', ry)
    .style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '4 3');
  if (r.label) svg.append('text').attr('x', mL + iw).attr('y', ry - 5 < 14 ? ry + 14 : ry - 5).attr('text-anchor', 'end').text(r.label);
};

window.scTip = function (el) {
  const tip = document.createElement('div');
  tip.className = 'sc-tip';
  tip.hidden = true;
  el.appendChild(tip);
  return {
    show(lines, px, W, mT) {
      tip.replaceChildren(...lines.map((t, i) => { const d = document.createElement('div'); d.textContent = t; if (i === 0) d.style.fontWeight = '600'; return d; }));
      tip.hidden = false;
      const k = el.clientWidth / W;
      let left = px * k + 12;
      if (left + tip.offsetWidth > el.clientWidth) left = px * k - tip.offsetWidth - 12;
      tip.style.left = Math.max(0, left) + 'px';
      tip.style.top = mT + 'px';
    },
    hide() { tip.hidden = true; }
  };
};

window.scLeft = function (svg, yt, tf) {
  const probe = svg.append('text').text(yt.map(tf).reduce((a, b) => (a.length >= b.length ? a : b), ''));
  const w = Math.ceil(probe.node().getComputedTextLength()) + 10;
  probe.remove();
  return w;
};

window.scLine = function (el, rows, o) {
  el.replaceChildren();
  el.classList.remove('dash-skeleton', 'sc-err');
  const W = Math.max(260, el.clientWidth), H = 220;
  const pts = rows.map((r) => ({...r, _d: new Date(r.date + 'T00:00:00Z')}));
  const vals = [];
  o.series.forEach((s) => pts.forEach((p) => { if (p[s.key] != null && isFinite(p[s.key])) vals.push(p[s.key]); }));
  if (!vals.length) { el.textContent = 'Pas encore de données.'; return; }
  (o.refs || []).forEach((r) => { if (isFinite(r.v)) vals.push(r.v); });
  const [lo, hi] = d3.extent(vals);
  const pad = Math.max((hi - lo) * 0.12, o.minPad || 0.5);
  const y = d3.scaleLinear().domain([lo - pad, hi + pad]).nice(5);
  let [d0, d1] = d3.extent(pts, (p) => p._d);
  if (+d0 === +d1) { d0 = new Date(+d0 - 864e5); d1 = new Date(+d1 + 864e5); }
  const tf = (t) => scFmt(t, Number.isInteger(t) ? 0 : 1);
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', o.aria);
  const yt = y.ticks(5);
  const mL = scLeft(svg, yt, tf), mT = 12, mB = 26, mR = 14;
  const iw = W - mL - mR, ih = H - mT - mB;
  y.range([mT + ih, mT]);
  const x = d3.scaleUtc().domain([d0, d1]).range([mL, mL + iw]);
  const span = Math.max(1, Math.round((d1 - d0) / 864e5));
  const n = Math.max(2, Math.min(6, Math.floor(iw / 80)));
  const xt = x.ticks(d3.utcDay.every(Math.max(1, Math.ceil(span / n))));
  scAxes(svg, x, y, W, mL, mT, iw, ih, xt, yt, tf);
  (o.refs || []).forEach((r) => scRef(svg, y, r, mL, iw));
  o.series.forEach((s) => {
    const P = pts.filter((p) => p[s.key] != null && isFinite(p[s.key]));
    if (P.length > 1) svg.append('path').datum(P).attr('fill', 'none').style('stroke', s.color).style('stroke-width', s.width || 2)
      .attr('d', d3.line().x((p) => x(p._d)).y((p) => y(p[s.key])));
    if (s.dots !== false) svg.append('g').selectAll('circle').data(P).join('circle')
      .attr('cx', (p) => x(p._d)).attr('cy', (p) => y(p[s.key])).attr('r', s.dots === 'small' || P.length > 45 ? 1.8 : 3.5).style('fill', s.color);
  });
  const rule = svg.append('line').attr('y1', mT).attr('y2', mT + ih).style('stroke', 'var(--cds-chart-axis)').style('opacity', 0);
  const tip = scTip(el);
  const show = (ev) => {
    const [mx] = d3.pointer(ev, svg.node());
    const p = d3.least(pts, (q) => Math.abs(x(q._d) - mx));
    if (!p) return;
    rule.attr('x1', x(p._d)).attr('x2', x(p._d)).style('opacity', 1);
    tip.show([scDateJ(p.date)].concat(o.series.map((s) => s.label + ' : ' + scFmt(p[s.key], s.dec ?? 1) + (s.unit ? ' ' + s.unit : ''))), x(p._d), W, mT);
  };
  svg.append('rect').attr('x', mL).attr('y', mT).attr('width', iw).attr('height', ih).style('fill', 'transparent')
    .on('pointermove', show).on('pointerdown', show)
    .on('pointerleave', () => { tip.hide(); rule.style('opacity', 0); });
};

window.scBars = function (el, rows, o) {
  el.replaceChildren();
  el.classList.remove('dash-skeleton', 'sc-err');
  if (!rows.length) { el.textContent = 'Pas encore de données.'; return; }
  const W = Math.max(260, el.clientWidth), H = 220;
  const vals = rows.map((r) => r[o.key]).concat([0]).concat((o.refs || []).map((r) => r.v));
  const [lo, hi] = d3.extent(vals);
  const pad = Math.max((hi - lo) * 0.1, 50);
  const y = d3.scaleLinear().domain([Math.min(0, lo - pad), Math.max(0, hi + pad)]).nice(5);
  const tf = (t) => scFmt(t, 0);
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', o.aria);
  const yt = y.ticks(5);
  const mL = scLeft(svg, yt, tf), mT = 12, mB = 26, mR = 14;
  const iw = W - mL - mR, ih = H - mT - mB;
  y.range([mT + ih, mT]);
  const x = d3.scaleBand().domain(rows.map((r) => r.date)).range([mL, mL + iw]).padding(0.2);
  const step = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor(iw / 70))));
  const xt = rows.map((r) => r.date).filter((d, i) => i % step === 0);
  svg.append('g').selectAll('line').data(yt).join('line')
    .attr('x1', mL).attr('x2', mL + iw).attr('y1', (d) => y(d)).attr('y2', (d) => y(d)).style('stroke', 'var(--cds-chart-grid)');
  const gy = svg.append('g').attr('transform', `translate(${mL},0)`).call(d3.axisLeft(y).tickValues(yt).tickSize(0).tickPadding(6).tickFormat(tf));
  gy.select('.domain').remove();
  const gx = svg.append('g');
  xt.forEach((d) => {
    const px = x(d) + x.bandwidth() / 2;
    const t = gx.append('text').attr('x', px).attr('y', mT + ih + 18).attr('text-anchor', 'middle').text(scDate(d));
    const L = t.node().getComputedTextLength();
    if (px + L / 2 > W - 2) t.attr('text-anchor', 'end').attr('x', W - 2);
    else if (px - L / 2 < 2) t.attr('text-anchor', 'start').attr('x', 2);
  });
  svg.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (r) => x(r.date)).attr('width', x.bandwidth())
    .attr('y', (r) => Math.min(y(0), y(r[o.key]))).attr('height', (r) => Math.max(1, Math.abs(y(r[o.key]) - y(0))))
    .style('fill', (r) => (o.couleur && o.couleur(r)) || (r[o.key] <= 0 ? dash.colors[0] : 'var(--cds-chart-status-critical)'));
  svg.append('line').attr('x1', mL).attr('x2', mL + iw).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-axis)');
  (o.refs || []).forEach((r) => scRef(svg, y, r, mL, iw));
  const tip = scTip(el);
  const show = (ev) => {
    const [mx] = d3.pointer(ev, svg.node());
    const r = d3.least(rows, (q) => Math.abs(x(q.date) + x.bandwidth() / 2 - mx));
    if (!r) return;
    tip.show(o.lines(r), x(r.date) + x.bandwidth() / 2, W, mT);
  };
  svg.append('rect').attr('x', mL).attr('y', mT).attr('width', iw).attr('height', ih).style('fill', 'transparent')
    .on('pointermove', show).on('pointerdown', show).on('pointerleave', () => tip.hide());
};

/* ---------- Période des graphiques : 7 jours, mois (30 j), année (365 j) ---------- */
window.scPeriodes = {};
window.PERIODE_DEFAUT = {'ch-pas': '7', 'ch-prog': 'annee'};
window.scPeriode = (name) => scPeriodes[name] || PERIODE_DEFAUT[name] || 'mois';
window.scFiltrePeriode = (name, rows) => {
  const n = {7: 7, mois: 30, annee: 365}[scPeriode(name)] || 30;
  const debut = scAdd(scToday(), -n);
  return (rows || []).filter((r) => !r.date || r.date >= debut);
};
function scChart(name, src, build) {
  dash.draw(name, (el) => {
    const m = dash.data(src);
    if (m.status === 'loading') return;
    if (m.status === 'error' || m.status === 'missing') {
      el.classList.remove('dash-skeleton');
      el.classList.add('sc-err');
      el.textContent = 'Impossible de charger ces données.';
      return;
    }
    if (m.status !== 'ok' || !m.data) { el.classList.remove('dash-skeleton'); el.textContent = '—'; return; }
    build(el, scFiltrePeriode(name, m.data));
  });
}
const C = (i) => dash.colors[i % dash.colors.length];
const last = (rows, n) => rows.filter((r) => r.date >= scAdd(scToday(), -n));

scChart('ch-poids', 'mesures', (el, rows) => {
  const z = dash.data('dernier');
  const c = z.status === 'ok' && z.data && z.data.length ? z.data[0].cible15 : NaN;
  scLine(el, rows, {aria: 'Courbe du poids et de sa moyenne sur 7 jours',
    series: [{key: 'poids', label: 'Pesée', color: C(0), width: 1.5, unit: 'kg'}, {key: 'moyenne_7j', label: 'Moyenne 7 j', color: C(1), width: 2.5, dots: false, unit: 'kg'}],
    refs: [{v: c, label: 'Cible ' + OBJ.gras15 + ' % · ' + scFmt(c) + ' kg'}]});
});
scChart('ch-graisse', 'mesures', (el, rows) => scLine(el, rows, {aria: 'Courbe du pourcentage de masse grasse avec les objectifs',
  series: [{key: 'graisse', label: 'Masse grasse', color: C(2), unit: '%'}],
  refs: [{v: OBJ.gras15, label: OBJ.gras15 + ' %'}, {v: OBJ.gras10, label: OBJ.gras10 + ' %'}]}));
scChart('ch-muscle', 'mesures', (el, rows) => scLine(el, rows, {aria: 'Courbe du pourcentage de masse musculaire',
  series: [{key: 'muscle', label: 'Masse musculaire', color: C(3), unit: '%'}]}));
scChart('ch-taille', 'mensu', (el, rows) => scLine(el, rows.filter((r) => r.taille != null), {aria: 'Courbe du tour de taille',
  series: [{key: 'taille', label: 'Tour de taille', color: C(0), unit: 'cm'}]}));
scChart('ch-sommeil', 'oura_j', (el, rows) => scLine(el, rows, {aria: 'Courbe de la durée de sommeil', minPad: 0.5,
  series: [{key: 'sommeil_h', label: 'Sommeil', color: C(0), unit: 'h'}], refs: [{v: OBJ.sommeil, label: scFmt(OBJ.sommeil) + ' h'}]}));
scChart('ch-scores', 'oura_j', (el, rows) => scLine(el, rows, {aria: 'Courbes du score de sommeil et de la readiness', minPad: 3,
  series: [{key: 'score_sommeil', label: 'Score sommeil', color: C(0), dec: 0}, {key: 'readiness', label: 'Readiness', color: C(1), dec: 0}]}));
scChart('ch-hrv', 'oura_j', (el, rows) => scLine(el, rows, {aria: 'Courbe de la HRV', minPad: 3,
  series: [{key: 'hrv', label: 'HRV', color: C(2), unit: 'ms', dec: 0}]}));
scChart('ch-fc', 'oura_j', (el, rows) => scLine(el, rows, {aria: 'Courbe de la fréquence cardiaque au repos', minPad: 2,
  series: [{key: 'fc_repos', label: 'FC au repos', color: C(3), unit: 'bpm', dec: 0}]}));
scChart('ch-bilan', 'jours', (el, rows) => scBars(el, rows.filter((r) => r.bilan != null), {key: 'bilan', aria: 'Barres du bilan calorique par jour',
  couleur: (r) => (r.defaut ? 'var(--cds-chart-muted)' : null),
  refs: [{v: -OBJ.deficit, label: 'Cible −' + scFmt(OBJ.deficit, 0)}],
  lines: (r) => [scDateJ(r.date), 'Bilan : ' + scSigned(r.bilan, 0) + ' kcal', 'Mangé : ' + scFmt(r.kcal_mangees, 0), 'Dépensé : ' + scFmt(r.kcal_depensees, 0) + ' (' + r.depense_source + ')']}));
scChart('ch-kcal', 'jours', (el, rows) => scLine(el, rows.filter((r) => r.kcal_mangees != null), {aria: 'Courbes des kcal mangées et dépensées', minPad: 100,
  series: [{key: 'kcal_mangees', label: 'Mangé', color: C(0), unit: 'kcal', dec: 0}, {key: 'kcal_depensees', label: 'Dépensé', color: C(1), unit: 'kcal', dec: 0}]}));
scChart('ch-proteines', 'jours', (el, rows) => scLine(el, rows.filter((r) => r.proteines != null), {aria: 'Courbe des protéines par jour', minPad: 10,
  series: [{key: 'proteines', label: 'Protéines', color: C(2), unit: 'g', dec: 0}], refs: [{v: OBJ.proteines, label: scFmt(OBJ.proteines, 0) + ' g'}]}));

/* ---------- Séances par mois (barres empilées) ---------- */
const GROUPES = [['pecs', 'Pecs'], ['dos', 'Dos'], ['epaules', 'Épaules'], ['abdos', 'Abdos'], ['cardio_jambes', 'Cardio / jambes'], ['biceps', 'Biceps'], ['autres', 'Autres']];
const moisCourt = (m) => MOIS[Number(m.slice(5, 7)) - 1];
const moisLong = (m) => MOIS_L[Number(m.slice(5, 7)) - 1] + ' ' + m.slice(0, 4);
window.scStack = function (el, rows) {
  el.replaceChildren();
  el.classList.remove('dash-skeleton', 'sc-err');
  if (!rows.length) { el.textContent = 'Pas encore de données.'; return; }
  const keys = GROUPES.map((g) => g[0]);
  const detail = (r) => keys.some((k) => r[k] != null);
  const haut = (r) => (detail(r) ? keys.reduce((s, k) => s + (r[k] || 0), 0) : (r.total || 0));
  const W = Math.max(260, el.clientWidth), H = 240;
  const y = d3.scaleLinear().domain([0, Math.max(1, d3.max(rows, haut))]).nice(5);
  const tf = (t) => scFmt(t, 0);
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
    .attr('aria-label', 'Barres empilées du nombre de séances par mois et par groupe musculaire');
  const yt = y.ticks(5).filter((t) => Number.isInteger(t));
  const mL = scLeft(svg, yt, tf), mT = 16, mB = 26, mR = 8;
  const iw = W - mL - mR, ih = H - mT - mB;
  y.range([mT + ih, mT]);
  const x = d3.scaleBand().domain(rows.map((r) => r.mois)).range([mL, mL + iw]).padding(0.25);
  svg.append('g').selectAll('line').data(yt).join('line')
    .attr('x1', mL).attr('x2', mL + iw).attr('y1', (d) => y(d)).attr('y2', (d) => y(d)).style('stroke', 'var(--cds-chart-grid)');
  const gy = svg.append('g').attr('transform', `translate(${mL},0)`).call(d3.axisLeft(y).tickValues(yt).tickSize(0).tickPadding(6).tickFormat(tf));
  gy.select('.domain').remove();
  const step = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor(iw / 44))));
  rows.forEach((r, i) => {
    const cx = x(r.mois) + x.bandwidth() / 2;
    if (i % step === 0) svg.append('text').attr('x', cx).attr('y', mT + ih + 18).attr('text-anchor', 'middle').text(moisCourt(r.mois));
    if (detail(r)) {
      let acc = 0;
      keys.forEach((k, j) => {
        const v = r[k] || 0;
        if (!v) return;
        svg.append('rect').attr('x', x(r.mois)).attr('width', x.bandwidth()).attr('y', y(acc + v))
          .attr('height', Math.max(0, y(acc) - y(acc + v) - 1)).style('fill', C(j));
        acc += v;
      });
    } else {
      svg.append('rect').attr('x', x(r.mois)).attr('width', x.bandwidth()).attr('y', y(haut(r)))
        .attr('height', Math.max(0, y(0) - y(haut(r)))).style('fill', 'var(--cds-chart-muted)');
    }
    svg.append('text').attr('x', cx).attr('y', y(haut(r)) - 4).attr('text-anchor', 'middle').text(scFmt(r.total, 0));
  });
  svg.append('line').attr('x1', mL).attr('x2', mL + iw).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-axis)');
  const tip = scTip(el);
  const show = (ev) => {
    const [mx] = d3.pointer(ev, svg.node());
    const r = d3.least(rows, (q) => Math.abs(x(q.mois) + x.bandwidth() / 2 - mx));
    if (!r) return;
    const lignes = [moisLong(r.mois), 'Total : ' + scFmt(r.total, 0) + (r.jours != null ? ' (' + r.jours + ' jours)' : '')];
    if (detail(r)) GROUPES.forEach(([k, l]) => { if (r[k]) lignes.push(l + ' : ' + r[k]); });
    else lignes.push('Sans détail par groupe');
    tip.show(lignes, x(r.mois) + x.bandwidth() / 2, W, mT);
  };
  svg.append('rect').attr('x', mL).attr('y', mT).attr('width', iw).attr('height', ih).style('fill', 'transparent')
    .on('pointermove', show).on('pointerdown', show).on('pointerleave', () => tip.hide());
};
scChart('ch-mois', 'par_mois', (el, rows) => scStack(el, rows));

/* ---------- Tableaux ---------- */
function scTable(name, src, key, cols, opts) {
  dash.draw(name, (tb) => {
    const m = dash.data(src);
    const msg = (t, cls) => { const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = cols.length; td.className = cls; td.textContent = t; tr.appendChild(td); tb.replaceChildren(tr); };
    if (m.status === 'error' || m.status === 'missing') { msg('Impossible de charger ces données.', 'sc-err'); return; }
    if (m.status !== 'ok' || !m.data) { tb.replaceChildren(); return; }
    let rows = m.data.slice();
    if (opts && opts.reverse) rows.reverse();
    if (opts && opts.limit) rows = rows.slice(0, opts.limit);
    if (!rows.length) { msg((opts && opts.empty) || 'Rien pour l’instant.', 'sc-empty'); return; }
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = String(r[key]);
      cols.forEach((c) => { const td = document.createElement('td'); td.textContent = c.f(r); if (c.txt) td.className = 'sc-txt'; tr.appendChild(td); });
      return tr;
    }));
  });
}
scTable('tbl-pesees', 'mesures', 'date', [
  {f: (r) => scDate(r.date)}, {f: (r) => f1(r.poids)}, {f: (r) => f1(r.moyenne_7j)}, {f: (r) => f1(r.graisse)},
  {f: (r) => f1(r.masse_grasse_kg)}, {f: (r) => f1(r.muscle)}, {f: (r) => f0(r.metabolisme)}], {reverse: true});
scTable('tbl-semaines', 'semaines', 'semaine', [
  {f: (r) => scDate(r.semaine)}, {f: (r) => f1(r.poids_moy)}, {f: (r) => s0(r.bilan_total)}, {f: (r) => s1(r.gras_theorique)},
  {f: (r) => f0(r.seances_faites)}, {f: (r) => f0(r.proteines_moy)}, {f: (r) => f1(r.sommeil_moy)}, {f: (r) => f0(r.hrv_moy)}, {f: (r) => fA(r.alcool_total)}], {reverse: true});
scTable('tbl-oura', 'oura_j', 'date', [
  {f: (r) => scDate(r.date)}, {f: (r) => f1(r.sommeil_h)}, {f: (r) => f0(r.score_sommeil)}, {f: (r) => f0(r.readiness)}, {f: (r) => f0(r.hrv)},
  {f: (r) => f0(r.fc_repos)}, {f: (r) => f0(r.pas)}, {f: (r) => f0(r.kcal_totales)}, {f: (r) => s1(r.temp_ecart)}], {reverse: true, limit: 21, empty: 'Aucune nuit enregistrée pour l’instant.'});
scTable('tbl-jours', 'jours', 'date', [
  {f: (r) => scDate(r.date)}, {f: (r) => f0(r.kcal_mangees)}, {f: (r) => f0(r.kcal_depensees)}, {f: (r) => r.depense_source || '—', txt: true},
  {f: (r) => s0(r.bilan)}, {f: (r) => f0(r.proteines)}, {f: (r) => fA(r.alcool)}, {f: (r) => f0(r.seances)}], {reverse: true, limit: 21, empty: 'Aucune journée saisie pour l’instant.'});

scTable('tbl-mois', 'par_mois', 'mois', [
  {f: (r) => moisLong(r.mois)}, {f: (r) => f0(r.total)}, {f: (r) => f0(r.jours)}, {f: (r) => f0(r.pecs)}, {f: (r) => f0(r.dos)}, {f: (r) => f0(r.epaules)},
  {f: (r) => f0(r.abdos)}, {f: (r) => f0(r.cardio_jambes)}, {f: (r) => f0(r.biceps)}, {f: (r) => f0(r.autres)}], {reverse: true, empty: 'Aucune séance pour l’instant.'});

/* ---------- Listes de séances ---------- */
function scSeanceTexte(s) {
  const bits = [s.duree_min != null ? scFmt(s.duree_min, 0) + ' min' : '', s.distance_km != null ? scFmt(s.distance_km) + ' km' : '',
    s.exercices && s.exercices.length ? s.exercices.map((e) => e.exercice).join(', ') : '', s.notes].filter(Boolean);
  return bits.join(' · ');
}
async function scMaj(id, op) {
  let ok = true;
  try {
    const db = await claude.use('db');
    if (!db) throw new Error('db');
    const ref = db.doc('data/sante/seances/' + id);
    if (op === 'delete') await ref.delete(); else await ref.update(op);
  } catch (e) { ok = false; }
  document.querySelectorAll('#seance-maj-fail').forEach((p) => { p.hidden = ok; });
}
function scListe(name, withActions) {
  dash.draw(name, (ul) => {
    const m = dash.data('a_venir');
    const li = (t, cls) => { const l = document.createElement('li'); l.className = cls; l.textContent = t; return l; };
    if (m.status === 'error' || m.status === 'missing') { ul.replaceChildren(li('Impossible de charger les séances.', 'sc-err')); return; }
    if (m.status !== 'ok' || !m.data) { ul.replaceChildren(); return; }
    if (!m.data.length) { ul.replaceChildren(li('Aucune séance planifiée. Ajoute-en dans l’onglet Séances, avec une date future.', 'sc-empty')); return; }
    ul.replaceChildren(...m.data.map((s) => {
      const l = document.createElement('li'); l.className = 'sc-item';
      const main = document.createElement('div'); main.className = 'sc-item-main';
      const t = document.createElement('strong'); t.textContent = scDateJ(s.date) + (s.heure ? ' · ' + s.heure : '') + ' — ' + s.label;
      const meta = document.createElement('span'); meta.className = 'sc-item-meta'; meta.textContent = scSeanceTexte(s);
      main.append(t, meta); l.appendChild(main);
      if (withActions) {
        const act = document.createElement('div'); act.className = 'sc-actions';
        const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'sc-btn-sm'; b1.textContent = 'Marquer faite';
        b1.addEventListener('click', () => { b1.disabled = true; scMaj(s.id, {statut: 'faite'}); });
        const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'sc-btn-sm'; b2.textContent = 'Annuler';
        b2.addEventListener('click', () => { b2.disabled = true; scMaj(s.id, {statut: 'annulee'}); });
        const b3 = document.createElement('button'); b3.type = 'button'; b3.className = 'sc-btn-sm'; b3.textContent = 'Supprimer';
        b3.addEventListener('click', () => { b3.disabled = true; scMaj(s.id, 'delete'); });
        act.append(b1, b2, b3); l.appendChild(act);
      }
      return l;
    }));
  });
}
scListe('prochaines', false);
scListe('a-venir', true);

/* ---------- Calendrier ---------- */
window.scCal = (() => { const t = scToday(); return {y: Number(t.slice(0, 4)), m: Number(t.slice(5, 7)) - 1}; })();
dash.draw('cal-mois', (el) => { el.textContent = scMoisL[scCal.m] + ' ' + scCal.y; });
dash.draw('cal', (grid) => {
  const m = dash.data('seances_c');
  const list = m.status === 'ok' && m.data ? m.data : [];
  const byDay = {};
  list.forEach((s) => { (byDay[s.date] = byDay[s.date] || []).push(s); });
  const first = scIso(new Date(Date.UTC(scCal.y, scCal.m, 1)));
  const start = scLundi(first), today = scToday();
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = scAdd(start, i);
    if (i >= 35 && Number(d.slice(5, 7)) - 1 !== scCal.m) break;
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'sc-day' + (Number(d.slice(5, 7)) - 1 !== scCal.m ? ' sc-out' : '') + (d === today ? ' sc-today' : '');
    c.setAttribute('aria-label', scDateJ(d));
    const n = document.createElement('span'); n.className = 'sc-dnum'; n.textContent = String(Number(d.slice(8, 10)));
    c.appendChild(n);
    (byDay[d] || []).forEach((s) => {
      const chip = document.createElement('span');
      chip.className = 'sc-chip sc-chip-' + s.statut;
      chip.textContent = (s.heure ? s.heure.slice(0, 5) + ' ' : '') + s.label;
      c.appendChild(chip);
    });
    c.addEventListener('click', () => {
      document.querySelectorAll('#form-seance').forEach((f) => {
        const j = f.elements.namedItem('jour'); if (j) j.value = d;
        const st = f.elements.namedItem('statut'); if (st) st.value = d > today ? 'planifiee' : 'faite';
        const det = f.closest('details'); if (det) det.open = true;
        (det || f).scrollIntoView({behavior: 'smooth', block: 'start'});
      });
    });
    cells.push(c);
  }
  grid.replaceChildren(...cells);
});
document.querySelectorAll('[data-cal]').forEach((b) => {
  b.addEventListener('click', () => {
    const k = Number(b.dataset.cal);
    if (k === 0) { const t = scToday(); scCal.y = Number(t.slice(0, 4)); scCal.m = Number(t.slice(5, 7)) - 1; }
    else { scCal.m += k; if (scCal.m < 0) { scCal.m = 11; scCal.y--; } if (scCal.m > 11) { scCal.m = 0; scCal.y++; } }
    dash.draw('cal'); dash.draw('cal-mois');
  });
});

/* ---------- Onglets ---------- */
window.scTabCourant = 'synthese';
function scOuvre(id, lien) {
  const panels = document.querySelectorAll('[data-tabpanel]');
  if (![...panels].some((p) => p.id === id)) id = 'synthese';
  scTabCourant = id;
  const nomOnglet = {synthese: 'Synthèse', corps: 'Corps', sommeil: 'Santé', seances: 'Séances', alimentation: 'Repas'}[id];
  document.querySelectorAll('.sc-title').forEach((t) => { t.textContent = nomOnglet || 'Health'; });
  panels.forEach((p) => { p.hidden = p.id !== id; });
  document.querySelectorAll('.sc-tab').forEach((b) => { b.setAttribute('aria-selected', b.dataset.tab === id ? 'true' : 'false'); });
  if (lien) dash.setLink(id);
}
document.querySelectorAll('.sc-tab').forEach((b) => b.addEventListener('click', () => {
  scOuvre(b.dataset.tab, true);
  window.scrollTo({top: 0});
}));
// Sur grand écran, les formulaires de saisie sont ouverts d'office ; sur téléphone, repliés.
if (window.matchMedia && window.matchMedia('(min-width: 900px)').matches) {
  document.querySelectorAll('.sc-saisie').forEach((d) => { d.open = true; });
}
if (location.hash && location.hash.length > 1) scOuvre(decodeURIComponent(location.hash.slice(1)), false);
window.addEventListener('beforeprint', () => { document.querySelectorAll('[data-tabpanel]').forEach((p) => { p.hidden = false; }); });
window.addEventListener('afterprint', () => scOuvre(scTabCourant, false));

/* ---------- Sélecteurs de période (créés devant chaque graphique daté) ---------- */
document.querySelectorAll('.sc-chart[data-draw^="ch-"]').forEach((ch) => {
  const name = ch.dataset.draw;
  if (name === 'ch-mois') return; // séances par mois : déjà un graphique mensuel
  const g = document.createElement('div');
  g.className = 'sc-filtre'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Période');
  [['7', '7 jours'], ['mois', 'Mois'], ['annee', 'Année']].forEach(([v, l]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sc-btn-sm'; b.textContent = l; b.dataset.periode = v;
    b.setAttribute('aria-pressed', scPeriode(name) === v ? 'true' : 'false');
    b.addEventListener('click', () => {
      scPeriodes[name] = v;
      g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      dash.draw(name);
    });
    g.append(b);
  });
  ch.before(g);
});
