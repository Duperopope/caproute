# Flux professionnels Grand Lyon

Vérification du 15 décembre 2026. Aucune authentification ni lecture de secret n’a été effectuée pendant la préparation de cet outil.

Le [catalogue national des alertes TCL v2](https://www.data.gouv.fr/datasets/alertes-trafic-du-reseau-des-transports-en-commun-lyonnais-v2) identifie SYTRAL Mobilités et décrit les champs ligne_cli, titre, message, debut et fin. Son API indique `other-pd`, qui ne permet pas à elle seule de conclure à une licence de rediffusion. Le service JSON indiqué répond HTTP 401 sans identifiant technique. Une connexion GrandLyon Connect dans un navigateur ne démontre ni l’accès HTTP Basic ni les droits de réutilisation.

La [licence des données d’intérêt général](https://data.grandlyon.com/portail/fr/assets/licences/Licence_Reutilisation_Donnees_Interet_General.pdf), articles 1, 5 et 20, décrit une licence conclue pour les données et usages inscrits dans son annexe. Elle prévoit l’exploitation des applications et interdit de concéder une sous-licence sur les données en l’état. Sa seule présence sur la plateforme ne prouve pas qu’elle s’applique au compte ou au jeu TCL considéré. Les conditions techniques de la plateforme complètent le contrat. Leur version applicable et l’annexe acceptée restent à vérifier dans le portail du compte, sans publier ces documents personnels.

Le script reste désactivé par défaut. Il ne faut activer `--enable-authorized-alerts` qu’après confirmation du jeu concerné, du schéma `values` et des droits d’usage pour l’application. La conservation de cinq minutes est une décision technique de fraîcheur, pas une autorisation juridique ni une durée imposée par la licence.

## Exécution privée

Fournir `GL_USER` et `GL_PASSWORD` par le gestionnaire de secrets de l’environnement d’exécution. Aucun identifiant n’est accepté sur la ligne de commande. Exécuter `python tools/build-live.py --enable-authorized-alerts --lines C1,C2 --output-dir /chemin/prive`.

Le dossier doit avoir le mode 0700, être hors du dépôt et ne comporter aucun lien symbolique. Par défaut, il est placé dans `~/.cache/caproute-private`. Le script effectue une seule requête sur l’hôte officiel connu, refuse les redirections, limite la réponse à 4 Mio et ne journalise ni réponse, ni authentification. Le fichier réduit `alerts.json` est écrit atomiquement avec le mode 0600. Aucune archive du flux brut n’est produite. Les lignes sont filtrées localement, les événements terminés sont retirés et seules les informations nécessaires à l’affichage sont conservées. Les coordonnées de contact courantes sont retirées des textes. Cela ne constitue pas un détecteur exhaustif de données personnelles, les textes doivent rester soumis aux conditions du producteur.

`updatedAt` et `observedAt` désignent la consultation. `sourceUpdatedAt` reste null car aucun horodatage de publication n’est confirmé. `expiresAt` borne l’usage du relevé. Une passerelle doit le refuser après expiration et envoyer `Cache-Control: no-store`, sans CDN, indexation ni historique. L’expiration ne supprime pas automatiquement le fichier disque. Le superviseur doit le supprimer à échéance et après arrêt du service. Le script ne lance aucun service et aucune tâche récurrente.

La forme réduite est compatible avec `loadAlerts(signal, {endpoint})`. La passerelle doit appliquer les droits du compte et les limites de réutilisation avant chaque réponse. Aucune publication GitHub Pages ou export public n’est prévu. Le navigateur conserve les liens officiels et le statut indisponible tant que ces vérifications manquent.

## Congestion

L’accès, la licence et le schéma de congestion ne sont pas établis. Cette source reste désactivée, sans URL devinée ni requête authentifiée. Les chantiers ouverts déjà affichés par l’application ne sont pas des vitesses ni un état de congestion. Aucun export de congestion n’est généré par cet outil. Ajouter cet adaptateur seulement après confirmation de la ressource et de ses droits, avec horodatage du producteur, segments et états documentés.

## Vérification

`python tests/live-data.py` vérifie le filtrage, le refus d’un schéma inconnu, la suppression des contacts courants, les permissions, le refus d’une sortie dans le dépôt et des redirections. Les jeux de test sont fictifs et aucun identifiant n’est nécessaire. La collecte réelle et la compatibilité avec le compte restent non testées.
