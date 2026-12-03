/* ---------- Formulaires ---------- */
const scParse = (s) => {
  const t = String(s == null ? '' : s).trim().replace(/\s/g, '').replace(',', '.');
  if (t === '') return undefined;
  const v = Number(t);
  return isFinite(v) ? v : NaN;
};
const scHeures = (s) => {
  const t = String(s == null ? '' : s).trim().toLowerCase().replace(/\s/g, '');
  if (t === '') return undefined;
  const m = t.match(/^(\d{1,2})h(\d{1,2})?$/);
  if (m) return Number(m[1]) + (m[2] ? Number(m[2]) / 60 : 0);
  return scParse(t);
};
// v === undefined : champ vide ; NaN ou hors bornes : invalide
const scOk = (v, lo, hi) => v === undefined || (isFinite(v) && v >= lo && v <= hi);
const r1 = (v) => (v === undefined ? undefined : Math.round(v * 10) / 10);
const r0 = (v) => (v === undefined ? undefined : Math.round(v));
const compact = (o) => { Object.keys(o).forEach((k) => { if (o[k] === undefined) delete o[k]; }); return o; };

function scFormulaire(formId, prefix, build, save, reset) {
  const msgs = (which) => ['ok', 'bad', 'fail'].forEach((m) => document.querySelectorAll('#' + prefix + '-' + m).forEach((p) => { p.hidden = m !== which; }));
  document.querySelectorAll('#' + formId).forEach((f) => {
    const jour = f.elements.namedItem('jour');
    if (jour && !jour.value) jour.value = scToday();
    f.addEventListener('input', () => msgs(null));
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const g = (n) => { const el = f.elements.namedItem(n); return el ? el.value : ''; };
      const d = g('jour');
      if (!(jour && jour.value && jour.validity.valid && scISO.test(d))) { msgs('bad'); return; }
      const row = build(g, d);
      if (!row) { msgs('bad'); return; }
      const btn = f.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        const db = await claude.use('db');
        if (!db) throw new Error('db');
        await save(db, row, d);
        reset.forEach((n) => { const el = f.elements.namedItem(n); if (el) el.value = ''; });
        msgs('ok');
      } catch (e) { msgs('fail'); }
      if (btn) btn.disabled = false;
    });
  });
}

// Pesée : les 4 chiffres sont obligatoires
scFormulaire('form-pesee', 'pesee', (g, d) => {
  const row = {date: d, poids: scParse(g('poids')), graisse: scParse(g('graisse')), muscle: scParse(g('muscle')), metabolisme: scParse(g('metabolisme'))};
  if ([row.poids, row.graisse, row.muscle, row.metabolisme].some((v) => v === undefined)) return null;
  if (!(scOk(row.poids, 40, 200) && scOk(row.graisse, 3, 70) && scOk(row.muscle, 3, 70) && scOk(row.metabolisme, 800, 4000))) return null;
  return {date: d, poids: r1(row.poids), graisse: r1(row.graisse), muscle: r1(row.muscle), metabolisme: r0(row.metabolisme)};
}, (db, row, d) => db.doc('data/suivi/pesees/' + d).set(row), ['poids', 'graisse', 'muscle', 'metabolisme']);

// Mensurations : au moins une mesure
scFormulaire('form-mensu', 'mensu', (g, d) => {
  const v = {taille: scParse(g('taille')), poitrine: scParse(g('poitrine')), bras: scParse(g('bras')), cuisse: scParse(g('cuisse'))};
  if (Object.values(v).every((x) => x === undefined)) return null;
  if (!Object.values(v).every((x) => scOk(x, 15, 200))) return null;
  return compact({date: d, taille: r1(v.taille), poitrine: r1(v.poitrine), bras: r1(v.bras), cuisse: r1(v.cuisse)});
}, (db, row, d) => db.doc('data/sante/mensurations/' + d).set(row), ['taille', 'poitrine', 'bras', 'cuisse']);

// Oura : au moins un champ
scFormulaire('form-oura', 'oura', (g, d) => {
  const v = {sommeil_h: scHeures(g('sommeil_h')), score_sommeil: scParse(g('score_sommeil')), readiness: scParse(g('readiness')), hrv: scParse(g('hrv')),
    fc_repos: scParse(g('fc_repos')), pas: scParse(g('pas')), kcal_totales: scParse(g('kcal_totales')), kcal_actives: scParse(g('kcal_actives')), temp_ecart: scParse(g('temp_ecart')), score_activite: scParse(g('score_activite'))};
  if (Object.values(v).every((x) => x === undefined)) return null;
  const ok = scOk(v.sommeil_h, 0, 14) && scOk(v.score_sommeil, 0, 100) && scOk(v.readiness, 0, 100) && scOk(v.hrv, 5, 250) && scOk(v.fc_repos, 30, 120)
    && scOk(v.pas, 0, 80000) && scOk(v.kcal_totales, 1000, 7000) && scOk(v.kcal_actives, 0, 4000) && scOk(v.temp_ecart, -3, 3) && scOk(v.score_activite, 0, 100);
  if (!ok) return null;
  return compact({date: d, sommeil_h: v.sommeil_h === undefined ? undefined : Math.round(v.sommeil_h * 100) / 100, score_sommeil: r0(v.score_sommeil),
    readiness: r0(v.readiness), hrv: r0(v.hrv), fc_repos: r0(v.fc_repos), pas: r0(v.pas), kcal_totales: r0(v.kcal_totales), kcal_actives: r0(v.kcal_actives), temp_ecart: r1(v.temp_ecart), score_activite: r0(v.score_activite)});
}, (db, row, d) => db.doc('data/sante/oura/' + d).set(row), ['sommeil_h', 'score_sommeil', 'readiness', 'hrv', 'fc_repos', 'pas', 'kcal_totales', 'kcal_actives', 'temp_ecart', 'score_activite']);

