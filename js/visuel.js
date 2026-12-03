/* ==========================================================================
   Synthèse et Corps : score de la semaine, recommandation du jour,
   jauges en arc et ronds à anneau.
   ========================================================================== */

/* ---------- Réglages du score de la semaine ---------- */
// Fenêtre : les 7 derniers jours complets (J-7 à J-1).
window.SCORE = {
  poids: {gras: 0.4, seances: 0.3, deficit: 0.3},
  gras_kg_semaine: 0.4,   // perte de gras visée par semaine (kg) → 10/10
  seances_semaine: 5,     // séances faites visées sur 7 jours → 10/10
  deficit_jour: OBJ.deficit // déficit visé par jour saisi → 10/10
};

const r1v = (v) => Math.round(v * 10) / 10;
const borne = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- Score de la semaine (sur 10) ---------- */
dash.calc('score_semaine', {
  inputs: ['mesures', 'seances_c', 'jours'],
  title: 'Score de la semaine',
  description: 'Sur les 7 derniers jours complets : perte de gras (moyenne 7 j), séances faites, déficit calorique cumulé. Pondération 40 / 30 / 30.',
  fn: (mesures, seances_c, jours) => {
    const today = scToday(), fin = scAdd(today, -1), debut = scAdd(today, -7);
    const dans = (d) => d >= debut && d <= fin;
    const comp = {};

    // Perte de gras : moyenne mobile 7 j de la masse grasse en kg, ramenée à 7 jours
    const m = (mesures || []).filter((x) => x.mg_7j != null && x.date <= today);
    if (m.length >= 2) {
      const z = m[m.length - 1];
      let ref = null;
      m.forEach((x) => { if (x.date <= scAdd(z.date, -7)) ref = x; });
      if (!ref) ref = m[0];
      const joursEcart = (Date.parse(z.date) - Date.parse(ref.date)) / 864e5;
      if (joursEcart >= 3) {
        const perte = (ref.mg_7j - z.mg_7j) * 7 / joursEcart;
        comp.gras = {valeur: r1v(perte), score: borne(perte / SCORE.gras_kg_semaine, 0, 1) * 10, depuis: ref.date};
      }
    }
    // Séances faites
    const n = (seances_c || []).filter((s) => s.statut === 'faite' && dans(s.date)).length;
    comp.seances = {valeur: n, score: borne(n / SCORE.seances_semaine, 0, 1) * 10};
    // Déficit cumulé sur les jours saisis
    const j = (jours || []).filter((x) => x.bilan != null && dans(x.date));
    if (j.length) {
      const def = -j.reduce((s, x) => s + x.bilan, 0);
      comp.deficit = {valeur: Math.round(def), jours: j.length, cible: SCORE.deficit_jour * j.length,
        score: borne(def / (SCORE.deficit_jour * j.length), 0, 1) * 10};
    }
    let somme = 0, poids = 0;
    Object.keys(SCORE.poids).forEach((k) => { if (comp[k]) { somme += comp[k].score * SCORE.poids[k]; poids += SCORE.poids[k]; } });
    return [{debut, fin, score: poids ? r1v(somme / poids) : null, ...Object.fromEntries(Object.entries(comp).map(([k, v]) => [k, {...v, score: r1v(v.score)}]))}];
  }
});

