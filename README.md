# Néon Dérive

Un jeu de survie spatial au style néon, jouable directement dans le navigateur.
Vous pilotez un petit vaisseau, le tir est automatique, et il faut tenir le plus
longtemps possible face à des vagues d'ennemis de plus en plus denses.

![Combat contre une nuée d'ennemis](docs/combat.jpg)

## Jouer

- **Se déplacer** : <kbd>Z</kbd> <kbd>Q</kbd> <kbd>S</kbd> <kbd>D</kbd> ou les flèches
- **Tirer** : automatique, vers l'ennemi le plus proche
- **Choisir une amélioration** : clic, ou <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>
- **Pause** : <kbd>Échap</kbd>
- **Couper le son** : <kbd>M</kbd>
- **Rejouer** : <kbd>Entrée</kbd> sur l'écran de fin

### Sur téléphone et tablette

- **Se déplacer** : posez le doigt n'importe où, un joystick apparaît sous le doigt, puis glissez
- **Pause** : bouton en haut à droite
- **Choisir une amélioration** : touchez une carte

Le jeu fonctionne en portrait comme en paysage. Sur les petits écrans, la caméra recule un peu
pour montrer assez de terrain. Si le téléphone n'est pas assez fluide, le jeu allège
automatiquement les effets (moins de particules, puis une résolution plus basse).

Une partie dure de 10 à 15 minutes. Les ennemis détruits lâchent des cristaux
d'expérience. À chaque niveau, vous choisissez une amélioration parmi trois.

### Armes et bonus

| Armes | Bonus |
|---|---|
| Canon, Laser, Missiles, Drones, Bouclier, Éclair en chaîne | Puissance, Surcadence, Propulseurs, Blindage, Aimant, Nanoréparation |

Chaque amélioration monte jusqu'au niveau 5, et toutes se cumulent.

### Ennemis

- **Chasseur** : fonce droit sur vous.
- **Essaim** : arrive en groupe et ondule.
- **Cuirassé** : lent, mais très résistant.
- **Tireur** : garde ses distances et vous tire dessus.
- **Un boss toutes les 3 minutes** : Sentinelle, Hydre, Colosse, Souverain, puis Néant.
  Chaque boss alterne tirs en anneau, spirales, charges annoncées et invocations.

## Défi du jour

Le bouton **Défi du jour** lance la même partie pour tout le monde : mêmes vagues
et mêmes améliorations proposées. Tout est calculé à partir de la date.

En fin de partie, **Copier mon défi** copie votre score et un lien. La personne
qui ouvre ce lien rejoue exactement la même partie, avec votre score à battre.

## Statistiques

La page **Statistiques** affiche :

- vos temps de survie ;
- l'évolution de vos scores ;
- les armes que vous utilisez le plus ;
- ce qui vous a fait perdre.

Elle permet aussi d'exporter tout l'historique en CSV, lisible dans Excel.
Le meilleur score, l'historique et les réglages restent enregistrés dans votre
navigateur. Rien n'est envoyé sur Internet.

![Page de statistiques](docs/statistiques.png)

## Mode Nouvel An

Avec le mode Nouvel An, chaque ennemi détruit éclate en feu d'artifice, et le
boss part en bouquet final. Le mode s'active tout seul du 31 décembre au
1er janvier, et un interrupteur dans les réglages permet de l'allumer à tout moment.
Il ne change que l'affichage : le défi du jour reste identique pour tout le monde.

![Mode Nouvel An](docs/nouvel-an.jpg)

## Accessibilité

Deux réglages réduisent les effets visuels : **Réduire les flashs** et
**Réduire les tremblements**. Ils sont activés d'office si votre système demande
moins d'animations. Le son et la musique se coupent séparément.

## Développement

Le jeu utilise [Vite](https://vite.dev), TypeScript et [PixiJS](https://pixijs.com).
Les sons et la musique sont générés par le navigateur (Web Audio API), sans aucun
fichier audio.

Il faut Node.js 20.19 ou plus récent.

```bash
npm install
npm run dev        # serveur de développement sur http://localhost:5173
npm run build      # vérification des types puis construction dans dist/
npm run preview    # teste la version construite
```

En mode développement, trois touches aident aux tests : <kbd>B</kbd> fait
apparaître 100 ennemis, <kbd>X</kbd> fait gagner un niveau et <kbd>K</kbd> appelle
le boss. <kbd>F3</kbd> affiche le nombre d'images par seconde.

### Régler le jeu

Tous les réglages du jeu sont dans un seul fichier, [`src/config.ts`](src/config.ts) :

- vitesses et dégâts ;
- courbe d'expérience ;
- vagues d'ennemis et boss ;
- intensité des effets ;
- volume des sons ;
- couleurs des feux d'artifice ;
- joystick, recul de la caméra et qualité automatique sur téléphone.

### Organisation du code

| Dossier | Contenu |
|---|---|
| `src/core` | Boucle de jeu, états, simulation, clavier, effets d'écran, réglages |
| `src/entities` | Vaisseau, ennemis, projectiles |
| `src/systems` | Apparition des vagues, boss, particules, feux d'artifice, cristaux |
| `src/weapons` | Les six armes |
| `src/upgrades` | Catalogue des améliorations et tirage des propositions |
| `src/audio` | Moteur audio, bruitages et musique générée |
| `src/data` | Défi du jour, historique des parties, export CSV |
| `src/ui` | Interface, écrans, page de statistiques et graphiques |
| `src/gfx` | Textures néon et fond étoilé |

## Mise en ligne sur GitHub Pages

Le dépôt contient déjà un workflow, [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).
Il construit et publie le jeu automatiquement à chaque push sur `main`.

Pour l'activer, une seule fois :

1. Envoyez le dépôt sur GitHub.
2. Dans **Settings > Pages**, choisissez **GitHub Actions** comme source.

Le jeu sera ensuite accessible à l'adresse `https://<compte>.github.io/<dépôt>/`.