// Journal alimentaire : au moins un champ
scFormulaire('form-journal', 'journal', (g, d) => {
  const v = {kcal_mangees: scParse(g('kcal_mangees')), proteines: scParse(g('proteines')), alcool: scParse(g('alcool')), kcal_depensees: scParse(g('kcal_depensees'))};
  if (Object.values(v).every((x) => x === undefined)) return null;
  if (!(scOk(v.kcal_mangees, 300, 8000) && scOk(v.proteines, 0, 500) && scOk(v.alcool, 0, 30) && scOk(v.kcal_depensees, 1000, 8000))) return null;
  return compact({date: d, kcal_mangees: r0(v.kcal_mangees), proteines: r0(v.proteines), alcool: r1(v.alcool), kcal_depensees: r0(v.kcal_depensees)});
}, (db, row, d) => db.doc('data/sante/journal/' + d).set(row), ['kcal_mangees', 'proteines', 'alcool', 'kcal_depensees']);

// Séance : faite ou planifiée
scFormulaire('form-seance', 'seance', (g, d) => {
  const v = {duree_min: scParse(g('duree_min')), rpe: scParse(g('rpe')), distance_km: scParse(g('distance_km')), kcal: scParse(g('kcal'))};
  if (!(scOk(v.duree_min, 5, 600) && scOk(v.rpe, 1, 10) && scOk(v.distance_km, 0, 100) && scOk(v.kcal, 0, 3000))) return null;
  const heure = String(g('heure') || '');
  const type = String(g('type') || 'Autre');
  // Durée habituelle quand le champ est vide
  const DUREE = {'Pecs': 60, 'Dos': 45, 'Épaules': 45, 'Abdos': 30, 'Biceps': 30, 'Cardio / jambes': 60};
  if (v.duree_min === undefined && DUREE[type]) v.duree_min = DUREE[type];
  return compact({date: d, heure: /^\d{2}:\d{2}$/.test(heure) ? heure : undefined, type,
    duree_min: r0(v.duree_min), rpe: r0(v.rpe), distance_km: r1(v.distance_km), kcal: r0(v.kcal),
    statut: g('statut') === 'planifiee' ? 'planifiee' : 'faite', notes: String(g('notes') || '').slice(0, 200) || undefined});
}, async (db, row) => {
  await db.collection('data/sante/seances').add(row);
  // Groupes supplémentaires reconnus par la dictée (ex. « pecs et biceps »)
  const extras = (window.scSeanceExtras || []).filter((t) => t !== row.type);
  for (const t of extras) {
    const r2 = {...row, type: t};
    delete r2.kcal; delete r2.rpe; delete r2.distance_km;
    if (window.scDureeHab && window.scDureeHab[t]) r2.duree_min = window.scDureeHab[t]; else delete r2.duree_min;
    await db.collection('data/sante/seances').add(r2);
  }
  window.scSeanceExtras = [];
  if (window.scDicteeInfo) { window.scDicteeInfo.seance = ''; dash.draw('dictee-seance-info'); }
}, ['duree_min', 'rpe', 'distance_km', 'kcal', 'notes', 'heure']);

// Repas : un ajout à chaque prise
const scHeureParis = () => new Date().toLocaleTimeString('fr-FR', {timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit'});
scFormulaire('form-repas', 'repas', (g, d) => {
  const v = {kcal: scParse(g('kcal')), proteines: scParse(g('proteines')), alcool: scParse(g('alcool'))};
  if (v.kcal === undefined) return null;
  if (!(scOk(v.kcal, 0, 5000) && scOk(v.proteines, 0, 300) && scOk(v.alcool, 0, 20))) return null;
  return compact({date: d, heure: d === scToday() ? scHeureParis() : undefined, moment: String(g('moment') || 'Repas'),
    nom: String(g('nom') || '').trim().slice(0, 60) || undefined, kcal: r0(v.kcal), proteines: r1(v.proteines), alcool: r1(v.alcool)});
}, (db, row) => db.collection('data/sante/repas').add(row), ['kcal', 'proteines', 'alcool', 'nom']);
document.querySelectorAll('#form-repas').forEach((f) => {
  const m = f.elements.namedItem('moment');
  if (!m) return;
  const h = Number(scHeureParis().slice(0, 2));
  m.value = h < 11 ? 'Petit-déjeuner' : h < 15 ? 'Déjeuner' : h < 19 ? 'Snack' : 'Dîner';
});

// Date future → planifiée par défaut
document.querySelectorAll('#form-seance').forEach((f) => {
  const j = f.elements.namedItem('jour'), st = f.elements.namedItem('statut');
  if (j && st) j.addEventListener('change', () => { if (j.value && j.validity.valid) st.value = j.value > scToday() ? 'planifiee' : 'faite'; });
});
