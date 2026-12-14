// ===== Les 8 mini-jeux =====
// Chaque jeu reçoit un niveau (0, 1 ou 2) et deux fonctions : gagner() et perdre("raison").

const zone = document.getElementById("zone");
const consigne = document.getElementById("consigne");
const info = document.getElementById("info");

let partie = {};        // les informations de la partie en cours
let chronos = [];       // les chronos à arrêter quand on quitte
let animation = null;   // la boucle d'animation
let touches = {};       // les touches enfoncées
let surTouche = null;   // fonction appelée quand on appuie sur une touche

const FLECHES = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

document.addEventListener("keydown", function (e) {
  if (!surTouche) return;
  if (FLECHES.includes(e.key) || e.key === " ") e.preventDefault(); // la page ne défile pas
  touches[e.key] = true;
  if (!e.repeat) surTouche(e.key);
});
document.addEventListener("keyup", function (e) { touches[e.key] = false; });

function toutArreter() {
  chronos.forEach(clearTimeout); // arrête aussi les setInterval
  chronos = [];
  cancelAnimationFrame(animation);
  animation = null;
  touches = {};
  surTouche = null;
}

function plusTard(action, ms) {
  chronos.push(setTimeout(action, ms));
}

// Appelle miseAJour() 60 fois par seconde, quel que soit l'écran
function boucle(miseAJour) {
  let avant = null;
  let reste = 0;
  const moi = chronos; // change quand la partie s'arrête
  function image(maintenant) {
    if (avant !== null) reste += Math.min(maintenant - avant, 100);
    avant = maintenant;
    while (reste >= 1000 / 60) {
      miseAJour();
      reste -= 1000 / 60;
      if (moi !== chronos) return;
    }
    animation = requestAnimationFrame(image);
  }
  animation = requestAnimationFrame(image);
}

function hasard(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function creer(balise, texte, classe) {
  const element = document.createElement(balise);
  if (texte !== undefined) element.textContent = texte;
  if (classe) element.className = classe;
  return element;
}

// Une zone de dessin de 390 x 300 pixels
function creerDessin() {
  const toile = creer("canvas");
  toile.width = 390;
  toile.height = 300;
  zone.appendChild(toile);
  return toile.getContext("2d");
}

function rectangle(c, x, y, l, h, couleur) {
  c.fillStyle = couleur;
  c.fillRect(x, y, l, h);
}

// Dessine un emoji centré sur (x, y)
function emoji(c, texte, x, y, taille) {
  c.font = taille + "px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "white";
  c.fillText(texte, x, y);
}

// ----- 1) Le vol du traîneau -----
function jeuTraineau(niveau, gagner, perdre) {
  const but = [8, 12, 16][niveau];
  const trou = [125, 110, 100][niveau];
  const vitesse = [2.2, 2.7, 3.1][niveau];
  const c = creerDessin();
  consigne.textContent = "Espace ou clic pour monter. Passe " + but + " cheminées." +
    (niveau === 2 ? " Attention, elles bougent !" : "");

  partie = { y: 150, v: 0, parti: false, passes: 0, t: 0, murs: [], trou: trou };
  let hauteur = 150;
  for (let i = 0; i < but; i++) {
    hauteur = Math.max(80, Math.min(220, hauteur + hasard(-70, 70)));
    partie.murs.push({ x: 420 + i * 200, base: hauteur, y: hauteur, passe: false });
  }

  function voler() {
    partie.parti = true;
    partie.v = -4.6;
  }
  surTouche = function (touche) { if (touche === " " || touche === "ArrowUp") voler(); };
  c.canvas.addEventListener("pointerdown", voler);

  boucle(function () {
    if (partie.parti) {
      partie.t++;
      partie.v += 0.25;
      partie.y += partie.v;
    }
    rectangle(c, 0, 0, 390, 300, "#0b1d33");
    for (const mur of partie.murs) {
      if (partie.parti) mur.x -= vitesse;
      if (niveau === 2) mur.y = mur.base + Math.sin(partie.t / 30 + mur.base) * 22;
      rectangle(c, mur.x, 0, 45, mur.y - trou / 2, "#8e3b2f");
      rectangle(c, mur.x, mur.y + trou / 2, 45, 300, "#8e3b2f");
      const touche = mur.x < 96 && mur.x + 45 > 64 &&
        (partie.y - 10 < mur.y - trou / 2 || partie.y + 10 > mur.y + trou / 2);
      if (touche) return perdre("Boum ! Tu as touché une cheminée.");
      if (!mur.passe && mur.x + 45 < 64) {
        mur.passe = true;
        partie.passes++;
      }
    }
    emoji(c, "🛷", 80, partie.y, 30);
    info.textContent = partie.passes + " / " + but;
    if (partie.y > 300 || partie.y < 0) return perdre("Le traîneau s'est perdu !");
    if (partie.passes === but) gagner();
  });
}

// ----- 2) Le pingouin sur la glace (énigme) -----
const DIRECTIONS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

// Fait glisser le pingouin jusqu'au prochain obstacle
function glisser(grille, x, y, poissons, direction) {
  const [dx, dy] = DIRECTIONS[direction];
  while (true) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= 9 || ny >= 7 || grille.rochers.has(ny * 9 + nx)) break;
    x = nx;
    y = ny;
    const n = grille.poissons.indexOf(y * 9 + x);
    if (n >= 0) poissons |= 1 << n; // on retient les poissons ramassés
  }
  return { x: x, y: y, poissons: poissons };
}

