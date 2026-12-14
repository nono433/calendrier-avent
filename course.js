// ===== La course du lutin (coureur sans fin à 3 voies) =====

const piste = document.getElementById("course");
const stylo = piste.getContext("2d");
const boutonJouer = document.getElementById("jouerCourse");

const HORIZON = 150; // hauteur de l'horizon à l'écran
const SOL = 480;     // hauteur des pieds du lutin
const VOIE = 110;    // largeur d'une voie près de nous

let record = 0;
try {
  record = Number(localStorage.getItem("recordCourse")) || 0;
} catch (e) {
  // pas de sauvegarde : le record repart de zéro
}

let jeu = nouvellePartie();
let etat = "attente"; // "attente", "court", "pause" ou "fini"

function nouvellePartie() {
  return {
    voie: 0,        // -1 = gauche, 0 = milieu, 1 = droite
    x: 0,           // position affichée (glisse vers la voie)
    saut: 0,        // images de saut restantes
    glisse: 0,      // images de glissade restantes
    vitesse: 0.65,
    distance: 0,
    sucres: 0,
    prochaine: 0,   // distance avant la prochaine rangée
    objets: [],
    bouclier: false,
    aimant: 0,      // images restantes du bonus aimant
    double: 0,      // images restantes du bonus x2
    invincible: 0,  // juste après avoir perdu le bouclier
    points: 0,      // points gagnés grâce aux sucettes
    secousse: 0,
    eclats: []      // petites étincelles
  };
}

const BONUS = { aimant: "🧲", bouclier: "🛡️", double: "⭐" };

// Une rangée : au plus 2 obstacles, il reste donc toujours une voie libre
function ajouterRangee() {
  const voies = [-1, 0, 1].sort(function () { return Math.random() - 0.5; });
  const nombre = jeu.distance < 500 ? 1 : 2;
  const types = ["cadeau", "barre", "bonhomme", "traineau"];
  for (let i = 0; i < nombre; i++) {
    const type = types[Math.floor(Math.random() * types.length)];
    // le traîneau est long : on ne peut pas sauter par-dessus
    jeu.objets.push({ voie: voies[i], z: 100, type: type, long: type === "traineau" ? 22 : 0 });
  }
  const libre = voies[2];
  if (Math.random() < 0.12) {
    const noms = Object.keys(BONUS);
    jeu.objets.push({ voie: libre, z: 100, type: noms[Math.floor(Math.random() * noms.length)], long: 0 });
  } else if (Math.random() < 0.75) {
    for (let k = 0; k < 3; k++) jeu.objets.push({ voie: libre, z: 92 + k * 9, type: "sucre", long: 0 });
  }
}

function score() {
  return Math.floor(jeu.distance / 10) + jeu.points;
}

// Un petit son (utilise la fonction jouerNote de jeux.js)
let muet = false;
function bruit(frequence) {
  if (!muet) jouerNote(frequence);
}

function etincelles(x, y, couleur) {
  for (let i = 0; i < 12; i++) {
    jeu.eclats.push({ x: x, y: y, vx: Math.random() * 6 - 3, vy: Math.random() * -5, vie: 30, couleur: couleur });
  }
}

function finir() {
  etat = "fini";
  jeu.secousse = 20;
  bruit(110);
  if (score() > record) {
    record = score();
    try {
      localStorage.setItem("recordCourse", record);
    } catch (e) {
      // pas grave
    }
  }
  boutonJouer.textContent = "🔁 Rejouer";
}

function ramasser(o) {
  o.pris = true;
  if (o.type === "sucre") {
    jeu.sucres++;
    jeu.points += jeu.double > 0 ? 20 : 10;
    bruit(880);
    etincelles(210 + jeu.x * VOIE, SOL - 50, "#ff7aa8");
    return;
  }
  if (o.type === "aimant") jeu.aimant = 420;   // 7 secondes
  if (o.type === "double") jeu.double = 600;   // 10 secondes
  if (o.type === "bouclier") jeu.bouclier = true;
  bruit(1320);
  etincelles(210 + jeu.x * VOIE, SOL - 50, "#f1c40f");
}

