# Catalogue officiel des lignes TCL

La page https://www.tcl.fr/lignes a été consultée le 15 décembre 2026. Le fichier ne conserve que les codes, catégories et liens des fiches, sans les descriptifs de parcours.

Actualiser avec `python tools/build-catalog.py --output public/data/catalog.json`. Une réponse HTTP interdite fait échouer la mise à jour sans remplacer le fichier.

Le catalogue contient 810 liens, dont neuf services à la demande sans code public explicite. Leur champ `code` vaut `null`. Un ancien service marqué Deprecated est conservé avec `deprecated: true` pour ne pas le présenter comme actif. Les liens sont extraits de la page officielle, sans reconstruction de slugs. Les fiches elles-mêmes n’ont pas été téléchargées en masse.

Au 15 décembre, les 785 codes routiers du catalogue sont disponibles dans la sélection de LignePilote. Les 786 codes du fichier cartographique incluent aussi BRT4, absent du catalogue. Les autres codes se rapportent aux modes ferrés, aux funiculaires et à Navigône.

Les tracés généraux 66 et BRRX ont une date de début future. Ils restent visibles en aperçu, sans lancement du GPS. Une course datée avec son propre tracé peut être suivie. Un tracé qui ne rejoint aucun des arrêts publiés pour son code est écarté de l’affichage et du guidage. Ce contrôle protège notamment la [JD501](https://www.tcl.fr/lignes/junior-direct-jd501), dont le code est également associé à un ancien tracé de Saint-Priest. Les noms des arrêts des courses sont indexés séparément pour conserver la recherche par destination.

Une fiche publiée peut concerner un service scolaire, à la demande, de substitution ou limité à certaines dates. Ce catalogue ne constitue pas un calendrier de circulation. Les tracés et horaires nécessitent les données opérationnelles correspondantes.