// Cherche la solution la plus courte (parcours en largeur)
function resoudre(grille) {
  const tous = (1 << grille.poissons.length) - 1;
  const file = [{ x: 0, y: 0, poissons: 0, chemin: [] }];
  const vus = new Set(["0,0,0"]);
  while (file.length) {
    const etat = file.shift();
    for (const direction in DIRECTIONS) {
      const suite = glisser(grille, etat.x, etat.y, etat.poissons, direction);
      suite.chemin = etat.chemin.concat(direction);
      if (suite.y * 9 + suite.x === grille.igloo && suite.poissons === tous) return suite.chemin;
      const cle = suite.x + "," + suite.y + "," + suite.poissons;
      if (!vus.has(cle)) {
        vus.add(cle);
        file.push(suite);
      }
    }
  }
  return null;
}

// Invente des grilles au hasard jusqu'à en trouver une assez difficile
function inventerGrille(nbPoissons, minimum) {
  while (true) {
    const cases = new Set();
    while (cases.size < 13 + nbPoissons) cases.add(hasard(1, 62));
    const liste = Array.from(cases).sort(function () { return Math.random() - 0.5; });
    const grille = {
      igloo: liste[0],
      poissons: liste.slice(1, 1 + nbPoissons),
      rochers: new Set(liste.slice(1 + nbPoissons))
    };
    grille.solution = resoudre(grille);
    if (grille.solution && grille.solution.length >= minimum) return grille;
  }
}

function jeuGlace(niveau, gagner, perdre) {
  const grille = inventerGrille(niveau, [4, 6, 8][niveau]);
  const maximum = grille.solution.length + [5, 4, 3][niveau];
  const c = creerDessin();
  consigne.textContent = "Flèches : le pingouin glisse jusqu'à un obstacle. " +
    (niveau > 0 ? "Ramasse les poissons, puis arrête-toi" : "Arrête-toi") + " sur l'igloo.";
  let coups;

  function dessiner() {
    rectangle(c, 0, 0, 390, 300, "#cdeefd");
    for (let i = 0; i < 63; i++) {
      const x = (i % 9) * 43 + 23, y = Math.floor(i / 9) * 42 + 24;
      c.strokeStyle = "#a9d8f0";
      c.strokeRect(x - 21, y - 21, 43, 42);
      if (grille.rochers.has(i)) emoji(c, "🪨", x, y, 28);
      if (i === grille.igloo) emoji(c, "🛖", x, y, 30);
      const n = grille.poissons.indexOf(i);
      if (n >= 0 && !(partie.poissons & (1 << n))) emoji(c, "🐟", x, y, 26);
    }
    emoji(c, "🐧", partie.x * 43 + 23, partie.y * 42 + 24, 30);
    info.textContent = "Glissades restantes : " + (maximum - coups);
  }

  function recommencer() {
    partie = { x: 0, y: 0, poissons: 0, grille: grille };
    coups = 0;
    dessiner();
  }

  const bouton = creer("button", "Recommencer la grille");
  bouton.addEventListener("click", function () { bouton.blur(); recommencer(); });
  zone.appendChild(bouton);

  surTouche = function (touche) {
    if (!DIRECTIONS[touche]) return;
    Object.assign(partie, glisser(grille, partie.x, partie.y, partie.poissons, touche));
    coups++;
    dessiner();
    if (partie.y * 9 + partie.x === grille.igloo && partie.poissons === (1 << niveau) - 1) return gagner();
    if (coups === maximum) perdre("Plus de glissades !");
  };
  recommencer();
}

