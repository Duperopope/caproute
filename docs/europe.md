# Fermetures autoroutières allemandes

L’intégration couvre uniquement les fermetures signalées sur **A5, A6, A8, A61, A81 et A98**, six corridors utiles entre la France et l’Allemagne. Ce n’est ni une couverture nationale allemande ni un flux de congestion. Aucun autre pays n’est annoncé comme couvert.

## Sources et réutilisation

- API officielle exploitée par Autobahn : `https://verkehr.autobahn.de/o/autobahn/{road}/services/closure`.
- [Catalogue officiel GovData — Die Autobahn App](https://www.govdata.de/suche/daten/die-autobahn-appa6b1c) : fournisseur Die Autobahn GmbH des Bundes ; métadonnées de licence `http://dcat-ap.de/def/licenses/geonutz/20130319` (GeoNutzV), qualifiée d’ouverte par le catalogue.
- [Conditions officielles GeoNutzV](https://www.gesetze-im-internet.de/geonutzv/) et [§ 2 sur la réutilisation](https://www.gesetze-im-internet.de/geonutzv/__2.html) : reproduction, traitement, redistribution et combinaison dans des applications autorisés, y compris commercialement ; les droits de tiers restent réservés.
- [Présentation officielle de l’application](https://www.autobahn.de/digitales-innovation/die-autobahn-app).

L’attribution est conservée dans le bulletin : « © Die Autobahn GmbH des Bundes. Données de fermeture extraites et normalisées par CapRoute. » La transformation consiste à filtrer six routes, normaliser les coordonnées et dates, retirer le balisage et conserver les descriptions allemandes.

Le flux voisin `/services/warning` contient notamment des données marquées INRIX : il **n’est pas importé**. Les images, webcams, cartes et flux commerciaux ne sont pas redistribués. Même dans `closure`, une ligne explicitement attribuée à une source autre que `eva` ou `autobahn` est écartée. Les fermetures observées lors de la validation ne portaient pas de champ de source tierce.

## Collecte et fraîcheur

```sh
python tools/build-europe.py --output public/data/europe.json
python tests/europe-data.py
```

La collecte réalise exactement six requêtes séquentielles, sans clé, connexion utilisateur ni donnée de trajet. Chaque réponse est limitée à 5 Mo ; délai maximum 30 secondes par requête et pause de 200 ms entre routes. La publication d’un instantané statique évite une requête au fournisseur par visiteur ; cette intégration ne dépend pas du CORS de son API. Aucune garantie CORS n’est revendiquée.

Une actualisation horaire est raisonnable pour ce bulletin limité ; elle est un choix de CapRoute, **pas une fréquence garantie par Autobahn**. Aucun engagement de disponibilité ni intervalle officiel de mise à jour n’a été établi. `observedAt` et `updatedAt` désignent le début de la récupération, avec `timestampMeaning: retrieval-start` et `sourceUpdatedAt: null`. Ils ne constituent pas une date de publication du fournisseur. Le client doit signaler les bulletins anciens.

L’écriture est atomique après succès des six réponses. Une panne ou un schéma inconnu interrompt la commande et laisse le bulletin précédent intact. Le workflow appelant doit avertir de l’échec ; il ne doit pas rajeunir la date du précédent bulletin.

## Interprétation et limites

Chaque événement porte un identifiant unique préfixé `de:`, les coordonnées ponctuelles `lat`/`lon`, le type original `displayType`, `isBlocked`, la direction disponible et la description originale en allemand. `geometry` reste nul. Une fermeture de bretelle (`CLOSURE_ENTRY_EXIT`) ne signifie pas une fermeture de toute l’autoroute. Le point fourni n’est pas une géométrie précise de la restriction.

Les dates de début et fin ne sont normalisées que lorsque l’API fournit un horodatage avec fuseau explicite. Les plages horaires présentes uniquement dans la description restent du texte : `start`/`end` peuvent donc être nuls. `phase: unknown` signale un début absent ; les événements futurs explicitement annoncés sont `planned`. Aucun événement sans dates ne doit être présenté comme une fermeture active certaine. Lire la description pour les fermetures nocturnes ou récurrentes.

Le bulletin ne modifie pas automatiquement les itinéraires et ne garantit ni passage libre, ni durée de trajet, ni respect du gabarit. Il ne contient pas les vitesses, bouchons ou tous les incidents allemands.

Validation réelle du 15 décembre 2026 à 14:06 UTC : les six points d’accès ont répondu ; 25 événements normalisés (A5 : 4, A6 : 4, A8 : 4, A81 : 13 ; A61/A98 : aucun), dont 23 fermetures de bretelle et 2 de type `CLOSURE`. Il s’agit d’un constat daté, pas d’un nombre attendu permanent. Tests automatisés : schéma, coordonnées invalides, exclusion des sources commerciales et des événements terminés, nettoyage, fuseaux horaires et période inconnue.
