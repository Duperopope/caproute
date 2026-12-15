# Cartes publiques de perturbations TCL

LignePilote est gratuite, indépendante, non commerciale et sans publicité. Les [mentions légales TCL](https://www.tcl.fr/mentions-legales), consultées le 15 décembre 2026, permettent dans ce cadre la reproduction intègre des informations avec attribution datée. Ce relevé reproduit uniquement les trois libellés de chaque carte de l’[accueil TCL](https://www.tcl.fr/). Aucun contenu des fiches de détail, logo, image ou donnée de compte n’est téléchargé. Les espaces de mise en page HTML sont normalisés, les mots et la ponctuation restent inchangés.

La mention fournie dans `attribution` doit être affichée avec les cartes, par exemple « contenu extrait du site TCL.fr – date de mise à jour 2026-12-15 ». Cette date est celle du relevé. `observedAt` précise son heure UTC, sans prétendre être l’heure de publication de l’incident. Ne pas présenter ces cartes comme une garantie de situation actuelle ou comme des instructions de déviation validées.

## Source et date

Chaque lien `a.teaser-card.trafic-line` contient le code et un paramètre `date` à dix chiffres, observé sous la forme `0915122026`. Les huit derniers chiffres correspondent à la journée `15/12/2026`. Les deux premiers restent opaques et ne sont interprétés ni comme une heure ni comme une date. L’accueil organise les cartes par modes, avec répétitions entre onglets, sans sélection demain ou semaine observée dans cette section. Le collecteur accepte seulement les liens dont la date finale correspond au jour de collecte à Paris. Les cartes sans date ou datées d’un autre jour sont exclues et comptées. Si aucune carte du jour ne reste, la génération échoue en conservant le précédent fichier. Un ancien relevé doit donc être signalé comme ancien par l’application.

Cela vérifie la journée demandée par le lien et ne prouve pas les heures précises d’une perturbation. Les fiches détaillées, non téléchargées, peuvent contenir des événements traversant plusieurs jours. L’URL livrée retire la query afin que le lecteur ouvre la consultation actuelle.

## Schéma

`{kind:'official-card-summaries', observedAt, serviceDate, source, trafficUrl, alertsAvailable:false, attribution, excludedUndatedOrOtherDays, lines:[{code,lineRef,trafficUrl,label,severity,statement}]}`.

`label` vient de `tcl-line-pictogram_label`, `severity` de `trafic-line_severity`, `statement` de `trafic-line_statement`. `alertsAvailable:false` indique que les détails structurés d’incidents ne sont pas disponibles. Le relevé livré contient 163 lignes. Les doublons identiques sont fusionnés. Des cartes contradictoires pour une même ligne font échouer la collecte. Une ligne absente reste inconnue, jamais présumée normale. Afficher alors le lien général `trafficUrl`.

## Génération et tests

`python tools/build-tcl-alerts.py --output public/data/tcl-alerts.json` effectue une seule requête publique sans identifiant. Le fichier est remplacé seulement après validation. Les 163 fiches ne sont pas sollicitées individuellement. Les routes C2 et générale ont été vérifiées HTTP 200 lors de la préparation.

`python tests/tcl-alerts.py` contrôle l’hôte, les trois textes, la suppression des paramètres, les doublons, les contradictions, les cartes absentes, les autres journées et le changement de date Paris/UTC. Huit tests réussis sans réseau.

Le [Point d’accès national](https://transport.data.gouv.fr/datasets/horaires-theoriques-du-reseau-transports-en-commun-lyonnais?locale=fr) indique une authentification pour les ressources temps réel du réseau. Ce relevé de cartes publiques ne fournit ni SIRI-Lite ni GTFS-RT et n’utilise aucun accès protégé.