// ----- 3) La guirlande en panne (énigme) -----
function jeuGuirlande(niveau, gagner, perdre) {
  const taille = [3, 4, 5][niveau];
  const melanges = [3, 5, 8][niveau];
  let coups = [10, 16, 24][niveau];
  const lampes = new Array(taille * taille).fill(true);
  const boutons = [];
  consigne.textContent = "Allume toutes les lampes. Un clic change la lampe ET ses voisines.";

  // Inverse une lampe et ses 4 voisines
  function appuyer(n) {
    const x = n % taille, y = Math.floor(n / taille);
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
      const a = x + d[0], b = y + d[1];
      if (a >= 0 && b >= 0 && a < taille && b < taille) lampes[b * taille + a] = !lampes[b * taille + a];
    });
  }

  function dessiner() {
    boutons.forEach(function (b, i) { b.textContent = lampes[i] ? "💡" : "⚫"; });
    info.textContent = "Clics restants : " + coups;
  }

  // On part de la solution et on mélange : c'est donc toujours faisable
  let secret;
  do {
    lampes.fill(true);
    secret = new Set();
    while (secret.size < melanges) secret.add(hasard(0, taille * taille - 1));
    secret.forEach(appuyer);
  } while (lampes.every(Boolean));
  partie = { secret: Array.from(secret) };

  const grille = creer("div", undefined, "grille");
  grille.style.gridTemplateColumns = "repeat(" + taille + ", 1fr)";
  lampes.forEach(function (_, i) {
    const bouton = creer("button", "", "carte");
    bouton.addEventListener("click", function () {
      appuyer(i);
      coups--;
      dessiner();
      if (lampes.every(Boolean)) return gagner();
      if (coups === 0) perdre("Court-circuit ! Plus de clics.");
    });
    boutons.push(bouton);
    grille.appendChild(bouton);
  });
  zone.appendChild(grille);
  dessiner();
}

// ----- 4) L'usine du Père Noël -----
function jeuUsine(niveau, gagner, perdre) {
  const total = [15, 20, 30][niveau];
  const delai = [2200, 1600, 1300][niveau];
  let faits = 0, erreurs = 0, chrono;
  consigne.textContent = "Flèches : 🔴 à gauche, 🟢 à droite" +
    (niveau > 0 ? ", charbon ⬛ en bas" : "") +
    (niveau === 2 ? ". La règle des couleurs s'INVERSE parfois !" : ".") + " Appuie sur Espace pour démarrer.";

  const regle = creer("p", "", "mot");
  const objet = creer("p", "📦", "geant");
  zone.append(regle, objet);
  partie = { attendu: null };

  function suivant() {
    if (faits === total) return gagner();
    const inverse = niveau === 2 && Math.floor(faits / 6) % 2 === 1;
    regle.textContent = inverse ? "⚠️ INVERSÉ : 🟢 ←  → 🔴" : "🔴 ←  → 🟢";
    const sorte = hasard(0, niveau > 0 ? 2 : 1);
    objet.textContent = ["🔴", "🟢", "⬛"][sorte];
    if (sorte === 2) partie.attendu = "ArrowDown";
    else partie.attendu = (sorte === 0) !== inverse ? "ArrowLeft" : "ArrowRight";
    chrono = setTimeout(function () { repondre("trop tard"); }, delai);
    chronos.push(chrono);
    info.textContent = faits + " / " + total + " — erreurs : " + erreurs + " / 2";
  }

  function repondre(touche) {
    clearTimeout(chrono);
    if (touche !== partie.attendu) erreurs++;
    faits++;
    if (erreurs > 2) return perdre("Trop d'erreurs, l'usine est bloquée !");
    partie.attendu = null;
    objet.textContent = "…";
    plusTard(suivant, 250);
  }

  let demarre = false;
  surTouche = function (touche) {
    if (!demarre && touche === " ") {
      demarre = true;
      suivant();
    } else if (partie.attendu && FLECHES.includes(touche)) {
      repondre(touche);
    }
  };
}

