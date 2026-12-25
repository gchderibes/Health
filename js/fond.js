/* ==========================================================================
   Fond d'écran personnalisé : photo choisie sur le téléphone, réduite et
   gardée sur cet appareil (localStorage). « Fond d'origine » la retire.
   ========================================================================== */
(function () {
  'use strict';
  const CLE = 'sante.fond';
  const VOILE = 'linear-gradient(180deg,rgba(8,9,10,.55) 0%,rgba(8,9,10,.72) 45%,rgba(8,9,10,.85) 100%)';
  function appliquer() {
    let u = null;
    try { u = localStorage.getItem(CLE); } catch (e) { /* rien */ }
    document.querySelectorAll('.sc-fond').forEach((f) => { f.style.backgroundImage = u ? VOILE + ',url("' + u + '")' : ''; });
    document.querySelectorAll('#reg-fond-origine').forEach((b) => { b.disabled = !u; });
  }
  // Réduit la photo (1 290 px de large au plus) et la compresse en JPEG
  function reduire(fichier, largeurMax, qualite) {
    return new Promise((ok, ko) => {
      const url = URL.createObjectURL(fichier);
      const img = new Image();
      img.onload = () => {
        const echelle = Math.min(1, largeurMax / img.naturalWidth, (largeurMax * 2.2) / img.naturalHeight);
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * echelle); c.height = Math.round(img.naturalHeight * echelle);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', qualite));
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('Image illisible')); };
      img.src = url;
    });
  }
  async function choisir(fichier) {
    if (!fichier) return;
    const msg = document.getElementById('reg-msg');
    const dire = (t, bon) => { if (msg) { msg.hidden = false; msg.textContent = t; msg.className = 'sc-msg ' + (bon ? 'sc-ok' : 'sc-err'); } };
    for (const [l, q] of [[1290, 0.82], [1080, 0.7], [828, 0.6]]) {
      try {
        const data = await reduire(fichier, l, q);
        localStorage.setItem(CLE, data);
        appliquer();
        dire('Nouveau fond enregistré sur ce téléphone.', true);
        return;
      } catch (e) {
        if (e && e.message === 'Image illisible') { dire('Cette image n’a pas pu être lue. Essaie une photo JPEG ou PNG.', false); return; }
        // stockage plein : on réessaie plus petit
      }
    }
    dire('La photo est trop lourde pour être gardée. Essaie une autre image.', false);
  }
  window.scFond = {appliquer, choisir, retirer: () => { try { localStorage.removeItem(CLE); } catch (e) { /* rien */ } appliquer(); }};
  appliquer();
  document.addEventListener('DOMContentLoaded', appliquer);
  window.addEventListener('load', () => {
    const entree = document.getElementById('fichier-fond');
    if (!entree) return;
    entree.addEventListener('change', () => { choisir(entree.files && entree.files[0]); entree.value = ''; });
    document.querySelectorAll('#btn-fond, #reg-fond-choisir').forEach((b) => b.addEventListener('click', () => entree.click()));
    document.querySelectorAll('#reg-fond-origine').forEach((b) => b.addEventListener('click', () => {
      window.scFond.retirer();
      const msg = document.getElementById('reg-msg'); if (msg) { msg.hidden = false; msg.textContent = 'Fond d’origine rétabli.'; msg.className = 'sc-msg sc-ok'; }
    }));
    appliquer();
  });
})();
