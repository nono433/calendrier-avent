// Mets true pour tester toutes les cases, même celles des jours futurs
const MODE_TEST = false;

// La récompense de chaque jour. Tu peux les changer !
const surprises = [
  "⭐", "🎁", "🍫", "⛄", "🔔", "🎅", "🍪", "🦌",
  "🕯️", "❄️", "🍊", "🧦", "🎶", "🛷", "🍭", "🧣",
  "🐧", "☕", "🎀", "🌟", "🥨", "👼", "🦉", "🎄"
];

// Les 8 jeux reviennent à tour de rôle (le jour 24 est le boss final)
const jeux = [
  { nom: "Le vol du traîneau", lancer: jeuTraineau },
  { nom: "Le pingouin glisseur", lancer: jeuGlace },
  { nom: "La guirlande en panne", lancer: jeuGuirlande },
  { nom: "L'usine du Père Noël", lancer: jeuUsine },
  { nom: "Le labyrinthe noir", lancer: jeuLabyrinthe },
  { nom: "Le coffre secret", lancer: jeuCoffre },
  { nom: "Le concert de Noël", lancer: jeuConcert },
  { nom: "BOSS : le Yéti", lancer: jeuBoss }
];
const niveaux = ["Moyen", "Difficile", "Expert"];

const calendrier = document.getElementById("calendrier");
const message = document.getElementById("message");
const fenetre = document.getElementById("fenetre");
const titre = document.getElementById("titre");
const boutonRejouer = document.getElementById("rejouer");

// Les cases déjà gagnées sont gardées dans le navigateur
let gagnees = [];
try {
  gagnees = JSON.parse(localStorage.getItem("avent2026-v2")) || [];
} catch (e) {
  // pas de sauvegarde disponible : on continue sans
}

// En JavaScript, décembre = mois numéro 11
const aujourdhui = new Date();
const estDecembre = aujourdhui.getMonth() === 11;

let jourEnCours = 1;

function ouvrirCase(bouton, jour) {
  bouton.classList.add("ouverte");
  bouton.querySelector(".dedans").textContent = surprises[jour - 1];
}

function lancerJeu(jour) {
  jourEnCours = jour;
  toutArreter();
  zone.innerHTML = "";
  info.textContent = "";
  boutonRejouer.classList.add("cache");
  fenetre.classList.remove("cache");

  if (document.activeElement) document.activeElement.blur(); // Espace ne clique pas un bouton
  const jeu = jeux[(jour - 1) % 8];
  const niveau = Math.floor((jour - 1) / 8); // jours 1-8 : 0, 9-16 : 1, 17-24 : 2
  titre.textContent = "Jour " + jour + " : " + jeu.nom + " (" + niveaux[niveau] + ")";
  jeu.lancer(niveau, gagner, perdre);
}

function finDePartie(texte) {
  toutArreter();
  zone.innerHTML = "";
  info.textContent = texte;
}

function gagner() {
  finDePartie("Bravo ! Tu as gagné : " + surprises[jourEnCours - 1]);
  ouvrirCase(calendrier.children[jourEnCours - 1], jourEnCours);
  if (!gagnees.includes(jourEnCours)) gagnees.push(jourEnCours);
  try {
    localStorage.setItem("avent2026-v2", JSON.stringify(gagnees));
  } catch (e) {
    // pas grave si la sauvegarde échoue
  }
}

function perdre(raison) {
  finDePartie(raison);
  boutonRejouer.classList.remove("cache");
}

boutonRejouer.addEventListener("click", function () {
  lancerJeu(jourEnCours);
});

document.getElementById("fermer").addEventListener("click", function () {
  toutArreter();
  fenetre.classList.add("cache");
});

// La disposition des portes : 6 colonnes et 5 lignes, dans le désordre.
// Un numéro répété = une porte plus grande.
const plan = [
  [7, 15, 2, 18, 19, 11],
  [21, 4, 24, 24, 13, 1],
  [9, 17, 24, 24, 6, 6],
  [14, 14, 22, 5, 20, 10],
  [3, 23, 8, 16, 12, 12]
];

// Place la porte d'un jour dans la grille
function placer(bouton, jour) {
  const lignes = [], colonnes = [];
  plan.forEach(function (ligne, l) {
    ligne.forEach(function (numero, c) {
      if (numero === jour) {
        lignes.push(l + 1);
        colonnes.push(c + 1);
      }
    });
  });
  bouton.style.gridRow = Math.min(...lignes) + " / " + (Math.max(...lignes) + 1);
  bouton.style.gridColumn = Math.min(...colonnes) + " / " + (Math.max(...colonnes) + 1);
}

// On crée les 24 portes avec une boucle
for (let jour = 1; jour <= 24; jour++) {
  const bouton = document.createElement("button");
  bouton.className = "case";
  bouton.innerHTML = '<span class="dedans"></span><span class="porte">' + jour + "</span>";
  placer(bouton, jour);
  if (estDecembre && jour === aujourdhui.getDate()) bouton.classList.add("aujourdhui");

  const disponible = MODE_TEST || (estDecembre && jour <= aujourdhui.getDate());
  if (!disponible) bouton.classList.add("bloquee");
  if (gagnees.includes(jour)) ouvrirCase(bouton, jour);

  bouton.addEventListener("click", function () {
    if (disponible) {
      message.textContent = "";
      lancerJeu(jour);
    } else {
      message.textContent = "Patience ! La case " + jour + " n'est pas encore disponible.";
    }
  });

  calendrier.appendChild(bouton);
}