// ----- 5) Le labyrinthe dans le noir -----
function creerLabyrinthe(taille) {
  const murs = [];
  for (let y = 0; y < taille; y++) murs.push(new Array(taille).fill(true));
  // On creuse des couloirs en avançant de 2 cases à la fois
  function creuser(x, y) {
    murs[y][x] = false;
    [[2, 0], [-2, 0], [0, 2], [0, -2]].sort(function () { return Math.random() - 0.5; })
      .forEach(function (d) {
        const nx = x + d[0], ny = y + d[1];
        if (ny > 0 && ny < taille && nx > 0 && nx < taille && murs[ny][nx]) {
          murs[y + d[1] / 2][x + d[0] / 2] = false;
          creuser(nx, ny);
        }
      });
  }
  creuser(1, 1);
  return murs;
}

function jeuLabyrinthe(niveau, gagner, perdre) {
  const taille = [11, 13, 15][niveau];
  const lumiere = [3.2, 2.6, 2.1][niveau];
  let temps = [60, 90, 120][niveau];
  const pas = 300 / taille;
  const c = creerDessin();
  consigne.textContent = "Flèches. Trouve les " + (niveau + 1) + " clé(s) dans le noir, puis la porte.";
  const murs = creerLabyrinthe(taille);
  const fin = taille - 2;
  partie = { x: 1, y: 1, murs: murs, porte: [fin, fin], cles: [] };
  [[fin, 1], [1, fin], [Math.floor(taille / 2) | 1, Math.floor(taille / 2) | 1]]
    .slice(0, niveau + 1).forEach(function (p) { partie.cles.push(p); });

  function dessiner() {
    rectangle(c, 0, 0, 390, 300, "#000");
    for (let y = 0; y < taille; y++) {
      for (let x = 0; x < taille; x++) {
        if (Math.hypot(x - partie.x, y - partie.y) > lumiere) continue; // dans le noir
        const px = 45 + x * pas, py = y * pas;
        rectangle(c, px, py, pas + 1, pas + 1, murs[y][x] ? "#1e5631" : "#d9e6f2");
        if (partie.cles.some(function (k) { return k[0] === x && k[1] === y; })) {
          emoji(c, "🔑", px + pas / 2, py + pas / 2, pas * 0.8);
        }
        if (x === fin && y === fin) emoji(c, "🚪", px + pas / 2, py + pas / 2, pas * 0.8);
      }
    }
    emoji(c, "🧝", 45 + partie.x * pas + pas / 2, partie.y * pas + pas / 2, pas * 0.9);
    info.textContent = "Temps : " + temps + " s — clés restantes : " + partie.cles.length;
  }

  surTouche = function (touche) {
    if (!DIRECTIONS[touche]) return;
    const nx = partie.x + DIRECTIONS[touche][0], ny = partie.y + DIRECTIONS[touche][1];
    if (murs[ny][nx]) return;
    partie.x = nx;
    partie.y = ny;
    partie.cles = partie.cles.filter(function (k) { return k[0] !== nx || k[1] !== ny; });
    dessiner();
    if (nx === fin && ny === fin && partie.cles.length === 0) gagner();
  };
  chronos.push(setInterval(function () {
    temps--;
    dessiner();
    if (temps <= 0) perdre("La lampe s'est éteinte !");
  }, 1000));
  dessiner();
}

