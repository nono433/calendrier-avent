// ===== Le sapin de Noël =====

// ----- Les onglets -----
document.querySelectorAll(".onglet").forEach(function (onglet) {
  onglet.addEventListener("click", function () {
    document.querySelectorAll(".onglet").forEach(function (autre) {
      autre.classList.toggle("actif", autre === onglet);
      document.getElementById(autre.dataset.page).classList.toggle("cache", autre !== onglet);
    });
  });
});

const toile = document.getElementById("sapin");
const pinceau = toile.getContext("2d");

// La photo du sapin (voir photo.js)
const photo = new Image();
photo.src = PHOTO_SAPIN;

const HAUT = 110; // la pointe du sapin à l'écran
const BAS = 500;  // le bas des branches
const MILIEU = 250;

// Ce que le joueur peut changer
let arbre = { guirlande: "chaude", sommet: "⭐", neige: true, texte: "Joyeux Noël !", decos: [] };
const champs = ["guirlande", "sommet", "neige", "texte"];

try {
  const sauvegarde = JSON.parse(localStorage.getItem("monSapin")) || {};
  champs.concat("decos").forEach(function (nom) {
    if (sauvegarde[nom] !== undefined) arbre[nom] = sauvegarde[nom];
  });
} catch (e) {
  // pas de sauvegarde : on garde le sapin de départ
}

function sauvegarder() {
  try {
    localStorage.setItem("monSapin", JSON.stringify(arbre));
  } catch (e) {
    // pas grave
  }
}

champs.forEach(function (nom) {
  const champ = document.getElementById(nom);
  const propriete = champ.type === "checkbox" ? "checked" : "value";
  champ[propriete] = arbre[nom];
  champ.addEventListener("input", function () {
    arbre[nom] = champ[propriete];
    sauvegarder();
  });
});

// ----- La palette : quelques décorations seulement -----
const modeles = [
  { nom: "🔴", type: "boule", couleur: "#c0392b" },
  { nom: "🟡", type: "boule", couleur: "#d4a017" },
  { nom: "🔵", type: "boule", couleur: "#2471a3" },
  { nom: "🎁", type: "🎁" },
  { nom: "🔔", type: "🔔" },
  { nom: "🎀", type: "🎀" }
];
let choix = modeles[0];

modeles.forEach(function (modele) {
  const bouton = document.createElement("button");
  bouton.textContent = modele.nom;
  if (modele === choix) bouton.className = "actif";
  bouton.addEventListener("click", function () {
    choix = modele;
    document.querySelectorAll("#palette button").forEach(function (b) {
      b.classList.toggle("actif", b === bouton);
    });
  });
  document.getElementById("palette").appendChild(bouton);
});

// ----- Les guirlandes -----
const STYLES = {
  chaude: { fil: "#d4a017", brin: "#ffe9a3", lampes: ["#ffd25a", "#fff1c1"] },
  couleurs: { fil: "#8e2b23", brin: "#e8776b", lampes: ["#ff4d4d", "#4dd2ff", "#ffe14d", "#7dff6b", "#ff7df0"] },
  argent: { fil: "#9fb3c8", brin: "#ffffff", lampes: ["#7fc8ff", "#e8f6ff"] }
};

// Largeur du sapin (de chaque côté) à la hauteur y
function demiLargeur(y) {
  return 8 + 132 * (y - HAUT) / (BAS - HAUT);
}

// Une guirlande part d'un bord, pend au milieu et arrive un peu plus bas
function dessinerGuirlandes(temps) {
  const style = STYLES[arbre.guirlande];
  if (!style) return; // "Aucune"
  [190, 265, 345, 425].forEach(function (y, g) {
    const sens = g % 2 === 0 ? 1 : -1; // une penche à droite, la suivante à gauche
    const x1 = MILIEU - sens * demiLargeur(y) * 0.85, y1 = y;
    const x2 = MILIEU + sens * demiLargeur(y + 35) * 0.85, y2 = y + 35;
    const cy = y + 62; // point qui attire la courbe vers le bas

    // un point de la courbe, u allant de 0 (début) à 1 (fin)
    function point(u) {
      const v = 1 - u;
      return {
        x: v * v * x1 + 2 * v * u * MILIEU + u * u * x2,
        y: v * v * y1 + 2 * v * u * cy + u * u * y2
      };
    }

    // le fil
    pinceau.strokeStyle = style.fil;
    pinceau.lineWidth = 3;
    pinceau.beginPath();
    pinceau.moveTo(x1, y1);
    pinceau.quadraticCurveTo(MILIEU, cy, x2, y2);
    pinceau.stroke();

    // les petits brins brillants autour du fil
    pinceau.lineWidth = 1;
    pinceau.strokeStyle = style.brin;
    pinceau.beginPath();
    for (let i = 0; i <= 70; i++) {
      const p = point(i / 70);
      const angle = i * 2.4;
      pinceau.moveTo(p.x, p.y);
      pinceau.lineTo(p.x + Math.cos(angle) * 6, p.y + Math.sin(angle) * 6);
    }
    pinceau.stroke();

    // les lampes avec un halo qui s'allume doucement
    const nombre = 4 + g * 2;
    for (let k = 0; k < nombre; k++) {
      const p = point((k + 0.5) / nombre);
      const couleur = style.lampes[(k + g) % style.lampes.length];
      const force = 0.65 + 0.35 * Math.sin(temps / 450 + k * 1.7 + g);
      const halo = pinceau.createRadialGradient(p.x, p.y, 0, p.x, p.y, 13);
      halo.addColorStop(0, couleur);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      pinceau.globalAlpha = force * 0.8;
      disque(p.x, p.y + 4, 13, halo);
      pinceau.globalAlpha = 1;
      disque(p.x, p.y + 4, 3.5, couleur);
    }
  });
}