function heurter(o) {
  if (jeu.invincible > 0) return;
  if (!jeu.bouclier) return finir();
  // le bouclier casse et l'obstacle disparaît
  jeu.bouclier = false;
  jeu.invincible = 60;
  jeu.secousse = 12;
  o.pris = true;
  bruit(220);
  etincelles(210 + jeu.x * VOIE, SOL - 50, "#7fc8ff");
}

// ----- Ce qui change 60 fois par seconde -----
function avancer() {
  jeu.distance += jeu.vitesse;
  jeu.vitesse = Math.min(1.3, jeu.vitesse + 0.00012); // de plus en plus vite
  jeu.x += (jeu.voie - jeu.x) * 0.25;
  ["saut", "glisse", "aimant", "double", "invincible"].forEach(function (nom) {
    if (jeu[nom] > 0) jeu[nom]--;
  });

  jeu.prochaine -= jeu.vitesse;
  if (jeu.prochaine <= 0) {
    ajouterRangee();
    jeu.prochaine = 58;
  }

  for (const o of jeu.objets) {
    const avant = o.z;
    o.z -= jeu.vitesse;
    const arrive = avant > 0 && o.z <= 0; // l'objet atteint le lutin
    const memeVoie = o.voie === jeu.voie;

    if (o.type === "sucre") {
      if (arrive && (memeVoie || jeu.aimant > 0)) ramasser(o);
    } else if (BONUS[o.type]) {
      if (arrive && memeVoie) ramasser(o);
    } else if (memeVoie) {
      if (o.type === "traineau") {
        if (o.z <= 0 && o.z + o.long > 0) heurter(o); // dangereux sur toute sa longueur
      } else if (arrive && (o.type === "bonhomme" ||
                            (o.type === "cadeau" && jeu.saut === 0) ||
                            (o.type === "barre" && jeu.glisse === 0))) {
        heurter(o);
      }
    }
    if (etat === "fini") return;
  }
  jeu.objets = jeu.objets.filter(function (o) { return o.z + o.long > -8 && !o.pris; });
}

// ----- Le dessin -----
// Plus un objet est loin (z grand), plus il est petit et proche de l'horizon
function projeter(voie, z) {
  const echelle = 25 / (25 + z);
  return { x: 210 + voie * VOIE * echelle, y: HORIZON + (SOL - HORIZON) * echelle, e: echelle };
}

function image(texte, x, y, taille) {
  stylo.font = taille + "px sans-serif";
  stylo.textAlign = "center";
  stylo.textBaseline = "alphabetic";
  stylo.fillStyle = "white";
  stylo.fillText(texte, x, y);
}

function bloc(x, y, l, h, couleur) {
  stylo.fillStyle = couleur;
  stylo.fillRect(x, y, l, h);
}

// Le ciel change tous les 400 points
const CIELS = [
  { haut: "#0b1d3a", bas: "#27496d", astre: "🌙" },
  { haut: "#2a1a52", bas: "#8e4b7a", astre: "🌙" },
  { haut: "#062b33", bas: "#1f9d7a", astre: "✨" },
  { haut: "#4a6fa5", bas: "#f7b267", astre: "☀️" }
];

const flocons2 = [];
for (let i = 0; i < 70; i++) {
  flocons2.push({ x: Math.random() * 420, y: Math.random() * 560, r: 1 + Math.random() * 2.5 });
}

function rond(x, y, rayon, couleur) {
  stylo.fillStyle = couleur;
  stylo.beginPath();
  stylo.arc(x, y, rayon, 0, Math.PI * 2);
  stylo.fill();
}

function montagne(x, largeur, hauteur) {
  stylo.fillStyle = "#3d5a80";
  stylo.beginPath();
  stylo.moveTo(x - largeur, HORIZON);
  stylo.lineTo(x, HORIZON - hauteur);
  stylo.lineTo(x + largeur, HORIZON);
  stylo.fill();
  stylo.fillStyle = "white"; // le sommet enneigé
  stylo.beginPath();
  stylo.moveTo(x - largeur * 0.3, HORIZON - hauteur * 0.7);
  stylo.lineTo(x, HORIZON - hauteur);
  stylo.lineTo(x + largeur * 0.3, HORIZON - hauteur * 0.7);
  stylo.fill();
}