// ----- 6) Le coffre à code secret (logique) -----
function jeuCoffre(niveau, gagner, perdre) {
  const longueur = [3, 4, 5][niveau];
  const symboles = ["🎅", "🎁", "⛄", "🔔", "🦌", "🍪", "❄️"].slice(0, [5, 6, 7][niveau]);
  let essais = [7, 9, 11][niveau];
  const code = [];
  for (let i = 0; i < longueur; i++) code.push(symboles[hasard(0, symboles.length - 1)]);
  partie = { code: code };
  let proposition = [];
  consigne.textContent = "Trouve le code de " + longueur + " symboles. ✅ = bien placé, 🔄 = mal placé.";

  const historique = creer("div");
  const ligne = creer("p", "", "mot");
  const clavier = creer("div");
  zone.append(historique, ligne, clavier);

  function afficher() {
    ligne.textContent = proposition.join("") + "❔".repeat(longueur - proposition.length);
    info.textContent = "Essais restants : " + essais;
  }

  function verifier() {
    let places = 0;
    const resteCode = [], resteProp = [];
    code.forEach(function (s, i) {
      if (proposition[i] === s) places++;
      else {
        resteCode.push(s);
        resteProp.push(proposition[i]);
      }
    });
    let malPlaces = 0;
    resteProp.forEach(function (s) {
      const i = resteCode.indexOf(s);
      if (i >= 0) {
        malPlaces++;
        resteCode.splice(i, 1);
      }
    });
    historique.appendChild(creer("div", proposition.join(" ") + "   ✅ " + places + "   🔄 " + malPlaces));
    essais--;
    proposition = [];
    afficher();
    if (places === longueur) return gagner();
    if (essais === 0) perdre("Coffre bloqué ! Le code était " + code.join(""));
  }

  symboles.forEach(function (s) {
    const bouton = creer("button", s);
    bouton.addEventListener("click", function () {
      proposition.push(s);
      afficher();
      if (proposition.length === longueur) verifier();
    });
    clavier.appendChild(bouton);
  });
  const effacer = creer("button", "⌫");
  effacer.addEventListener("click", function () { proposition.pop(); afficher(); });
  clavier.appendChild(effacer);
  afficher();
}

// ----- 7) Le concert de Noël (rythme) -----
let son = null;

function jouerNote(frequence) {
  try {
    son = son || new AudioContext();
    const note = son.createOscillator(), volume = son.createGain();
    note.type = "triangle";
    note.frequency.value = frequence;
    volume.gain.setValueAtTime(0.25, son.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, son.currentTime + 0.4);
    note.connect(volume).connect(son.destination);
    note.start();
    note.stop(son.currentTime + 0.4);
  } catch (e) {
    // pas de son disponible : le jeu marche quand même
  }
}

function jeuConcert(niveau, gagner, perdre) {
  // L'air de "Jingle Bells" (1857) : 0 = do, 1 = ré, 2 = mi, 3 = fa, 4 = sol
  const air = "2222222401233333222211214".split("").map(Number);
  const frequences = [262, 294, 330, 349, 392];
  const total = [20, 32, 48][niveau];
  const ecart = [42, 32, 25][niveau];     // images entre deux notes
  const vitesse = [2.4, 3, 3.6][niveau];
  const droit = [6, 6, 5][niveau];        // erreurs autorisées
  const c = creerDessin();
  consigne.textContent = "Appuie sur la flèche quand la note touche la ligne. " + droit + " erreurs max.";
  let erreurs = 0;
  partie = { notes: [] };
  for (let i = 0; i < total; i++) {
    partie.notes.push({ couloir: hasard(0, 3), y: -i * ecart * vitesse, hauteur: air[i % air.length], fini: false });
  }
  const fleches = ["ArrowLeft", "ArrowDown", "ArrowUp", "ArrowRight"];
  const dessins = ["⬅️", "⬇️", "⬆️", "➡️"];

  surTouche = function (touche) {
    const couloir = fleches.indexOf(touche);
    if (couloir < 0) return;
    const note = partie.notes.find(function (n) {
      return !n.fini && n.couloir === couloir && Math.abs(n.y - 260) < 30;
    });
    if (note) {
      note.fini = true;
      jouerNote(frequences[note.hauteur]);
    } else {
      erreurs++;
    }
  };

  boucle(function () {
    rectangle(c, 0, 0, 390, 300, "#1b1035");
    rectangle(c, 0, 258, 390, 4, "#f1c40f");
    for (let i = 0; i < 4; i++) emoji(c, dessins[i], 60 + i * 90, 285, 22);
    for (const note of partie.notes) {
      note.y += vitesse;
      if (note.fini) continue;
      if (note.y > 290) {
        note.fini = true;
        erreurs++;
      } else {
        emoji(c, dessins[note.couloir], 60 + note.couloir * 90, note.y, 30);
      }
    }
    const restantes = partie.notes.filter(function (n) { return !n.fini; }).length;
    info.textContent = "Notes restantes : " + restantes + " — erreurs : " + erreurs + " / " + droit;
    if (erreurs > droit) return perdre("Le concert est raté !");
    if (restantes === 0) gagner();
  });
}