/* ---------- Données de la synthèse et recommandation du jour ---------- */
dash.calc('synthese', {
  inputs: ['oura_j', 'score_semaine', 'seances_c', 'jours', 'mesures'],
  title: 'Synthèse du jour',
  description: 'Préparation Oura, sommeil, séances du mois, et le texte « à retenir / pour aujourd’hui » calculé par règles.',
  fn: (oura_j, score_semaine, seances_c, jours, mesures) => {
    const today = scToday(), hier = scAdd(today, -1);
    const o = oura_j || [];
    const derniere = (champ) => { for (let i = o.length - 1; i >= 0; i--) if (o[i][champ] != null) return o[i]; return null; };
    const prep = derniere('readiness'), som = derniere('score_sommeil'), nuit = derniere('sommeil_h');
    const moyenne = (champ, avant, n) => {
      const v = o.filter((x) => x.date < avant && x.date >= scAdd(avant, -n) && x[champ] != null).map((x) => x[champ]);
      return v.length >= 2 ? v.reduce((a, b) => a + b, 0) / v.length : null;
    };
    const hrvJour = prep && prep.hrv != null ? prep.hrv : null;
    const hrvMoy = prep ? moyenne('hrv', prep.date, 14) : null;
    const sc = (score_semaine || [])[0] || {};
    const faites = (seances_c || []).filter((s) => s.statut === 'faite');
    const mois = today.slice(0, 7);
    const seancesMois = faites.filter((s) => s.date.slice(0, 7) === mois).length;
    const aujourdHui = faites.filter((s) => s.date === today);

    // Jours d'entraînement d'affilée jusqu'à hier
    const joursSeance = new Set(faites.map((s) => s.date));
    let affilee = 0;
    for (let d = hier; joursSeance.has(d); d = scAdd(d, -1)) affilee++;

    // Groupe le moins travaillé récemment
    const GROUPES = ['Pecs', 'Dos', 'Épaules', 'Cardio / jambes', 'Biceps'];
    const derniereFois = {};
    faites.forEach((s) => { derniereFois[s.type] = s.date; });
    const groupe = GROUPES.slice().sort((a, b) => (derniereFois[a] || '') < (derniereFois[b] || '') ? -1 : 1)[0];
    const ilYa = derniereFois[groupe] ? Math.round((Date.parse(today) - Date.parse(derniereFois[groupe])) / 864e5) : null;

    // Protéines et alcool
    const j7 = (jours || []).filter((x) => x.date >= scAdd(today, -7) && x.date <= hier);
    const prots = j7.filter((x) => x.proteines != null).map((x) => x.proteines);
    const protMoy = prots.length ? prots.reduce((a, b) => a + b, 0) / prots.length : null;
    const jHier = (jours || []).find((x) => x.date === hier) || {};

    const R = prep ? prep.readiness : null;
    const niveau = R == null ? null : R >= 85 ? 'Optimale' : R >= 70 ? 'Bonne' : R >= 60 ? 'Passable' : 'À surveiller';

    // À retenir
    const phrases = [];
    if (R != null) {
      let p = 'Récupération ' + niveau.toLowerCase() + ' (' + R + ')';
      const bits = [];
      if (nuit && nuit.date === prep.date) bits.push(scHeuresTexte(nuit.sommeil_h) + ' de sommeil');
      if (hrvJour != null) bits.push('HRV ' + hrvJour + ' ms' + (hrvMoy != null ? (hrvJour >= hrvMoy ? ', au-dessus' : ', en dessous') + ' de ta moyenne de ' + Math.round(hrvMoy) + ' ms' : ''));
      if (bits.length) p += ' : ' + bits.join(', ');
      phrases.push(p + '.');
    } else {
      phrases.push('Pas encore de note de préparation Oura pour aujourd’hui.');
    }
    const s7 = [];
    if (sc.deficit) s7.push((sc.deficit.valeur >= 0 ? scFmt(sc.deficit.valeur, 0) + ' kcal de déficit' : scFmt(-sc.deficit.valeur, 0) + ' kcal d’excédent') + ' (' + Math.round(Math.max(0, sc.deficit.valeur) / sc.deficit.cible * 100) + ' % de la cible)');
    if (sc.seances) s7.push(sc.seances.valeur + ' séance' + (sc.seances.valeur > 1 ? 's' : ''));
    if (sc.gras) s7.push(sc.gras.valeur > 0 ? scFmt(sc.gras.valeur) + ' kg de gras perdu' : 'gras stable ou en hausse');
    if (s7.length) phrases.push('Sur 7 jours : ' + s7.join(', ') + '.');

    // Pour aujourd'hui
    const reco = [];
    if (aujourdHui.length) {
      reco.push('Séance du jour faite (' + aujourdHui.map((s) => s.type).join(' + ') + ') : priorité à la récupération, protéines et sommeil.');
    } else if (R != null && R < 60) {
      reco.push('Repos aujourd’hui, ou marche tranquille : le corps n’a pas récupéré.');
    } else if (R != null && R >= 85 && affilee >= 4 && affilee < 6) {
      reco.push('Récupération excellente malgré ' + affilee + ' jours d’entraînement d’affilée : séance modérée de ' + groupe.toLowerCase() + ' possible, en gardant une marge' + (ilYa != null ? ' (dernière séance il y a ' + ilYa + ' j)' : '') + '.');
    } else if ((R != null && R < 70) || affilee >= 4) {
      reco.push('Séance légère : mobilité, marche ou cardio doux de 30 à 45 min' + (affilee >= 4 ? ' (' + affilee + ' jours d’entraînement d’affilée)' : '') + '.');
    } else if (R != null && R >= 85) {
      reco.push('Séance intense possible : c’est le bon jour pour ' + groupe.toLowerCase() + (ilYa != null ? ' (dernière séance il y a ' + ilYa + ' j)' : '') + '.');
    } else {
      reco.push('Séance normale de ' + groupe.toLowerCase() + ', sans aller à l’échec' + (ilYa != null ? ' (dernière séance il y a ' + ilYa + ' j)' : '') + '.');
    }
    if (sc.deficit && sc.deficit.valeur / sc.deficit.jours > 1000) {
      reco.push('Déficit très marqué (≈ ' + scFmt(sc.deficit.valeur / sc.deficit.jours, 0) + ' kcal par jour) : remonte un peu les apports pour préserver le muscle.');
    } else if (sc.deficit && sc.deficit.score < 5) {
      reco.push('Calories : reste autour de ' + scFmt(OBJ.kcal_cible, 0) + ' kcal, le déficit de la semaine est en retard.');
    }
    if (protMoy != null && protMoy < OBJ.proteines * 0.9) {
      reco.push('Protéines : vise ' + OBJ.proteines + ' g (moyenne 7 j : ' + Math.round(protMoy) + ' g), soit environ 40 g par repas.');
    }
    if (jHier.alcool) reco.push('Hier : ' + scFmt(jHier.alcool, Number.isInteger(jHier.alcool) ? 0 : 1) + ' verre(s) d’alcool. Bois bien de l’eau aujourd’hui.');
    else if (nuit && nuit.sommeil_h < 7 && nuit.date >= hier) reco.push('Sommeil court : vise ' + scHeuresTexte(OBJ.sommeil) + ' ce soir.');

    return [{date: today, preparation: R, preparation_date: prep ? prep.date : null, niveau,
      sommeil: som ? som.score_sommeil : null, sommeil_date: som ? som.date : null,
      score: sc.score ?? null, deficit: sc.deficit ? sc.deficit.valeur : null, deficit_jours: sc.deficit ? sc.deficit.jours : 0,
      seances_mois: seancesMois, jour_mois: Number(today.slice(8, 10)),
      retenir: phrases.join(' '), reco: reco.slice(0, 3)}];
  }
});

