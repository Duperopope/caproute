# Catalogue officiel des lignes TCL

La page https://www.tcl.fr/lignes a été consultée le 15 décembre 2026. Le fichier ne conserve que les codes, catégories et liens des fiches, sans les descriptifs de parcours.

Actualiser avec `python tools/build-catalog.py --output public/data/catalog.json`. Une réponse HTTP interdite fait échouer la mise à jour sans remplacer le fichier.

Le catalogue contient 810 liens, dont neuf services à la demande sans code public explicite. Leur champ `code` vaut `null`. Un ancien service marqué Deprecated est conservé avec `deprecated: true` pour ne pas le présenter comme actif. Les liens sont extraits de la page officielle, sans reconstruction de slugs. Les fiches elles-mêmes n’ont pas été téléchargées en masse.

Comparaison ponctuelle avec les 784 codes WFS actuels, avant les enrichissements GTFS concurrents. 18 codes officiels sont absents du fichier cartographique. Codes WFS absents du catalogue officiel : BRT4. Ne pas créer de correspondances automatiques entre ces identifiants.

Codes officiels sans géométrie dans cet instantané : 66, A, B, BRRX, C, D, F1, F2, NAVI1, RX, T1, T2, T3, T4, T5, T6, T7, TS.

Une fiche publiée peut concerner un service scolaire, à la demande, de substitution ou limité à certaines dates. Ce catalogue ne constitue pas un calendrier de circulation. Les tracés et horaires nécessitent les données opérationnelles correspondantes.