// ----- 8) Le combat contre le Yéti (BOSS) -----
function jeuBoss(niveau, gagner, perdre) {
  const vieMax = [10, 15, 22][niveau];
  const rythme = [55, 46, 42][niveau]; // images entre deux attaques
  const c = creerDessin();
  consigne.textContent = "← → pour esquiver, Espace pour lancer des boules de neige." +
    (niveau === 2 ? " Le Yéti s'énerve à mi-vie !" : "");
  partie = { x: 195, coeurs: 5, vie: vieMax, boss: 195, sens: 1, t: 0, tirs: [], boules: [], recharge: 0, invincible: 0 };
  surTouche = function () {};

  boucle(function () {
    const enerve = niveau === 2 && partie.vie <= vieMax / 2;
    partie.t++;
    partie.recharge--;
    partie.invincible--;
    if (touches.ArrowLeft) partie.x = Math.max(20, partie.x - 4.5);
    if (touches.ArrowRight) partie.x = Math.min(370, partie.x + 4.5);
    if (touches[" "] && partie.recharge <= 0) {
      partie.tirs.push({ x: partie.x, y: 260 });
      partie.recharge = 18;
    }
    partie.boss += partie.sens * (1.5 + niveau * 0.6 + (enerve ? 1 : 0));
    if (partie.boss > 355 || partie.boss < 35) partie.sens *= -1;

    if (partie.t % rythme === 0) {
      // à partir du niveau moyen, le Yéti vise le joueur
      const vise = niveau > 0 ? (partie.x - partie.boss) / 68 : 0;
      (enerve ? [-1.3, 0, 1.3] : [0]).forEach(function (ecart) {
        partie.boules.push({ x: partie.boss, y: 60, vx: vise + ecart, vy: 3 + niveau * 0.4 });
      });
    }

    rectangle(c, 0, 0, 390, 300, enerve ? "#4a1525" : "#12304f");
    rectangle(c, 0, 285, 390, 15, "white");
    rectangle(c, 45, 6, 300, 8, "#555");
    rectangle(c, 45, 6, 300 * partie.vie / vieMax, 8, "#e74c3c");
    emoji(c, enerve ? "👹" : "🦍", partie.boss, 48, 52);
    if (partie.invincible <= 0 || partie.t % 10 < 5) emoji(c, "🧝", partie.x, 268, 32);

    partie.tirs = partie.tirs.filter(function (tir) {
      tir.y -= 7;
      emoji(c, "⚪", tir.x, tir.y, 14);
      if (tir.y < 65 && tir.y > 30 && Math.abs(tir.x - partie.boss) < 28) {
        partie.vie--;
        return false;
      }
      return tir.y > 0;
    });
    partie.boules = partie.boules.filter(function (b) {
      b.x += b.vx;
      b.y += b.vy;
      emoji(c, "🧊", b.x, b.y, 22);
      if (partie.invincible <= 0 && Math.hypot(b.x - partie.x, b.y - 268) < 22) {
        partie.coeurs--;
        partie.invincible = 60;
        return false;
      }
      return b.y < 300;
    });

    info.textContent = "❤️".repeat(Math.max(0, partie.coeurs));
    if (partie.coeurs <= 0) return perdre("Le Yéti t'a gelé !");
    if (partie.vie <= 0) gagner();
  });
}
