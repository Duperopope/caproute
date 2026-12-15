# CapRoute et LignePilote 1.4.0

Deux applications web gratuites, sans compte, installables séparément. Version pilote 1.4.0 pour préparer ses déplacements.

| Application | Utilisation |
| --- | --- |
| [CapRoute](https://duperopope.github.io/caproute/) | Itinéraires routiers personnalisés, étapes, gabarits, stationnements, budget, guidage et export GPX |
| [LignePilote](https://duperopope.github.io/caproute/tcl/) | Lignes TCL, courses par date et heure, arrêts ordonnés, guidage sur tracé, bulletins et dépôts |

CapRoute propose une interface française et anglaise, sélectionnée dans les réglages, et des instructions en français, anglais, allemand, espagnol, italien ou portugais. LignePilote reste en français.

Conception et développement par [Samir Medjaher](https://duperopope.github.io/SamirMedjaher/). Le crédit figure dans les réglages des deux applications. Les [crédits cartographiques](https://openfreemap.org/) se trouvent dans le panneau de trajet sur grand écran et en bas à gauche sur mobile. Les sources détaillées sont accessibles via « Données et confidentialité ».

## Préparer son trajet

1. Dans CapRoute, remplacez les deux points d’exemple. La recherche accepte une adresse, des coordonnées décimales ou un lien contenant des coordonnées. Les points peuvent aussi être placés sur la carte.
2. Choisissez un véhicule et saisissez ses dimensions et sa masse réelles en charge. Les neuf préréglages sont des exemples. Le garage permet de conserver plusieurs modèles personnalisés. Les unités impériales sont converties en unités métriques.
3. Vérifiez les préférences et la langue des instructions avant de lancer le calcul. Un trajet peut contenir jusqu’à trois étapes intermédiaires. Vous pouvez prévisualiser le trajet sans géolocalisation, consulter les instructions et exporter la trace.
4. Si vous partagez un lien, ses destinataires obtiennent les coordonnées précises des étapes et recalculent le parcours avec leur véhicule.
5. Dans « Budget », saisissez votre consommation, le prix de l’énergie et les frais prévus. Dans « Mes trajets », sauvegardez un calcul pour relire ses instructions sur cet appareil. La sauvegarde inclut les positions précises et reste supprimable.

## Prendre une ligne TCL

1. Dans « Lignes », cherchez le numéro, un arrêt, une commune ou un [ancien code](docs/anciens-codes.md). La liste des bus et cars inclut les Junior Direct. Les autres modes et services sur réservation disposent de liens vers leurs fiches.
2. Privilégiez « Choisir ma course ». Sélectionnez le jour de service, l’heure à Lyon, la direction et le départ exact. Les parcours partiels ont leur propre suite d’arrêts. J+1 indique un départ après minuit du jour de service. Les services sans tracé fiable permettent de consulter les arrêts.
3. En dehors des horaires disponibles, vérifiez le sens sur la carte des tracés généraux, où les arrêts sont estimés. Les tronçons séparés sont consultables et suivables individuellement. Aucun raccordement de voirie n’est inventé. Pour un sens non vérifié, inverser la lecture du tracé ne crée pas une desserte retour officielle.
4. Ouvrez « Perturbations » pour consulter le bulletin de la ligne et la fiche détaillée TCL. La présence d’une fiche ne précise pas le sens touché. L’absence de fiche reste un état inconnu. Le service authentifié en temps réel est désactivé.
5. Dans « Réglages » puis « Véhicules du parc TCL », choisissez une [référence documentée](docs/parc.md), vérifiez les dimensions, complétez les champs disponibles et appliquez le profil à la ligne. Le garage permet de le réutiliser. Le véhicule et le dépôt choisis restent des associations personnelles. « Aperçu » simule la progression. « Démarrer » utilise le GPS avec votre autorisation. Gardez la fenêtre active. Les changements de direction affichés sont estimés sur la géométrie du parcours. Ils ne décrivent ni les voies à emprunter ni les déviations d’exploitation.

Le 15 décembre 2026, le [catalogue](docs/catalog.md) comptait 785 codes routiers, tous présents avec BRT4 supplémentaire dans les données cartographiques. Sur la période du 15 au 22 décembre, le fichier horaire apporte 655 codes et 2 206 parcours distincts, dont 2 134 acceptés au guidage. Pour 38 parcours la forme manque et pour 34 un arrêt est éloigné de plus de 70 m du repère fourni. Les codes JD308, JD311, JD615 et JD617 ne disposent que de tronçons dans ces relevés. Les valeurs évoluent avec les publications du réseau.

Les deux applications sont des aides indicatives. Vérifiez les gabarits, déviations, panneaux et consignes applicables avant le départ. Préparez le trajet à l’arrêt. Aucune validation en circulation réelle ou certification d’exploitation. Pas de garantie de couverture mondiale, de respect exhaustif des restrictions, de disponibilité ou de trafic instantané. Le mode hors connexion conserve l’interface, les calculs enregistrés et certaines données consultées. Il ne télécharge ni fonds de carte ni réseau de calcul.

## Couverture

| Source | Fonction et limites |
| --- | --- |
| [Valhalla](https://valhalla.github.io/valhalla/api/route/api-reference/) et [OpenStreetMap](https://www.openstreetmap.org/copyright) | Le serveur public [FOSSGIS](https://github.com/valhalla/valhalla#demo-server) est partagé. Un calcul sur demande, au plus 20 par heure et par navigateur, espacés de 3 secondes. [Avis de faible utilisation](https://github.com/valhalla/valhalla/discussions/6607). Aucun recalcul automatique. |
| [Géoplateforme IGN](https://geoservices.ign.fr/services-geoplateforme-diffusion) et [Photon](https://github.com/komoot/photon) | Suggestions en France et recherche mondiale sur demande. Six recherches mondiales par heure sur ce navigateur. Recherche par coordonnées sans fournisseur. |
| [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/), [OpenStreetMap](https://www.openstreetmap.org/copyright) | Carte vectorielle, avec [fond classique](https://operations.osmfoundation.org/policies/tiles/) de secours. Pas de préchargement massif. |
| [Bison Futé et DIR](https://transport.data.gouv.fr/datasets/evenements-routiers-sur-le-reseau-routier-national-non-concede) | Événements publiés sur le réseau national français non concédé. Actualisation programmée toutes les heures, bulletin signalé ancien au-delà de deux heures. |
| [Aires PL Bison Futé](docs/rest.md) et [Autobahn GmbH](docs/europe.md) | Capacités déclarées, occupation inconnue. Fermetures signalées sur six autoroutes allemandes et leurs bretelles. |
| [Infos TCL](docs/tcl-alerts.md) | Fiches du jour de la page publique, actualisation horaire programmée, statut masqué au-delà de deux heures. Détails et déviations sur TCL.fr. |
| [Horaires TCL](https://transport.data.gouv.fr/datasets/horaires-theoriques-du-reseau-transports-en-commun-lyonnais) | Métropole de Lyon et SYTRAL Mobilités, GTFS modifié par Google Maps. [Extrait théorique de huit jours](docs/services.md), sous [Licence Mobilités](https://data.grandlyon.com/portail/fr/assets/licences/Licence_mobilit%C3%A9s_V_02_2021.pdf). [Méthode](tools/build-services.py) et [données dérivées](https://duperopope.github.io/caproute/data/services/index.json) en accès libre. |
| [Métropole de Lyon](https://www.data.gouv.fr/datasets/chantiers-perturbants-de-la-metropole-de-lyon) | Chantiers mis à jour quotidiennement, chargés à l’ouverture. |
| [Extrait OSM BBBike de Lyon](https://download.bbbike.org/osm/bbbike/Lyon/) | Gabarits et stationnements PL publiés sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © contributeurs OpenStreetMap. Extrait ponctuel daté dans le JSON. Aucun indicateur de places libres. |
| [SYTRAL Mobilités et Data Grand Lyon](https://www.data.gouv.fr/datasets/lignes-de-bus-du-reseau-transports-en-commun-lyonnais) | Tracés et arrêts publiés, import quotidien. Les arrêts associés par proximité restent une estimation. Le parcours et son sens peuvent être différents selon le service du jour. |
| [SYTRAL Mobilités](https://sytral-mobilites.fr/fr/transition-ecologique.html), [BOAMP](https://www.boamp.fr/pages/avis/?q=idweb%3A25-57841) et BAN | Adresses approximatives des dépôts historiques recensés, sans accès d’exploitation ni attribution officielle aux lignes. |

Les données routières publiques françaises et les géométries WFS sont attribuées dans les données et le code d’import sous [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). Les événements sont repérés par proximité géographique, à 200 mètres du tracé ou 20 mètres pour les gabarits. Un ouvrage ou une route voisine peut créer un faux positif. Les grandes emprises, les conditions, le sens et les restrictions manquantes peuvent créer des omissions. Les événements ne modifient pas le calcul et les temps sont estimés hors bouchons et pauses.

Les camions utilisent le profil poids lourd. L’autocar utilise le même profil sans privilèges de voie bus. Les bus utilisent le profil bus, sans gestion des essieux. Les voitures, utilitaires et camping-cars utilisent le profil automobile. Le profil moto est expérimental, sans contrôle du gabarit. La disponibilité des données varie selon les routes et pays. Les dimensions personnalisées ne constituent pas une base constructeur homologuée. Les tracés TCL restent fixes et le suivi continu est désactivé entre les tronçons séparés. LignePilote est une application indépendante de TCL et de SYTRAL Mobilités. Consultez [les informations officielles TCL](https://www.tcl.fr/se-deplacer/info-trafic) pour les perturbations et horaires.

## Données et déploiement

Les favoris, options et profils restent dans le stockage local du navigateur. Les cartes en ligne demandent les zones visibles. La recherche transmet le texte au fournisseur choisi et le calcul transmet les étapes et les paramètres du véhicule à Valhalla. La géolocalisation est facultative. Les annonces vocales utilisent uniquement une voix locale disponible. Le lien facultatif vers la [carte du trafic Google Maps](https://developers.google.com/maps/documentation/urls/get-started#map-action) transmet le centre de la zone choisie à deux décimales si vous l’ouvrez. Il ne lance pas un calcul d’itinéraire automobile. Aucun compte d’analytique. Les demandes de personnalisation de flottes sont facultatives et traitées hors de l’application. Aucun achat ni abonnement intégré.

Pour une diffusion à grande échelle, il faut une infrastructure de calcul et de recherche dimensionnée à l’usage, des données de trafic autorisées et un hébergement adapté. Le serveur de démonstration est réservé à de faibles volumes. Les flux authentifiés restent désactivés. Voir [le raccordement privé](docs/flux.md). Aucun secret dans les fichiers publics ou les variables Vite.

## Développement

Node.js 22.12 ou ultérieur et Python 3.12. Depuis le dossier du projet, exécuter les commandes suivantes.

```sh
npm ci
npm test
for test_file in tests/*.py ; do python3 "$test_file" || exit 1 ; done
npm run build
npx playwright install chromium
npm run test:ui
npm run preview -- --host 127.0.0.1
```

Le préfixe de publication est `/caproute/`. Ouvrez cette adresse ou `/caproute/tcl/` sur le serveur de prévisualisation. La suite navigateur locale bloque les requêtes externes et vérifie aussi les deux interfaces avec axe. Les fichiers d’installation sont générés par `tools/build-pwa.mjs`. Fermer toutes les fenêtres de l’application permet à la nouvelle version du service worker de prendre la relève.

Le workflow GitHub Pages teste le projet et reconstruit les données publiques dans le dossier de distribution. Si une source échoue, il conserve la dernière copie validée avec sa vraie date. Une tâche planifiée peut être retardée. Les sources et licences des dépendances sont disponibles dans [les mentions de distribution](public/notices.txt).

Pour les parcours approfondis et le changement de langue, gardez la prévisualisation ouverte sur le port 35981 et exécutez les commandes suivantes dans un autre terminal.

```sh
node tests/flows.mjs
node tests/english.mjs
node tests/services-ui.mjs
node tests/road-tools.mjs
node tests/fleet.mjs
node tests/credits-ui.mjs
node tests/tcl-fleet-ui.mjs
node tests/offline-start.mjs
node tests/install.mjs
node tests/demo.mjs
```

La variable `BASE_URL` permet aussi d’indiquer une autre URL de recette locale, préfixe compris.

## Installation 1.3.0

Les panneaux [Installer CapRoute](https://duperopope.github.io/caproute/#installer) et [Installer LignePilote](https://duperopope.github.io/caproute/tcl/#installer) proposent les instructions adaptées au navigateur, la copie du lien et le partage. Chaque application possède son installation distincte. Le bouton natif apparaît uniquement lorsque le navigateur le propose. [Fonctionnement, tests et limites](docs/installation.md).

## Essai guidé 1.4.0

[Essayer CapRoute](https://duperopope.github.io/caproute/#demo) ou [essayer LignePilote](https://duperopope.github.io/caproute/tcl/#demo) ouvre un exemple interactif facultatif en français et anglais. Aucun compte, permission GPS ou enregistrement de vos choix. Le bouton Quitter et la touche Échap ramènent au planificateur. [Fonctionnement et limites](docs/essai-guide.md).
