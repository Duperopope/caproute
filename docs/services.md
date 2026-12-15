# Services TCL — base dérivée séparée

Les fichiers `public/data/services/index.json` et `public/data/services/CODE.json` forment un extrait de services théoriques TCL. Cette base dérivée est séparée des données WFS sous Licence Ouverte. Elle relève de la **Licence Mobilités, version du 3 février 2021**, conservée à l’identique.

- Producteurs : TCL / [SYTRAL Mobilités](https://www.sytral.fr/), flux modifié par [Google LLC](https://www.google.com/).
- Source et lien de téléchargement publié : [Point d’Accès National](https://transport.data.gouv.fr/datasets/horaires-theoriques-du-reseau-transports-en-commun-lyonnais), ressource communautaire « GTFS modifié Google Maps ».
- [Licence Mobilités](https://data.grandlyon.com/portail/fr/assets/licences/Licence_mobilit%C3%A9s_V_02_2021.pdf).
- [Mentions légales Google](https://www.google.com/help/legalnotices_maps/), rubrique France, TCL et Libellule.

Attribution : **Données TCL / SYTRAL Mobilités, GTFS modifié par Google ; base dérivée LignePilote sous Licence Mobilités.** Chaque fichier embarque ces sources, producteurs, URI de licence, attribution, dates et empreinte SHA-256 du flux utilisé.

## Portée de l’extrait et partage

L’extrait couvre huit dates consécutives, à partir d’aujourd’hui dans le fuseau Europe/Paris. Il conserve seulement les bus, cars et trolleybus (types GTFS 3, 11, 700–799), leurs arrêts ordonnés, leurs tracés et les départs au premier arrêt. L’index des noms d’arrêts permet une recherche par ligne sans télécharger l’ensemble des tracés. Les horaires intermédiaires, autres modes et autres périodes ne sont pas redistribués. Il ne s’agit donc pas d’une redistribution intégrale du flux ayant la même granularité et les mêmes conditions temporelles ; cette distinction est pertinente pour l’article 5.6.d de la licence. Elle ne supprime pas les obligations d’attribution et de présentation loyale des données.

Les fichiers JSON sont destinés à être accessibles gratuitement directement sous `/data/services/`, sans compte. Le présent document et le générateur complet `tools/build-services.py` constituent la méthode de création également fournie gratuitement avec le projet. Si la portée de la redistribution évolue vers les mêmes granularité, période et emprise que le flux initial, réexaminer les obligations de repartage sur le PAN prévues par l’article 5.6.d. Aucune inscription ou publication sur le PAN n’est réalisée par ce script.

## Reproduction

Python 3.9 ou ultérieur, bibliothèque standard uniquement :

```sh
python tools/build-services.py --output public/data/services
python tools/build-services.py --input /chemin/prive/flux.zip --output /tmp/services
python tests/services.py --data /tmp/services
```

Par défaut, le générateur résout dynamiquement le lien Google publié sur le PAN. Un cache temporaire extérieur au dépôt évite plusieurs téléchargements dans la même journée Paris ; `--cache` permet de changer son emplacement. Aucun paramètre d’accès du lien n’est enregistré dans les fichiers ou les journaux. `--input` évite tout accès réseau. `--start-date YYYY-MM-DD` permet une reproduction datée.

## Contrat et traitement

`index.json` contient `updatedAt` UTC ISO, `days` (huit dates ISO), `codes`, les métadonnées source/licence, les statistiques et les tailles. Chaque `CODE.json` reprend exactement ces dates et horodatage, contient `code` et `patterns`.

Chaque motif comporte `id` stable, `from`, `to`, `direction`, `routeId`, `shapeId`, `points` au format `[latitude,longitude]`, `stops` avec `id,name,lat,lon,pickupType,dropOffType`, `stopOrder: "gtfs-stop_sequence"` et `departures: [[heure,masque],...]`. Une différence de séquence d’arrêts, restrictions de montée/descente, tracé, route ou direction crée un motif distinct. Les coordonnées des arrêts restent celles de la source ; elles ne sont pas accrochées au tracé.

Le bit 0 du masque correspond à `days[0]`, le bit 7 à `days[7]`. Les règles hebdomadaires de `calendar.txt` sont corrigées par les ajouts et suppressions de `calendar_dates.txt`. Les départs identiques d’un motif sont fusionnés par OU binaire des jours. L’heure GTFS conserve les valeurs après minuit : `25:15` relève de la date de service précédente. Les secondes non nulles sont préservées, par exemple `25:15:30`.

Les arrêts sont triés explicitement par `stop_sequence`, les sommets par `shape_pt_sequence`. Tous les sommets du tracé fourni sont conservés sans simplification ni connexion inventée. Les courses sans tracé conservent leurs horaires et arrêts pour consultation uniquement : `points: []`, `hasShape: false`, `consultationOnly: true`. Aucun guidage ne doit être lancé pour ces motifs. Les courses sans séquence d’arrêts valide ou départ exploitable sont exclues et comptées. Les courses à fréquence sont exclues avec compteur, car des départs précis ne peuvent pas toujours en être déduits ; le flux inspecté ne contient aucune entrée de fréquence. `missingShapeTripsByCode` expose les courses sans tracé par ligne, et `trolleybusCodes` vérifie la couverture de ce mode.

Le générateur prépare l’ensemble en répertoire temporaire puis remplace les fichiers et l’index en dernier. Pour un lecteur concurrent en production, publier le répertoire comme un instantané complet : la boucle de remplacement locale n’est pas une transaction de système de fichiers. Un extrait vide est refusé et laisse la sortie précédente intacte.

## Limites d’usage

Ces données décrivent des services **théoriques**, pas une preuve de passage réel, de circulation actuelle ou de compatibilité avec le gabarit d’un véhicule. Elles ne corrigent pas les déviations ni les perturbations. Un même code peut comporter plusieurs branches et parcours scolaires. L’interface doit proposer le motif et la date adéquats, afficher la fraîcheur et respecter les restrictions de montée et descente. L’ordre GTFS constitue une preuve de séquence de course, pas un calcul routier poids lourd.

## Repères ordonnés sur le tracé

Lorsqu’il est exploitable, `stop.shapeIndex` est un indice fractionnaire sur `points` : `12.35` correspond à 35 % du segment entre les sommets 12 et 13. Il est interpolé exclusivement depuis `shape_dist_traveled` des deux tables GTFS, sans recherche du segment géométriquement le plus proche. Les coordonnées restent inchangées.

Les distances des sommets doivent être présentes, finies, positives ou nulles et croissantes au sens large. Les distances connues des arrêts doivent progresser dans l’ordre des arrêts. Un champ vide n’est jamais converti en zéro. Toute distance hors bornes, valeur exacte correspondant à plusieurs sommets de même distance ou position interpolée éloignée de plus de 150 m de l’arrêt laisse le champ absent. Les progressions incohérentes invalident la série. Les motifs distinguent également les références de distance des arrêts lorsqu’elles diffèrent. L’interface doit conserver son traitement explicite des cas sans repère ; l’absence ne constitue pas un indice zéro.