// Une maison avec des fenêtres allumées, posée au bord de la route
function maison(p, couleur) {
  const e = p.e;
  bloc(p.x - 45 * e, p.y - 70 * e, 90 * e, 70 * e, couleur);
  stylo.fillStyle = "white";
  stylo.beginPath();
  stylo.moveTo(p.x - 55 * e, p.y - 68 * e);
  stylo.lineTo(p.x, p.y - 120 * e);
  stylo.lineTo(p.x + 55 * e, p.y - 68 * e);
  stylo.fill();
  bloc(p.x - 30 * e, p.y - 52 * e, 20 * e, 20 * e, "#ffd86b");
  bloc(p.x + 10 * e, p.y - 52 * e, 20 * e, 20 * e, "#ffd86b");
}

function decor() {
  const ciel = CIELS[Math.floor(score() / 400) % CIELS.length];
  const fond = stylo.createLinearGradient(0, 0, 0, HORIZON);
  fond.addColorStop(0, ciel.haut);
  fond.addColorStop(1, ciel.bas);
  stylo.fillStyle = fond;
  stylo.fillRect(-20, -20, 460, HORIZON + 20);
  image(ciel.astre, 360, 60, 36);
  montagne(60, 110, 75);
  montagne(220, 90, 50);
  montagne(360, 120, 85);
  bloc(-20, HORIZON, 460, 600 - HORIZON, "#dfeaf5");

  // la route et les séparations des voies
  const loin = projeter(0, 150), pres = projeter(0, -5);
  stylo.fillStyle = "#6f86a0";
  stylo.beginPath();
  stylo.moveTo(210 - 1.6 * VOIE * loin.e, loin.y);
  stylo.lineTo(210 + 1.6 * VOIE * loin.e, loin.y);
  stylo.lineTo(210 + 1.6 * VOIE * pres.e, pres.y);
  stylo.lineTo(210 - 1.6 * VOIE * pres.e, pres.y);
  stylo.fill();
  for (let z = 130 - (jeu.distance % 15); z > -5; z -= 15) {
    [-0.5, 0.5].forEach(function (v) {
      const p = projeter(v, z);
      bloc(p.x - 3 * p.e, p.y, 6 * p.e, 30 * p.e, "white");
    });
  }

  // maisons, sapins et lampadaires sur les côtés
  const debut = Math.floor(jeu.distance / 18);
  for (let n = debut + 8; n >= debut; n--) {
    const z = n * 18 - jeu.distance;
    if (z < -6) continue;
    [-2.35, 2.35].forEach(function (v) {
      const p = projeter(v, z);
      const sorte = (n + (v > 0 ? 1 : 0)) % 3;
      if (sorte === 0) maison(p, n % 2 ? "#a93226" : "#1f618d");
      else image("🌲", p.x, p.y, 100 * p.e);
      // les guirlandes lumineuses au bord de la route
      const lampe = projeter(v > 0 ? 1.75 : -1.75, z);
      bloc(lampe.x - 2 * lampe.e, lampe.y - 60 * lampe.e, 4 * lampe.e, 60 * lampe.e, "#34495e");
      rond(lampe.x, lampe.y - 62 * lampe.e, 8 * lampe.e, ["#ff4d4d", "#ffe14d", "#7dff6b"][n % 3]);
    });
  }
}