// ----- La neige -----
const flocons = [];
for (let i = 0; i < 90; i++) {
  flocons.push({ x: Math.random() * 500, y: Math.random() * 600, r: 1 + Math.random() * 3 });
}

function disque(x, y, rayon, couleur) {
  pinceau.fillStyle = couleur;
  pinceau.beginPath();
  pinceau.arc(x, y, rayon, 0, Math.PI * 2);
  pinceau.fill();
}

function ecrire(texte, x, y, taille) {
  pinceau.font = taille + "px sans-serif";
  pinceau.textAlign = "center";
  pinceau.textBaseline = "middle";
  pinceau.fillStyle = "white";
  pinceau.fillText(texte, x, y);
}

// ----- Le dessin, refait en continu -----
function dessiner(temps) {
  const ciel = pinceau.createLinearGradient(0, 0, 0, 600);
  ciel.addColorStop(0, "#0b1d3a");
  ciel.addColorStop(1, "#27496d");
  pinceau.fillStyle = ciel;
  pinceau.fillRect(0, 0, 500, 600);
  pinceau.fillStyle = "#eef6ff";
  pinceau.fillRect(0, 565, 500, 35);

  pinceau.drawImage(photo, 21, HAUT, 460, 460);
  dessinerGuirlandes(temps);

  // Les décorations posées par le joueur
  arbre.decos.forEach(function (d) {
    if (d.type === "boule") {
      disque(d.x, d.y, d.taille / 2, d.couleur);
      disque(d.x - d.taille / 7, d.y - d.taille / 7, d.taille / 9, "rgba(255,255,255,0.7)");
    } else {
      ecrire(d.type, d.x, d.y, d.taille);
    }
  });

  if (arbre.sommet) ecrire(arbre.sommet, MILIEU, HAUT + 4, 50);

  if (arbre.neige) {
    flocons.forEach(function (f) {
      f.y = (f.y + f.r * 0.35) % 600;
      disque(f.x + Math.sin(temps / 900 + f.r * 9) * 8, f.y, f.r, "white");
    });
  }

  pinceau.font = "bold 30px sans-serif";
  pinceau.textAlign = "center";
  pinceau.fillStyle = "#f1c40f";
  pinceau.fillText(arbre.texte, MILIEU, 40);

  requestAnimationFrame(dessiner);
}
requestAnimationFrame(dessiner);

// ----- La souris -----
let tenue = null; // la décoration qu'on est en train de déplacer

// Position de la souris dans le dessin (même si l'écran le réduit)
function position(e) {
  const cadre = toile.getBoundingClientRect();
  return {
    x: (e.clientX - cadre.left) * 500 / cadre.width,
    y: (e.clientY - cadre.top) * 600 / cadre.height
  };
}

// La décoration sous la souris (la plus récente d'abord)
function chercher(p) {
  for (let i = arbre.decos.length - 1; i >= 0; i--) {
    const d = arbre.decos[i];
    if (Math.hypot(d.x - p.x, d.y - p.y) < d.taille / 2) return d;
  }
  return null;
}

function nouvelleDeco(x, y, modele) {
  return { x: x, y: y, type: modele.type, couleur: modele.couleur, taille: 30 };
}

toile.addEventListener("pointerdown", function (e) {
  if (e.button !== 0) return;
  const p = position(e);
  tenue = chercher(p);
  if (!tenue) {
    tenue = nouvelleDeco(p.x, p.y, choix);
    arbre.decos.push(tenue);
  }
  toile.setPointerCapture(e.pointerId);
});

toile.addEventListener("pointermove", function (e) {
  if (!tenue) return;
  const p = position(e);
  tenue.x = p.x;
  tenue.y = p.y;
});

toile.addEventListener("pointerup", function () {
  tenue = null;
  sauvegarder();
});

toile.addEventListener("contextmenu", function (e) {
  e.preventDefault(); // pas de menu du navigateur
  const d = chercher(position(e));
  if (d) arbre.decos.splice(arbre.decos.indexOf(d), 1);
  sauvegarder();
});

// ----- Les boutons -----
function quandClic(id, action) {
  document.getElementById(id).addEventListener("click", function () {
    action();
    sauvegarder();
  });
}

quandClic("hasardDeco", function () {
  for (let i = 0; i < 10; i++) {
    const y = 180 + Math.random() * 290;
    const x = MILIEU + (Math.random() * 2 - 1) * demiLargeur(y) * 0.8;
    arbre.decos.push(nouvelleDeco(x, y, modeles[Math.floor(Math.random() * modeles.length)]));
  }
});

quandClic("vider", function () {
  if (confirm("Enlever toutes les décorations ?")) arbre.decos = [];
});

quandClic("image", function () {
  const lien = document.createElement("a");
  lien.download = "mon-sapin.png";
  lien.href = toile.toDataURL("image/png");
  lien.click();
});