window.scHeuresTexte = (h) => { if (h == null) return '—'; const t = Math.round(h * 60); return Math.floor(t / 60) + ' h ' + String(t % 60).padStart(2, '0'); };

/* ---------- Outils SVG ---------- */
const SVGNS = 'http://www.w3.org/2000/svg';
const svgEl = (nom, attrs) => { const e = document.createElementNS(SVGNS, nom); Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
const pt = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
function arcD(cx, cy, r, a0, a1) {
  const [x0, y0] = pt(cx, cy, r, a0), [x1, y1] = pt(cx, cy, r, a1);
  const grand = Math.abs(a1 - a0) > Math.PI ? 1 : 0, sens = a1 > a0 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${grand} ${sens} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
const COUL = {objectif: '#ffffff', depart: 'rgba(255,255,255,.45)', moyenne: '#ff9f43', jour: '#4ea8ff'};

/* ---------- Grande jauge en arc ---------- */
// o : {p (0..1), marque (0..1, point bleu facultatif), gauche, droite, ticks:[0..1], icone, titre, valeur, unite, mot, sous}
function scJaugeArc(el, o) {
  el.replaceChildren();
  const W = 300, H = 150, cx = 150, cy = 150, r = 124;
  const a0 = Math.PI * (1 + 0.12), a1 = Math.PI * (2 - 0.12); // de gauche à droite par le haut
  const ang = (p) => a0 + (a1 - a0) * borne(p, 0, 1);
  const svg = svgEl('svg', {viewBox: `0 0 ${W} ${H}`, class: 'sc-jauge-svg', role: 'img', 'aria-label': o.titre + ' : ' + o.valeur});
  svg.append(svgEl('path', {d: arcD(cx, cy, r, a0, a1), fill: 'none', stroke: 'rgba(255,255,255,.35)', 'stroke-width': 1.5}));
  (o.ticks || []).forEach((t) => { const [x, y] = pt(cx, cy, r + 14, ang(t)); svg.append(svgEl('circle', {cx: x, cy: y, r: 2.2, fill: 'rgba(255,255,255,.75)'})); });
  if (o.p != null && o.p > 0.001) svg.append(svgEl('path', {d: arcD(cx, cy, r, a0, ang(o.p)), fill: 'none', stroke: '#fff', 'stroke-width': 5, 'stroke-linecap': 'round'}));
  if (o.marque != null) { const [x, y] = pt(cx, cy, r, ang(o.marque)); svg.append(svgEl('circle', {cx: x, cy: y, r: 5, fill: COUL.jour, stroke: 'rgba(0,0,0,.4)', 'stroke-width': 1})); }
  const etiquette = (txt, a, ancre) => { const [x, y] = pt(cx, cy, r + 2, a); const t = svgEl('text', {x: x + (ancre === 'start' ? -6 : 6), y: y + 18, 'text-anchor': ancre, class: 'sc-jauge-bord'}); t.textContent = txt; svg.append(t); };
  if (o.gauche != null) etiquette(o.gauche, a0, 'start');
  if (o.droite != null) etiquette(o.droite, a1, 'end');
  const centre = document.createElement('div'); centre.className = 'sc-jauge-centre';
  if (o.icone) { const i = document.createElement('div'); i.className = 'sc-jauge-icone'; i.innerHTML = o.icone; centre.append(i); }
  const t = document.createElement('p'); t.className = 'sc-jauge-titre'; t.textContent = o.titre; centre.append(t);
  const v = document.createElement('p'); v.className = 'sc-jauge-valeur'; v.textContent = o.valeur;
  if (o.unite) { const u = document.createElement('span'); u.className = 'sc-jauge-unite'; u.textContent = o.unite; v.append(u); }
  centre.append(v);
  if (o.mot) { const m = document.createElement('p'); m.className = 'sc-jauge-mot'; m.textContent = o.mot; centre.append(m); }
  if (o.sous) { const s = document.createElement('p'); s.className = 'sc-jauge-sous'; s.textContent = o.sous; centre.append(s); }
  el.append(svg, centre);
}

/* ---------- Rond à anneau (indicateurs Corps) ---------- */
// Anneau de 270° : le départ (gris) à 15 % de l'anneau, l'objectif (blanc) au bout.
// Orange : de départ à la moyenne 7 j. Bleu : valeur du jour.
function scRondAnneau(el, o) {
  el.replaceChildren();
  const S = 120, c = 60, r = 50;
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  const ang = (p) => a0 + (a1 - a0) * borne(p, 0, 1);
  const P0 = 0.15;
  const pos = (v) => (v == null || o.depart == null || o.objectif == null || o.objectif === o.depart) ? null
    : P0 + (1 - P0) * (v - o.depart) / (o.objectif - o.depart);
  const svg = svgEl('svg', {viewBox: `0 0 ${S} ${S}`, class: 'sc-anneau-svg', 'aria-hidden': 'true'});
  svg.append(svgEl('path', {d: arcD(c, c, r, a0, a1), fill: 'none', stroke: 'rgba(255,255,255,.14)', 'stroke-width': 7, 'stroke-linecap': 'round'}));
  const pm = pos(o.moyenne);
  if (pm != null && Math.abs(pm - P0) > 0.005) {
    const [d0, d1] = pm > P0 ? [P0, pm] : [pm, P0];
    svg.append(svgEl('path', {d: arcD(c, c, r, ang(d0), ang(d1)), fill: 'none', stroke: COUL.moyenne, 'stroke-width': 7, 'stroke-linecap': 'round'}));
  }
  const tick = (p, coul) => { const [x0, y0] = pt(c, c, r - 7, ang(p)), [x1, y1] = pt(c, c, r + 7, ang(p)); svg.append(svgEl('line', {x1: x0, y1: y0, x2: x1, y2: y1, stroke: coul, 'stroke-width': 2.5, 'stroke-linecap': 'round'})); };
  if (o.depart != null && o.objectif != null) { tick(P0, COUL.depart); tick(1, COUL.objectif); }
  const pj = pos(o.jour);
  if (pj != null) { const [x, y] = pt(c, c, r, ang(pj)); svg.append(svgEl('circle', {cx: x, cy: y, r: 5.5, fill: COUL.jour, stroke: '#0e0f10', 'stroke-width': 1.5})); }
  const centre = document.createElement('div'); centre.className = 'sc-anneau-centre';
  const v = document.createElement('p'); v.className = 'sc-anneau-valeur'; v.textContent = o.valeur;
  if (o.unite) { const u = document.createElement('span'); u.className = 'sc-anneau-unite'; u.textContent = ' ' + o.unite; v.append(u); }
  const d = document.createElement('p'); d.className = 'sc-anneau-delta' + (o.ton ? ' ' + o.ton : ''); d.textContent = o.delta || '';
  centre.append(v, d);
  el.append(svg, centre);
}

/* ---------- Petit rond (synthèse, style Oura) ---------- */
function scRondSimple(el, o) {
  el.replaceChildren();
  if (o.icone) { const i = document.createElement('div'); i.className = 'sc-rond-icone'; i.innerHTML = o.icone; el.append(i); }
  const v = document.createElement('p'); v.className = 'sc-rond-valeur'; v.textContent = o.valeur;
  if (o.suite) { const s = document.createElement('span'); s.className = 'sc-rond-suite'; s.textContent = o.suite; v.append(s); }
  el.append(v);
  if (o.anneau != null) {
    const svg = svgEl('svg', {viewBox: '0 0 100 100', class: 'sc-rond-anneau', 'aria-hidden': 'true'});
    svg.append(svgEl('circle', {cx: 50, cy: 50, r: 47, fill: 'none', stroke: 'rgba(255,255,255,.12)', 'stroke-width': 3}));
    if (o.anneau > 0) svg.append(svgEl('path', {d: arcD(50, 50, 47, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.min(o.anneau, 0.9999)), fill: 'none', stroke: '#fff', 'stroke-width': 3, 'stroke-linecap': 'round'}));
    el.append(svg);
  }
}

const ICO = {
  lune: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  couronne: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z"/></svg>',
  etoile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  flamme: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.5 2 3 .5-2.5-.5-5.5.5-8z"/></svg>',
  haltere: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/></svg>',
  goutte: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>'
};

/* ---------- Synthèse : dessins ---------- */
const scSyn = () => { const d = dash.data('synthese'); return d.status === 'ok' && d.data && d.data[0] ? d.data[0] : null; };
const scSc = () => { const d = dash.data('score_semaine'); return d.status === 'ok' && d.data && d.data[0] ? d.data[0] : null; };

dash.draw('rond-sommeil', (el) => {
  const s = scSyn();
  scRondSimple(el, {icone: ICO.lune, valeur: s && s.sommeil != null ? String(s.sommeil) : '—'});
});
function scDessinScore(el) {
  const s = scSc();
  scRondSimple(el, {icone: ICO.etoile, valeur: s && s.score != null ? scFmt(s.score, 1) : '—', suite: s && s.score != null ? '/10' : '', anneau: s && s.score != null ? s.score / 10 : 0});
}
dash.draw('rond-score', scDessinScore);
dash.draw('rond-score-corps', scDessinScore);
dash.draw('rond-deficit', (el) => {
  const s = scSyn();
  const v = s ? s.deficit : null;
  scRondSimple(el, {icone: ICO.flamme, valeur: v == null ? '—' : (v >= 0 ? scFmt(v, 0) : '+' + scFmt(-v, 0))});
  document.querySelectorAll('#lbl-deficit').forEach((l) => { l.textContent = v != null && v < 0 ? 'Excédent 7 j (kcal)' : 'Déficit 7 j (kcal)'; });
});
dash.draw('rond-seances', (el) => {
  const s = scSyn();
  scRondSimple(el, {icone: ICO.haltere, valeur: s ? String(s.seances_mois) : '—', suite: s ? '/' + s.jour_mois : ''});
});
dash.draw('jauge-preparation', (el) => {
  const s = scSyn();
  const R = s ? s.preparation : null;
  const autreJour = s && s.preparation_date && s.preparation_date !== scToday();
  scJaugeArc(el, {p: R == null ? null : R / 100, gauche: '0', droite: '100', ticks: [0.2, 0.4, 0.6, 0.8],
    icone: ICO.couronne, titre: 'Préparation', valeur: R == null ? '—' : String(R),
    mot: s && s.niveau ? s.niveau : (R == null ? 'En attente des données Oura' : ''),
    sous: autreJour ? 'Note du ' + scDateJ(s.preparation_date) : ''});
});
dash.draw('syn-retenir', (el) => { const s = scSyn(); el.textContent = s ? s.retenir : '—'; });
dash.draw('syn-reco', (ul) => {
  const s = scSyn();
  ul.replaceChildren(...(s ? s.reco : []).map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));
});
dash.draw('score-detail', (el) => {
  const s = scSc();
  if (!s) { el.textContent = ''; return; }
  const bits = [];
  bits.push('Perte de gras : ' + (s.gras ? scSigned(-s.gras.valeur, 1) + ' kg/sem. → ' + scFmt(s.gras.score, 1) + '/10' : 'pas assez de pesées'));
  bits.push('Séances : ' + s.seances.valeur + ' → ' + scFmt(s.seances.score, 1) + '/10');
  bits.push('Déficit : ' + (s.deficit ? scFmt(s.deficit.valeur, 0) + ' kcal sur ' + s.deficit.jours + ' j saisis → ' + scFmt(s.deficit.score, 1) + '/10' : 'aucun jour saisi'));
  el.textContent = 'Du ' + scDate(s.debut) + ' au ' + scDate(s.fin) + ' · ' + bits.join(' · ');
});

/* ---------- Corps : dessins ---------- */
const scMes = () => { const d = dash.data('mesures'); return d.status === 'ok' && d.data ? d.data : []; };
const scDer = () => { const d = dash.data('dernier'); return d.status === 'ok' && d.data && d.data[0] ? d.data[0] : null; };

dash.draw('jauge-gras', (el) => {
  const m = scMes(), z = m[m.length - 1];
  if (!z) { scJaugeArc(el, {p: null, titre: 'Masse grasse · moy. 7 j', valeur: '—', mot: 'Pas encore de pesée'}); return; }
  const depart = m[0].graisse;
  const cible = z.graisse_7j <= OBJ.gras15 ? OBJ.gras10 : OBJ.gras15;
  const p = depart === cible ? 0 : (depart - z.graisse_7j) / (depart - cible);
  const pj = depart === cible ? null : (depart - z.graisse) / (depart - cible);
  scJaugeArc(el, {p: Math.max(0, p), marque: pj,
    ticks: [0.25, 0.5, 0.75], titre: 'Masse grasse · moy. 7 j', valeur: scFmt(z.graisse_7j, 1), unite: ' %',
    mot: Math.round(Math.max(0, p) * 100) + ' % du chemin vers ' + scFmt(cible, 0) + ' %',
    sous: 'Départ ' + scFmt(depart, 1) + ' % · pesée du jour ' + scFmt(z.graisse, 1) + ' %'});
});

function scRondCorps(nom, f) {
  dash.draw(nom, (el) => { const m = scMes(); scRondAnneau(el, m.length ? f(m, m[0], m[m.length - 1], scDer()) : {valeur: '—'}); });
}
const ton = (v, sens) => (v == null || Math.round(v * 10) === 0 ? '' : ((sens === 'down' ? v < 0 : v > 0) ? 'sc-good' : 'sc-bad'));
scRondCorps('anneau-poids', (m, a, z, d) => ({depart: a.poids, objectif: d.cible15, moyenne: z.moyenne_7j, jour: z.poids,
  valeur: scFmt(z.poids, 1), unite: 'kg', delta: scSigned(d.d_poids, 1) + ' kg', ton: ton(d.d_poids, 'down'),
  _obj: scFmt(d.cible15, 1) + ' kg'}));
scRondCorps('anneau-gras', (m, a, z, d) => {
  const obj = r1v(z.masse_maigre_kg * OBJ.gras15 / (100 - OBJ.gras15));
  return {depart: a.masse_grasse_kg, objectif: obj, moyenne: z.mg_7j, jour: z.masse_grasse_kg,
    valeur: scFmt(z.masse_grasse_kg, 1), unite: 'kg', delta: scSigned(d.d_mg_kg, 1) + ' kg', ton: ton(d.d_mg_kg, 'down'), _obj: scFmt(obj, 1) + ' kg'};
});
scRondCorps('anneau-muscle', (m, a, z, d) => {
  // Objectif : garder la masse musculaire de départ (en kg) au poids cible
  const obj = r1v(a.muscle * a.poids / d.cible15);
  return {depart: a.muscle, objectif: obj, moyenne: z.muscle_7j, jour: z.muscle,
    valeur: scFmt(z.muscle, 1), unite: '%', delta: scSigned(d.d_muscle, 1) + ' pt', ton: ton(d.d_muscle, 'up'), _obj: scFmt(obj, 1) + ' %'};
});
dash.draw('anneau-taille', (el) => {
  const d = dash.data('mensu');
  const t = (d.status === 'ok' && d.data ? d.data : []).filter((x) => x.taille != null);
  if (!t.length) { scRondAnneau(el, {valeur: '—', delta: 'à mesurer'}); return; }
  const a = t[0], z = t[t.length - 1];
  const fen = t.filter((x) => x.date > scAdd(z.date, -7));
  const moy = fen.reduce((s, x) => s + x.taille, 0) / fen.length;
  const obj = OBJ.taille_cible != null ? OBJ.taille_cible : null;
  scRondAnneau(el, {depart: a.taille, objectif: obj, moyenne: moy, jour: z.taille, valeur: scFmt(z.taille, 1), unite: 'cm',
    delta: scSigned(z.taille - a.taille, 1) + ' cm', ton: ton(z.taille - a.taille, 'down')});
});
dash.draw('anneau-cible', (el) => {
  const d = scDer();
  scRondAnneau(el, {valeur: d ? scFmt(d.cible15, 1) : '—', unite: 'kg', delta: d ? 'à ' + OBJ.gras10 + ' % : ' + scFmt(d.cible10, 1) : ''});
});
// Objectifs affichés sous les ronds
dash.draw('obj-anneau', (el) => {
  const nom = el.dataset.pour, m = scMes(), d = scDer();
  if (!m.length || !d) { el.textContent = ''; return; }
  const a = m[0], z = m[m.length - 1];
  const t = {
    poids: 'objectif ' + scFmt(d.cible15, 1) + ' kg',
    gras: 'objectif ' + scFmt(r1v(z.masse_maigre_kg * OBJ.gras15 / (100 - OBJ.gras15)), 1) + ' kg',
    muscle: 'objectif ' + scFmt(r1v(a.muscle * a.poids / d.cible15), 1) + ' %',
    taille: OBJ.taille_cible != null ? 'objectif ' + scFmt(OBJ.taille_cible, 0) + ' cm' : 'objectif à définir',
    cible: 'à ' + OBJ.gras15 + ' % de gras'
  };
  el.textContent = t[nom] || '';
});