function dessinerCourse() {
  stylo.save();
  if (jeu.secousse > 0) { // l'écran tremble quand on se cogne
    stylo.translate(Math.random() * 10 - 5, Math.random() * 10 - 5);
    jeu.secousse--;
  }
  decor();

  // les objets, du plus loin au plus proche (le lutin est au milieu)
  const liste = jeu.objets.slice().sort(function (a, b) { return b.z - a.z; });
  liste.filter(function (o) { return o.z > 0; }).forEach(dessinerObjet);
  dessinerLutin();
  liste.filter(function (o) { return o.z <= 0; }).forEach(dessinerObjet);

  jeu.eclats.forEach(function (p) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.3;
    p.vie--;
    rond(p.x, p.y, 3, p.couleur);
  });
  jeu.eclats = jeu.eclats.filter(function (p) { return p.vie > 0; });

  flocons2.forEach(function (f) {
    f.y = (f.y + f.r * 0.6) % 560;
    f.x = (f.x + 0.3) % 420;
    rond(f.x, f.y, f.r, "rgba(255,255,255,0.8)");
  });
  stylo.restore();

  bloc(8, 8, 160, 92, "rgba(0, 0, 0, 0.45)");
  stylo.font = "bold 20px sans-serif";
  stylo.textAlign = "left";
  stylo.fillStyle = "white";
  stylo.fillText("Score : " + score(), 18, 34);
  stylo.fillText("🍭 " + jeu.sucres, 18, 62);
  stylo.fillText("Record : " + record, 18, 90);

  // les bonus actifs, en haut à droite
  const actifs = [];
  if (jeu.bouclier) actifs.push("🛡️");
  if (jeu.aimant > 0) actifs.push("🧲 " + Math.ceil(jeu.aimant / 60) + "s");
  if (jeu.double > 0) actifs.push("⭐x2 " + Math.ceil(jeu.double / 60) + "s");
  stylo.textAlign = "right";
  actifs.forEach(function (texte, i) { stylo.fillText(texte, 408, 100 + i * 28); });

  if (etat !== "court") {
    bloc(40, 220, 340, 90, "rgba(0, 0, 0, 0.75)");
    const textes = { attente: "Clique sur Jouer !", pause: "Pause (P)", fini: "Perdu ! Score : " + score() };
    image(textes[etat], 210, 273, 26);
  }
}

function dessinerObjet(o) {
  let p = projeter(o.voie, o.z);
  if (o.type === "sucre" && jeu.aimant > 0 && o.z < 30) { // attiré par l'aimant
    p = projeter(o.voie + (jeu.x - o.voie) * (1 - Math.max(0, o.z) / 30), o.z);
  }
  if (o.type === "cadeau") image("🎁", p.x, p.y, 62 * p.e);
  if (o.type === "bonhomme") image("⛄", p.x, p.y, 120 * p.e);
  if (o.type === "sucre") image("🍭", p.x, p.y - 20 * p.e, 46 * p.e);
  if (BONUS[o.type]) {
    rond(p.x, p.y - 45 * p.e, 36 * p.e, "rgba(255, 225, 77, 0.7)");
    image(BONUS[o.type], p.x, p.y - 28 * p.e, 46 * p.e);
  }
  if (o.type === "traineau") { // une longue caisse rouge avec des patins dorés
    const loin = projeter(o.voie, o.z + o.long);
    stylo.fillStyle = "#7b241c"; // le dessus
    stylo.beginPath();
    stylo.moveTo(p.x - 45 * p.e, p.y - 90 * p.e);
    stylo.lineTo(loin.x - 45 * loin.e, loin.y - 90 * loin.e);
    stylo.lineTo(loin.x + 45 * loin.e, loin.y - 90 * loin.e);
    stylo.lineTo(p.x + 45 * p.e, p.y - 90 * p.e);
    stylo.fill();
    bloc(p.x - 45 * p.e, p.y - 90 * p.e, 90 * p.e, 75 * p.e, "#c0392b"); // l'arrière
    bloc(p.x - 45 * p.e, p.y - 62 * p.e, 90 * p.e, 10 * p.e, "#f1c40f");
    bloc(p.x - 38 * p.e, p.y - 15 * p.e, 8 * p.e, 15 * p.e, "#f1c40f");
    bloc(p.x + 30 * p.e, p.y - 15 * p.e, 8 * p.e, 15 * p.e, "#f1c40f");
    image("🎁", p.x, p.y - 88 * p.e, 45 * p.e);
  }
  if (o.type === "barre") { // une barre en hauteur entre deux poteaux
    bloc(p.x - 50 * p.e, p.y - 130 * p.e, 8 * p.e, 130 * p.e, "#6e4520");
    bloc(p.x + 42 * p.e, p.y - 130 * p.e, 8 * p.e, 130 * p.e, "#6e4520");
    bloc(p.x - 50 * p.e, p.y - 130 * p.e, 100 * p.e, 60 * p.e, "#c0392b");
    image("🎄", p.x, p.y - 85 * p.e, 36 * p.e);
  }
}

