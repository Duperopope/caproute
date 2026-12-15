# Aires de stationnement poids lourds

CapRoute fournit un extrait du fichier officiel [Bison Futé, action e](https://www.bison-fute.gouv.fr/action-e.html), publié par le ministère chargé des transports. Le classeur du réseau autoroutier concédé est proposé sur cette page avec une date de publication du 19 mars 2025. Son en-tête indique une mise à jour des données au **1er mars 2025**.

La même page associe expressément les données routières statiques à la [Licence Ouverte Etalab 2.0](https://www.bison-fute.gouv.fr/IMG/pdf/ETALAB-Licence-Ouverte-v2-0.pdf). Cette licence permet leur adaptation et redistribution avec attribution de la source et de la date. La réutilisation par CapRoute ne constitue pas une approbation par le ministère.

## Couverture et limites

L’extrait comprend **1 028 aires** du réseau autoroutier concédé français, issues de 1 060 lignes source. Chaque aire retenue possède des coordonnées décimales exploitables et une capacité poids lourds explicitement positive dans au moins une des deux colonnes « places gratuites pour camions » et « places payantes pour camions ».

24 lignes sont exclues faute de capacité PL positive. Huit autres sont exclues pour coordonnées ambiguës ou inutilisables. Les notations telles que « 46°01821 » ne sont pas interprétées automatiquement.

La capacité est la somme des capacités gratuites et payantes renseignées. Une valeur absente reste null dans le champ détaillé. Cette somme ne permet pas de déduire une capacité manquante. Les places disponibles, l’occupation actuelle, les réservations, la sûreté et l’accès actuel ne sont pas connus. Il faut vérifier sur place les conditions d’accès, le sens de circulation et la signalisation.

La couverture n’est pas exhaustive. Elle exclut le réseau non concédé, les parkings privés absents du fichier, les autres pays et les changements postérieurs à la date source. Le classeur non concédé de 2018 accessible sur la même page n’est pas incorporé à cet extrait.

Les téléphones, coordonnées de contact, noms d’opérateurs et métadonnées du classeur ne sont pas redistribués. La ville n’est séparée du nom que lorsque la source utilise les trois champs explicites nom, code postal, ville séparés par des doubles deux-points. Sinon, le libellé original est conservé et le champ ville reste vide.

## Régénération

Python 3 et sa bibliothèque standard suffisent. Depuis le dépôt, exécuter les commandes suivantes.

~~~sh
python tools/build-rest.py
python tests/rest-data.py
~~~

Le script télécharge uniquement le [classeur officiel XLSX](https://www.bison-fute.gouv.fr/IMG/xlsx/Donnees_statiques_aire_PL_2025_SCA.xlsx). Il vérifie les colonnes, ne lit que les champs autorisés, filtre les lignes puis remplace atomiquement public/data/rest.json. L’empreinte SHA-256 du classeur est incluse dans l’extrait pour identifier la source exacte.

Une régénération sans réseau depuis une copie téléchargée est également possible. À classeur et date d’import identiques, le résultat est identique octet par octet.

~~~sh
python tools/build-rest.py --input /chemin/Donnees_statiques_aire_PL_2025_SCA.xlsx --updated-at 2026-12-15T00:00:00+00:00 --output /tmp/rest.json
~~~

updatedAt désigne la date d’import. sourceUpdatedAt désigne la date de mise à jour annoncée à l’intérieur du classeur. Afficher cette dernière et l’attribution Bison Futé dans l’interface. Les identifiants sont fondés sur le numéro de ligne source et peuvent changer avec une future édition.
