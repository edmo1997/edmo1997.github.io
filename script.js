// Galerie de la page projet : balayage (doigt, souris ou trackpad), vignettes et clavier
(function () {
  var galerie = document.querySelector('[data-galerie]');
  if (!galerie) return;

  var scene = galerie.querySelector('.galerie-scene');
  var principale = galerie.querySelector('.galerie-principale');
  var compteur = galerie.querySelector('.galerie-compteur');
  var vignettes = Array.prototype.slice.call(galerie.querySelectorAll('.vignette'));
  var courant = 0;
  if (!vignettes.length) return;

  principale.draggable = false;

  function precharger(i) {
    var v = vignettes[(i + vignettes.length) % vignettes.length];
    new Image().src = v.getAttribute('data-src');
  }

  // direction : 1 = image suivante (entre par la droite), -1 = précédente, 0 = sans glissement
  function afficher(i, direction) {
    courant = (i + vignettes.length) % vignettes.length;
    var v = vignettes[courant];
    principale.src = v.getAttribute('data-src');
    principale.alt = v.getAttribute('data-alt');
    compteur.textContent = (courant + 1) + ' / ' + vignettes.length;
    vignettes.forEach(function (autre) { autre.removeAttribute('aria-current'); });
    v.setAttribute('aria-current', 'true');
    precharger(courant + 1);
    precharger(courant - 1);

    principale.style.transition = 'none';
    principale.style.transform = direction ? 'translateX(' + (direction * 60) + 'px)' : 'none';
    principale.style.opacity = direction ? '0' : '1';
    void principale.offsetWidth;
    principale.style.transition = 'transform 250ms ease, opacity 250ms ease';
    principale.style.transform = 'none';
    principale.style.opacity = '1';
    majGrand(direction);
  }

  var dernierClic = { i: -1, t: 0 };

  vignettes.forEach(function (v, i) {
    v.addEventListener('click', function () {
      var maintenant = Date.now();
      if (dernierClic.i === i && maintenant - dernierClic.t < 500) {
        dernierClic = { i: -1, t: 0 };
        afficher(i, 0);
        ouvrirGrand();
        return;
      }
      dernierClic = { i: i, t: maintenant };
      afficher(i, i > courant ? 1 : -1);
    });
  });

  document.addEventListener('keydown', function (e) {
    if (grand && e.key === 'Escape') { fermerGrand(); return; }
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowLeft') afficher(courant - 1, -1);
    if (e.key === 'ArrowRight') afficher(courant + 1, 1);
  });

  // Balayage : le doigt ou la souris entraîne l'image, puis on change au-delà d'un seuil
  var departX = null;
  var dx = 0;

  scene.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    departX = e.clientX;
    dx = 0;
    arrive = true;
    scene.classList.add('glisse');
    principale.style.transition = 'none';
    scene.setPointerCapture(e.pointerId);
  });

  scene.addEventListener('pointermove', function (e) {
    if (departX === null) return;
    dx = e.clientX - departX;
    principale.style.transform = 'translateX(' + dx + 'px)';
  });

  var deplace = false;
  var arrive = false;

  function relacher() {
    if (departX === null) return;
    deplace = Math.abs(dx) > 5;
    var ouvrir = !deplace && arrive;
    var seuil = Math.min(80, scene.clientWidth * 0.12);
    departX = null;
    scene.classList.remove('glisse');
    if (Math.abs(dx) > seuil) {
      afficher(dx < 0 ? courant + 1 : courant - 1, dx < 0 ? 1 : -1);
    } else {
      principale.style.transition = 'transform 200ms ease';
      principale.style.transform = 'none';
    }
    dx = 0;
    if (ouvrir) { deplace = false; ouvrirGrand(); }
  }
  scene.addEventListener('pointerup', relacher);
  scene.addEventListener('pointercancel', function () { arrive = false; relacher(); });

  // Balayage à deux doigts sur le trackpad (Mac)
  var cumul = 0;
  var verrou = false;
  scene.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (verrou) return;
    cumul += e.deltaX;
    if (Math.abs(cumul) > 60) {
      var sens = cumul > 0 ? 1 : -1;
      cumul = 0;
      verrou = true;
      afficher(courant + sens, sens);
      setTimeout(function () { verrou = false; }, 450);
    }
  }, { passive: false });

  // Affichage en grand : un clic sur l'image principale, ou un double clic sur une vignette
  var grand = null;
  var grandImg = null;
  var dernierFocus = null;

  function majGrand(direction) {
    if (!grand) return;
    grandImg.src = vignettes[courant].getAttribute('data-src');
    grandImg.alt = vignettes[courant].getAttribute('data-alt');
    grandImg.style.transition = 'none';
    grandImg.style.transform = direction ? 'translateX(' + (direction * 60) + 'px)' : 'none';
    grandImg.style.opacity = direction ? '0' : '1';
    void grandImg.offsetWidth;
    grandImg.style.transition = 'transform 250ms ease, opacity 250ms ease';
    grandImg.style.transform = 'none';
    grandImg.style.opacity = '1';
  }

  function ouvrirGrand() {
    if (grand) return;
    dernierFocus = document.activeElement;
    grand = document.createElement('div');
    grand.className = 'grand-ecran';
    grand.setAttribute('role', 'dialog');
    grand.setAttribute('aria-modal', 'true');
    grand.setAttribute('aria-label', 'Image en grand');
    grandImg = document.createElement('img');
    grandImg.draggable = false;
    var fermer = document.createElement('button');
    fermer.type = 'button';
    fermer.className = 'grand-fermer';
    fermer.setAttribute('aria-label', 'Fermer');
    fermer.textContent = '\u00d7';
    grand.appendChild(grandImg);
    grand.appendChild(fermer);
    document.body.appendChild(grand);
    document.body.classList.add('grand-ouvert');
    majGrand(0);
    grand.tabIndex = -1;
    grand.focus({ preventScroll: true });

    // Même balayage que sur la galerie : l'image suit le doigt ou la souris.
    // Un simple clic (sans déplacement) ferme ; le défilement vertical traverse vers la page.
    var x0 = null;
    var d = 0;
    var glisse = false;
    var ouvertA = Date.now();

    grand.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      x0 = e.clientX;
      d = 0;
      glisse = false;
      grandImg.style.transition = 'none';
    });
    grand.addEventListener('pointermove', function (e) {
      if (x0 === null) return;
      d = e.clientX - x0;
      if (Math.abs(d) > 5) glisse = true;
      if (glisse) grandImg.style.transform = 'translateX(' + d + 'px)';
    });
    function finGlisse() {
      if (x0 === null) return;
      x0 = null;
      var seuil = Math.min(80, window.innerWidth * 0.12);
      if (Math.abs(d) > seuil) {
        afficher(d < 0 ? courant + 1 : courant - 1, d < 0 ? 1 : -1);
      } else {
        grandImg.style.transition = 'transform 200ms ease';
        grandImg.style.transform = 'none';
      }
      d = 0;
    }
    grand.addEventListener('pointerup', finGlisse);
    grand.addEventListener('pointercancel', function () { glisse = true; finGlisse(); });
    grand.addEventListener('click', function () {
      if (Date.now() - ouvertA < 400) return;
      if (glisse) { glisse = false; return; }
      fermerGrand();
    });

    // Trackpad : deux doigts à l'horizontale changent d'image, à la verticale la page défile
    var cumulG = 0;
    var verrouG = false;
    grand.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (verrouG) return;
      cumulG += e.deltaX;
      if (Math.abs(cumulG) > 60) {
        var sens = cumulG > 0 ? 1 : -1;
        cumulG = 0;
        verrouG = true;
        afficher(courant + sens, sens);
        setTimeout(function () { verrouG = false; }, 450);
      }
    }, { passive: false });
  }

  function fermerGrand() {
    if (!grand) return;
    document.body.removeChild(grand);
    document.body.classList.remove('grand-ouvert');
    grand = null;
    grandImg = null;
    if (dernierFocus && dernierFocus.focus) dernierFocus.focus();
  }

  scene.addEventListener('click', function () {
    if (deplace) { deplace = false; return; }
    ouvrirGrand();
  });
  scene.addEventListener('pointerdown', function () { arrive = true; }, true);

  precharger(1);
})();