// Le lutin, dessiné avec des formes simples
function dessinerLutin() {
  const x = 210 + jeu.x * VOIE;
  const hauteur = jeu.saut > 0 ? Math.sin(Math.PI * jeu.saut / 38) * 100 : 0;
  const y = SOL - hauteur;
  const baisse = jeu.glisse > 0 ? 0.5 : 1; // il s'aplatit quand il glisse
  const pas = jeu.saut || jeu.glisse ? 0 : Math.sin(jeu.distance) * 6;

  stylo.fillStyle = "rgba(0, 0, 0, 0.25)";
  stylo.beginPath();
  stylo.ellipse(x, SOL, 28, 8, 0, 0, Math.PI * 2);
  stylo.fill();

  bloc(x - 16, y - 22 * baisse + pas, 12, 22 * baisse - pas, "#c0392b"); // jambes
  bloc(x + 4, y - 22 * baisse - pas, 12, 22 * baisse + pas, "#c0392b");
  bloc(x - 22, y - 62 * baisse, 44, 42 * baisse, "#1e8449");             // pull
  bloc(x - 22, y - 34 * baisse, 44, 6 * baisse, "#f1c40f");              // ceinture
  bloc(x - 33, y - 58 * baisse + pas, 11, 28 * baisse, "#1e8449");       // bras qui balancent
  bloc(x + 22, y - 58 * baisse - pas, 11, 28 * baisse, "#1e8449");
  const vent = Math.sin(jeu.distance / 2) * 5;                           // écharpe au vent
  bloc(x - 18, y - 64 * baisse, 36, 7, "#c0392b");
  bloc(x + 8, y - 62 * baisse + vent, 34, 8, "#c0392b");
  stylo.fillStyle = "#f5cba7";                                           // tête
  stylo.beginPath();
  stylo.arc(x, y - 62 * baisse - 14, 16, 0, Math.PI * 2);
  stylo.fill();
  stylo.fillStyle = "#c0392b";                                           // bonnet
  stylo.beginPath();
  stylo.moveTo(x - 18, y - 62 * baisse - 20);
  stylo.lineTo(x + 18, y - 62 * baisse - 20);
  stylo.lineTo(x + 14, y - 62 * baisse - 54);
  stylo.fill();
  stylo.fillStyle = "white";
  stylo.beginPath();
  stylo.arc(x + 14, y - 62 * baisse - 54, 6, 0, Math.PI * 2);
  stylo.fill();
  if (jeu.bouclier || jeu.invincible > 0) { // la bulle de protection
    rond(x, y - 45 * baisse, 55 * Math.max(baisse, 0.7), "rgba(127, 200, 255, 0.35)");
  }
}

// ----- La boucle du jeu -----
let dernier = null;
let retard = 0;

function tourner(maintenant) {
  const visible = !document.getElementById("page-course").classList.contains("cache");
  if (!visible && etat === "court") etat = "pause"; // on change d'onglet : pause
  if (dernier !== null) retard += Math.min(maintenant - dernier, 100);
  dernier = maintenant;
  while (retard >= 1000 / 60) {
    if (etat === "court") avancer();
    retard -= 1000 / 60;
  }
  if (visible) dessinerCourse();
  requestAnimationFrame(tourner);
}
requestAnimationFrame(tourner);

// ----- Les commandes -----
boutonJouer.addEventListener("click", function () {
  jeu = nouvellePartie();
  etat = "court";
  boutonJouer.textContent = "🔁 Recommencer";
  boutonJouer.blur(); // sinon Espace recliquerait sur le bouton
});

document.addEventListener("keydown", function (e) {
  if (document.getElementById("page-course").classList.contains("cache")) return;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
  if (e.key.toLowerCase() === "m") muet = !muet;
  if (e.key.toLowerCase() === "p") {
    if (etat === "court") etat = "pause";
    else if (etat === "pause") etat = "court";
  }
  if (etat !== "court") return;
  if (e.key === "ArrowLeft") jeu.voie = Math.max(-1, jeu.voie - 1);
  if (e.key === "ArrowRight") jeu.voie = Math.min(1, jeu.voie + 1);
  if ((e.key === "ArrowUp" || e.key === " ") && jeu.saut === 0) {
    jeu.saut = 38;
    jeu.glisse = 0;
    bruit(523);
  }
  if (e.key === "ArrowDown") {
    jeu.glisse = 40;
    jeu.saut = 0;
  }
});
