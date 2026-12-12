/* ---------- Dictée : repas et séances ---------- */
window.scDicteeInfo = {repas: '', seance: ''};

const NB = {un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10};
const nombre = (s) => (NB[s] != null ? NB[s] : Number(String(s).replace(',', '.')));
// Minuscules, virgule décimale → point, ponctuation → espace, espaces autour
const scNorm = (t) => ' ' + String(t || '').toLowerCase()
  .replace(/(\d),(\d)/g, '$1.$2').replace(/['’]/g, ' ').replace(/[,;:!?()«»"]/g, ' ')
  .replace(/\s+/g, ' ').trim() + ' ';

function scDateDite(t) {
  const today = scToday();
  if (/ apr[eè]s[- ]demain /.test(t)) return scAdd(today, 2);
  if (/ demain /.test(t)) return scAdd(today, 1);
  if (/ avant[- ]hier /.test(t)) return scAdd(today, -2);
  if (/ hier /.test(t)) return scAdd(today, -1);
  const MO = ['janvier', 'f[eé]vrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'ao[uû]t', 'septembre', 'octobre', 'novembre', 'd[eé]cembre'];
  for (let i = 0; i < 12; i++) {
    const m = t.match(new RegExp(' (\\d{1,2}|1er) ' + MO[i] + ' '));
    if (m) {
      const j = m[1] === '1er' ? 1 : Number(m[1]);
      let y = Number(today.slice(0, 4));
      let d = `${y}-${String(i + 1).padStart(2, '0')}-${String(j).padStart(2, '0')}`;
      if (d < scAdd(today, -180)) { y++; d = `${y}-${String(i + 1).padStart(2, '0')}-${String(j).padStart(2, '0')}`; }
      return d;
    }
  }
  const J = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  for (let i = 0; i < 7; i++) {
    if (t.includes(' ' + J[i] + ' ')) {
      const cur = new Date(today + 'T00:00:00Z').getUTCDay();
      let diff = (i - cur + 7) % 7;
      if (/ dernier /.test(t)) diff = diff === 0 ? -7 : diff - 7;
      return scAdd(today, diff);
    }
  }
  return null;
}

function scKcal(t) {
  const m = t.match(/ (\d+(?:\.\d+)?) ?(?:k?cal\w*|kilo ?calories?) /);
  return m ? nombre(m[1]) : undefined;
}

function scParseRepas(texte) {
  const t = scNorm(texte), r = {};
  r.kcal = scKcal(t);
  let m = t.match(/ (\d+(?:\.\d+)?) ?(?:g|gr|grammes?) (?:de |d )?prot/) || t.match(/ prot\w* (?:de )?(\d+(?:\.\d+)?) /);
  if (m) r.proteines = nombre(m[1]);
  m = t.match(/ (\d+(?:\.\d+)?|un|une|deux|trois|quatre|cinq|six) (?:verres?|bi[eè]res?|coupes?|cocktails?|pintes?|demis?|shots?) /);
  if (m) r.alcool = nombre(m[1]);
  if (/ petit[- ]d[eé]j/.test(t)) r.moment = 'Petit-déjeuner';
  else if (/ d[eé]j(?:euner)? | midi /.test(t)) r.moment = 'Déjeuner';
  else if (/ d[iî]ner | soir /.test(t)) r.moment = 'Dîner';
  else if (/ snack | collation | go[uû]ter | en-cas | encas /.test(t)) r.moment = 'Snack';
  else if (/ boisson /.test(t)) r.moment = 'Boisson';
  r.date = scDateDite(t);
  if (r.kcal === undefined) {
    const n = t.match(/ (\d{2,4}) /);
    if (n && Number(n[1]) !== r.proteines) r.kcal = Number(n[1]);
  }
  // Description : la phrase sans les chiffres, unités, moments et dates
  let nom = t
    .replace(/ \d+(?:\.\d+)? ?(?:k?cal\w*|kilo ?calories?|g|gr|grammes?|verres?|bi[eè]res?|coupes?|cocktails?|pintes?|demis?|shots?)(?= )/g, ' ')
    .replace(/ (?:de |d )?prot\S*(?= )/g, ' ')
    .replace(/ (?:petit[- ]d[eé]jeuner|petit[- ]d[eé]j|d[eé]jeuner|d[iî]ner|snack|collation|go[uû]ter|encas|en-cas|boisson|midi|soir|hier|avant[- ]hier|aujourd hui|ce|un|une|deux|trois|\d+(?:\.\d+)?)(?= )/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .replace(/^(?:de|d|avec|et|pour|au|à|a|:)\s+/g, '').replace(/\s+(?:de|d|avec|et|pour|au|à|a)$/g, '');
  if (nom) r.nom = (nom.charAt(0).toUpperCase() + nom.slice(1)).slice(0, 60);
  return r;
}

const TYPES_DITS = [
  [/ pecs? | pectora/, 'Pecs'], [/ dos /, 'Dos'], [/ [eé]paules? /, 'Épaules'], [/ abdos?| abs | gainage /, 'Abdos'],
  [/ biceps | bras /, 'Biceps'], [/ triceps /, 'Triceps'], [/ jambes? | legs? | squats? | cuisses? /, 'Jambes'], [/ cardio/, 'Cardio'],
  [/ course | courir | couru | footing | jogging | run | running /, 'Course'], [/ surf/, 'Surf'], [/ marche | rando/, 'Marche'],
  [/ v[eé]lo | cycl/, 'Vélo'], [/ mobilit| [eé]tirements? | stretching | yoga /, 'Mobilité']];

function scParseSeance(texte) {
  let t = scNorm(texte);
  const r = {};
  const trouves = [];
  TYPES_DITS.forEach(([re, type]) => { const i = t.search(re); if (i >= 0) trouves.push([i, type]); });
  r.types = trouves.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  let m = t.match(/ (?:à|a|vers) (\d{1,2}) ?h ?(\d{2})? /);
  if (m) { r.heure = String(m[1]).padStart(2, '0') + ':' + (m[2] || '00'); t = t.replace(m[0], ' '); }
  if (/ (?:une )?heure et demie /.test(t)) r.duree = 90;
  else if (/ (?:une )?demi[- ]heure /.test(t)) r.duree = 30;
  else if ((m = t.match(/ (\d) ?h(?:eures?)? ?(\d{1,2})? /))) r.duree = Number(m[1]) * 60 + (m[2] ? Number(m[2]) : 0);
  else if ((m = t.match(/ (\d+) ?(?:min|minutes?|mn) /))) r.duree = Number(m[1]);
  else if (/ une heure /.test(t)) r.duree = 60;
  m = t.match(/ (\d+(?:\.\d+)?) ?(?:km|kilom\w*) /);
  if (m) r.distance = nombre(m[1]);
  m = t.match(/ (?:intensit\S*|rpe) (?:de )?(\d+) /) || t.match(/ (\d+) sur 10 /);
  if (m) r.rpe = Number(m[1]);
  r.kcal = scKcal(t);
  r.date = scDateDite(t) || scToday();
  r.statut = (r.date > scToday() || / pr[eé]vo| planifi| programm/.test(t)) ? 'planifiee' : 'faite';
  m = String(texte || '').match(/notes?\s*:?\s*(.+)$/i);
  if (m) r.notes = m[1].trim().slice(0, 200);
  return r;
}

/* ---------- Remplissage des formulaires ---------- */
function scChamp(formId, name, v) {
  document.querySelectorAll('#' + formId).forEach((f) => {
    const el = f.elements.namedItem(name);
    if (el) el.value = v == null ? '' : String(v).replace('.', ',');
  });
}
function scOuvreForm(formId) {
  document.querySelectorAll('#' + formId).forEach((f) => { const d = f.closest('details'); if (d) d.open = true; });
}

function scRemplirRepas(texte) {
  const r = scParseRepas(texte);
  // Sans kcal dites : estimation à partir des aliments (« deux œufs, un avocat… »)
  if (scKcal(scNorm(texte)) === undefined && window.scEstimerRepas) {
    const e = scEstimerRepas(texte);
    if (e.items.length) {
      scOuvreForm('form-repas');
      if (r.date) document.querySelectorAll('#form-repas').forEach((f) => { const j = f.elements.namedItem('jour'); if (j) j.value = r.date; });
      if (r.moment) scChamp('form-repas', 'moment', r.moment);
      scChamp('form-repas', 'kcal', e.kcal);
      scChamp('form-repas', 'proteines', e.proteines);
      scChamp('form-repas', 'alcool', e.alcool || '');
      const nom = e.items.map((i, k) => (k ? i.libelle.charAt(0).toLowerCase() + i.libelle.slice(1) : i.libelle)).join(', ');
      scChamp('form-repas', 'nom', nom.length > 60 ? nom.slice(0, 59) + '…' : nom);
      const lignes = e.items.map((i) => '• ' + i.libelle + ' : ' + scFmt(i.kcal, 0) + ' kcal, ' + scFmt(i.prot, 0) + ' g de protéines');
      scDicteeInfo.repas = 'Estimation d’après des valeurs moyennes' + (r.date && r.date !== scToday() ? ' (' + scDateJ(r.date) + ')' : '') + ' :\n'
        + lignes.join('\n') + '\nTotal : ' + scFmt(e.kcal, 0) + ' kcal, ' + scFmt(e.proteines, 0) + ' g de protéines.'
        + (e.inconnus.length ? '\nNon reconnu : ' + e.inconnus.join(', ') + '. Ajoute-le aux chiffres à la main.' : '')
        + '\nVérifie ou corrige les chiffres, puis touche « Ajouter ».';
      dash.draw('dictee-repas-info');
      return;
    }
  }
  scOuvreForm('form-repas');
  if (r.date) document.querySelectorAll('#form-repas').forEach((f) => { const j = f.elements.namedItem('jour'); if (j) j.value = r.date; });
  if (r.moment) scChamp('form-repas', 'moment', r.moment);
  scChamp('form-repas', 'kcal', r.kcal);
  scChamp('form-repas', 'proteines', r.proteines);
  scChamp('form-repas', 'alcool', r.alcool);
  scChamp('form-repas', 'nom', r.nom);
  scDicteeInfo.repas = r.kcal === undefined
    ? 'Je n’ai reconnu ni aliment ni kcal. Exemples : « deux œufs, un avocat et deux tranches de pain de mie » ou « déjeuner 650 kcal 45 g de protéines ».'
    : 'Compris : ' + [r.date && r.date !== scToday() ? scDateJ(r.date) : '', r.moment || '', scFmt(r.kcal, 0) + ' kcal',
      r.proteines != null ? scFmt(r.proteines, Number.isInteger(r.proteines) ? 0 : 1) + ' g de protéines' : '',
      r.alcool ? r.alcool + ' verre(s)' : '', r.nom || ''].filter(Boolean).join(' · ') + '. Vérifie puis touche « Ajouter ».';
  dash.draw('dictee-repas-info');
}

function scRemplirSeance(texte) {
  const r = scParseSeance(texte);
  // Une ligne d'exercice par groupe ou activité reconnue
  const CARDIO = {'Course': 'Course', 'Vélo': 'Vélo', 'Marche': 'Marche rapide', 'Surf': 'Surf', 'Mobilité': 'Mobilité / étirements'};
  const lignes = [];
  r.types.forEach((t) => {
    if (CARDIO[t] || t === 'Cardio') {
      const ex = CARDIO[t] || (scExosDuGroupe('Cardio').recents[0] || 'Course');
      lignes.push({groupe: 'Cardio', exercice: ex, minutes: r.duree, km: r.distance});
    } else if (GROUPES_MUSCU.includes(t)) {
      const {recents, autres} = scExosDuGroupe(t);
      const ex = recents[0] || autres[0];
      const d = scDernierePerf(ex);
      lignes.push(Object.assign({groupe: t, exercice: ex}, scFusion(scDefaut(t, ex), d)));
    }
  });
  if (lignes.length) scChargerSeance(lignes, {date: r.date, defiler: false});
  else document.querySelectorAll('#form-seance').forEach((f) => { const j = f.elements.namedItem('jour'); if (j) j.value = r.date; });
  scChamp('form-seance', 'heure', r.heure || '');
  scChamp('form-seance', 'duree_min', lignes.some((l) => l.groupe !== 'Cardio') ? r.duree : '');
  scChamp('form-seance', 'rpe', r.rpe);
  scChamp('form-seance', 'kcal', r.kcal);
  scChamp('form-seance', 'statut', r.statut);
  scChamp('form-seance', 'notes', r.notes);
  if (!r.types.length) {
    scDicteeInfo.seance = 'Je n’ai pas reconnu le type de séance. Exemple : « demain 18 h pecs et triceps » ou « course 6 km 30 minutes ».';
  } else {
    const quand = (r.date === scToday() ? 'aujourd’hui' : scDateJ(r.date)) + (r.heure ? ' à ' + r.heure : '');
    scDicteeInfo.seance = 'Compris : ' + r.types.join(' + ') + ' · ' + quand + ' · ' + (r.statut === 'planifiee' ? 'planifiée' : 'faite')
      + '. J’ai mis un exercice par groupe, avec tes dernières charges : change l’exercice, ajoute-en avec « + Ajouter un exercice », puis « Enregistrer ».';
  }
  dash.draw('dictee-seance-info');
}

dash.draw('dictee-repas-info', (el) => { el.textContent = scDicteeInfo.repas; });
dash.draw('dictee-seance-info', (el) => { el.textContent = scDicteeInfo.seance; });

/* ---------- Micro ---------- */
function scMicro(prefix, remplir) {
  const show = (id, on) => document.querySelectorAll('#' + id).forEach((p) => { p.hidden = !on; });
  const champ = () => document.getElementById('dictee-' + prefix + '-texte');
  const indispo = () => { show('dictee-' + prefix + '-indispo', true); const c = champ(); if (c) c.focus(); };
  document.querySelectorAll('#dictee-' + prefix + '-micro').forEach((b) => {
    b.addEventListener('click', () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { indispo(); return; }
      let rec;
      try { rec = new SR(); } catch (e) { indispo(); return; }
      rec.lang = 'fr-FR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      b.disabled = true;
      show('dictee-' + prefix + '-ecoute', true);
      show('dictee-' + prefix + '-indispo', false);
      rec.onresult = (ev) => {
        const txt = Array.from(ev.results).map((x) => x[0].transcript).join(' ');
        const c = champ(); if (c) c.value = txt;
        remplir(txt);
      };
      rec.onerror = (ev) => { if (ev.error !== 'no-speech' && ev.error !== 'aborted') indispo(); };
      rec.onend = () => { b.disabled = false; show('dictee-' + prefix + '-ecoute', false); };
      try { rec.start(); } catch (e) { b.disabled = false; show('dictee-' + prefix + '-ecoute', false); indispo(); }
    });
  });
  document.querySelectorAll('#dictee-' + prefix + '-remplir').forEach((b) => {
    b.addEventListener('click', () => { const c = champ(); if (c && c.value.trim()) remplir(c.value); });
  });
  document.querySelectorAll('#dictee-' + prefix + '-texte').forEach((c) => {
    c.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); if (c.value.trim()) remplir(c.value); } });
  });
}
scMicro('repas', scRemplirRepas);
scMicro('seance', scRemplirSeance);
