# CapRoute et LignePilote

Deux applications web gratuites, sans compte, installables séparément. Version pilote pour préparer ses déplacements.

| Application | Utilisation |
| --- | --- |
| [CapRoute](https://duperopope.github.io/caproute/) | Itinéraires routiers personnalisés, véhicule, étapes, options, guidage et export GPX |
| [LignePilote](https://duperopope.github.io/caproute/tcl/) | Parcours publiés des bus et cars TCL, sens, arrêts, favoris et repères de dépôts à Lyon |

CapRoute propose une interface française et anglaise, sélectionnée dans les réglages, et des instructions en français, anglais, allemand, espagnol, italien ou portugais. LignePilote reste en français.

## Préparer son trajet

1. Dans CapRoute, remplacez les deux points d’exemple. La recherche accepte une adresse, des coordonnées décimales ou un lien contenant des coordonnées. Les points peuvent aussi être placés sur la carte.
2. Choisissez un véhicule et saisissez ses dimensions et sa masse réelles en charge. Les neuf préréglages sont des exemples. Le garage permet de conserver plusieurs modèles personnalisés. Les unités impériales sont converties en unités métriques.
3. Vérifiez les préférences et la langue des instructions avant de lancer le calcul. Un trajet peut contenir jusqu’à trois étapes intermédiaires. Vous pouvez prévisualiser le trajet sans géolocalisation, consulter les instructions et exporter la trace.
4. Si vous partagez un lien, ses destinataires obtiennent les coordonnées précises des étapes et recalculent le parcours avec leur véhicule.
5. Pour LignePilote, sélectionnez une ligne puis la variante et le sens. Le véhicule et le dépôt choisis restent des associations personnelles. Le bouton de lecture simule une progression. Le GPS nécessite l’autorisation du navigateur et une fenêtre active.

Les deux applications sont des aides indicatives. Vérifiez les gabarits, déviations, panneaux et consignes applicables avant le départ. Préparez le trajet à l’arrêt. Aucune validation en circulation réelle ou certification d’exploitation. Pas de garantie de couverture mondiale, de respect exhaustif des restrictions, de disponibilité ou de trafic instantané. Le mode hors connexion conserve l’interface et certaines données lyonnaises consultées. Il ne télécharge ni fonds de carte ni réseau de calcul.

## Couverture

| Source | Fonction et limites |
| --- | --- |
| [Valhalla](https://valhalla.github.io/valhalla/api/route/api-reference/) et [OpenStreetMap](https://www.openstreetmap.org/copyright) | Le serveur public [FOSSGIS](https://github.com/valhalla/valhalla#demo-server) est partagé. Un calcul sur demande, au plus 20 par heure et par navigateur, espacés de 3 secondes. [Avis de faible utilisation](https://github.com/valhalla/valhalla/discussions/6607). Aucun recalcul automatique. |
| [Géoplateforme IGN](https://geoservices.ign.fr/services-geoplateforme-diffusion) et [Photon](https://github.com/komoot/photon) | Suggestions en France et recherche mondiale sur demande. Six recherches mondiales par heure sur ce navigateur. Recherche par coordonnées sans fournisseur. |
| [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/), [OpenStreetMap](https://www.openstreetmap.org/copyright) | Carte vectorielle, avec [fond classique](https://operations.osmfoundation.org/policies/tiles/) de secours. Pas de préchargement massif. |
| [Bison Futé et DIR](https://transport.data.gouv.fr/datasets/evenements-routiers-sur-le-reseau-routier-national-non-concede) | Événements publiés sur le réseau national français non concédé. Actualisation programmée toutes les heures, bulletin signalé ancien au-delà de deux heures. |
| [Métropole de Lyon](https://www.data.gouv.fr/datasets/chantiers-perturbants-de-la-metropole-de-lyon) | Chantiers mis à jour quotidiennement, chargés à l’ouverture. |
| [Extrait OSM BBBike de Lyon](https://download.bbbike.org/osm/bbbike/Lyon/) | Gabarits et stationnements PL publiés sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © contributeurs OpenStreetMap. Extrait ponctuel daté dans le JSON. Aucun indicateur de places libres. |
| [SYTRAL Mobilités et Data Grand Lyon](https://www.data.gouv.fr/datasets/lignes-de-bus-du-reseau-transports-en-commun-lyonnais) | Tracés et arrêts publiés, import quotidien. Les arrêts associés par proximité restent une estimation. Le parcours et son sens peuvent être différents selon le service du jour. |
| [SYTRAL Mobilités](https://sytral-mobilites.fr/fr/transition-ecologique.html), [BOAMP](https://www.boamp.fr/pages/avis/?q=idweb%3A25-57841) et BAN | Adresses approximatives des dépôts historiques recensés, sans accès d’exploitation ni attribution officielle aux lignes. |

Les jeux ouverts français sont attribués dans les données et le code d’import sous [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). Les événements sont repérés par proximité géographique, à 200 mètres du tracé ou 20 mètres pour les gabarits. Un ouvrage ou une route voisine peut créer un faux positif. Les grandes emprises, les conditions, le sens et les restrictions manquantes peuvent créer des omissions. Les événements ne modifient pas le calcul et les temps sont estimés hors bouchons et pauses.

Les camions utilisent le profil poids lourd. L’autocar utilise le même profil sans privilèges de voie bus. Les bus utilisent le profil bus, sans gestion des essieux. Les voitures, utilitaires et camping-cars utilisent le profil automobile. Le profil moto est expérimental, sans contrôle du gabarit. La disponibilité des données varie selon les routes et pays. Les dimensions personnalisées ne constituent pas une base constructeur homologuée. Les tracés TCL restent fixes et le suivi est désactivé sur les tracés discontinus. LignePilote est une application indépendante de TCL et de SYTRAL Mobilités. Consultez [les informations officielles TCL](https://www.tcl.fr/se-deplacer/info-trafic) pour les perturbations et horaires.

## Données et déploiement

Les favoris, options et profils restent dans le stockage local du navigateur. Les cartes en ligne demandent les zones visibles. La recherche transmet le texte au fournisseur choisi et le calcul transmet les étapes et les paramètres du véhicule à Valhalla. La géolocalisation est facultative. Les annonces vocales utilisent uniquement une voix locale disponible. Le lien facultatif vers la [carte du trafic Google Maps](https://developers.google.com/maps/documentation/urls/get-started#map-action) transmet le centre de la zone choisie à deux décimales si vous l’ouvrez. Il ne lance pas un calcul d’itinéraire automobile. Aucun compte d’analytique. Les demandes de personnalisation de flottes sont facultatives et traitées hors de l’application. Aucun achat ni abonnement intégré.

Pour une diffusion à grande échelle, il faut une infrastructure de calcul et de recherche dimensionnée à l’usage, des données de trafic autorisées et un hébergement adapté. Le serveur de démonstration est réservé à de faibles volumes. Les flux authentifiés restent désactivés. Voir [le raccordement privé](docs/flux.md). Aucun secret dans les fichiers publics ou les variables Vite.

## Développement

Node.js 22.12 ou ultérieur et Python 3.12. Depuis le dossier du projet, exécuter les commandes suivantes.

```sh
npm ci
npm test
python3 tests/tcl-data.py
python3 tests/live-data.py
npm run build
npx playwright install chromium
npm run test:ui
npm run preview -- --host 127.0.0.1
```

Le préfixe de publication est `/caproute/`. Ouvrez cette adresse ou `/caproute/tcl/` sur le serveur de prévisualisation. La suite navigateur locale bloque les requêtes externes et vérifie aussi les deux interfaces avec axe. Les fichiers d’installation sont générés par `tools/build-pwa.mjs`. Fermer toutes les fenêtres de l’application permet à la nouvelle version du service worker de prendre la relève.

Le workflow GitHub Pages teste le projet et reconstruit les données publiques dans le dossier de distribution. Si une source échoue, il conserve la dernière copie validée avec sa vraie date. Une tâche planifiée peut être retardée. Les sources et licences des dépendances sont disponibles dans [les mentions de distribution](public/notices.txt).

Pour les parcours approfondis et le changement de langue, gardez la prévisualisation ouverte sur le port 35981 et exécutez les deux commandes suivantes dans un autre terminal.

```sh
node tests/flows.mjs
node tests/english.mjs
```

La variable `BASE_URL` permet aussi d’indiquer une autre URL de recette locale, préfixe compris.
