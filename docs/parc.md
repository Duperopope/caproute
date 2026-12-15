# Véhicules du réseau lyonnais

LignePilote propose 16 références techniques à partir de modèles documentés sur le réseau lyonnais. Relevé du 15 décembre 2026. La sélection est indépendante et non exhaustive. Les sources du réseau et de dimensions sont accessibles depuis chaque fiche. Le [recensement local TCLyon](https://tclyon.fr/bus-de-lyon/) est contributif. Une fiche décrit un modèle, sans garantir sa présence en service un jour donné.

## Utilisation

Dans les réglages, ouvrir « Véhicules du parc TCL ». Rechercher par famille, nom, énergie ou variante. Vérifier le modèle, le gabarit avec les équipements réels et la masse en charge. La largeur publiée peut exclure les rétroviseurs. Un numéro de parc facultatif permet de distinguer les profils personnels. Ajouter au garage crée une copie locale. Le bouton « Utiliser sur la ligne » enregistre un profil pour cette ligne sur l’appareil.

Les profils des deux applications sont distincts. Aucune affectation de véhicule, de chauffeur ou de dépôt n’est déduite des références. Les données de parc saisies restent sur l’appareil. Les cartes et horaires ne changent pas en fonction du modèle. La comparaison de gabarit se limite aux restrictions cartographiées et aux valeurs renseignées. Les mesures manquantes sont signalées avant le suivi GPS. L’application ne valide ni le franchissement des ouvrages, ni les perches et les lignes aériennes, ni l’itinéraire d’exploitation.

## Sources des gabarits

Les dimensions sont en mètres. L’ordre est longueur, largeur, hauteur. Les cases à compléter correspondent aux configurations incertaines. Aucun poids réel n’est déduit d’une fiche modèle.

| Référence | L × l × h | Justification |
| --- | --- | --- |
| HESS lighTram 19 DC | 18,75 × 2,55 × à relever | [Série lyonnaise](https://tclyon.fr/lightram19dc/), [trolleybus articulés SYTRAL](https://sytral-mobilites.fr/fr/projets-mis-en-service/de-nouveaux-trolleybus-imc-pour-le-reseau_-n.html). Largeur indicative de la [fiche HESS de Fribourg](https://www.hess-ag.ch/fileadmin/user_upload/Hess/Bus/lighTram/lighTram19/Flyer_lighTram/Flyer_lighTram19_DC_Fribourg_EN_Web.pdf). La hauteur n’est pas transposée à Lyon. |
| Heuliez GX 337 Linium ELEC | 12,06 × 2,55 × 3,35 | [Génération 2021 à Lyon](https://tclyon.fr/gx337linium-e/) et [GX 337 ELEC](https://www.transbus.org/construc/heuliez_gx337elec.html). |
| MAN Lion’s City 12 G et 18 G | 12,185 ou 18,06 × 2,55 × 3,295 | Dimensions maximales indiquées par MAN pour le [12 G](https://www.man.eu/content/dam/man/countries/doc/bw-master/bus/datenblaetter/man-lions-city/en/man_lions_city_datenblatt_12-g_EN.pdf/_jcr_content/renditions/original./man_lions_city_datenblatt_12-g_EN.pdf) et le [18 G](https://www.man.eu/content/dam/man/countries/doc/bw-master/bus/datenblaetter/man-lions-city/en/man_lions_city_datenblatt_18-g_EN.pdf/_jcr_content/renditions/original./man_lions_city_datenblatt_18-g_EN.pdf). |
| IVECO Urbanway 12 et 18 GNV GSR | 12,09 ou 18 × 2,50 × 3,30 ou 3,327 | [12 GNC](https://www.ivecobus.com/france/-/media/IvecoBus/International/pdf/schede-tecniche-FR/Urbanway/URBANWAY-12-GNC-GSR.pdf?rev=-1) et [18 GNC](https://www.ivecobus.com/france/-/media/IvecoBus/France/pdf/schede-tecniche/urbanway/FT-UBW-18m-GNC-GSR-001-2023.pdf?rev=-1). Chaque longueur possède les deux variantes de réservoirs CNG3 et CNG4. |
| IVECO Urbanway 12 et 18 Diesel | 12 ou 17,91 × 2,50 × 3,066 | Avec climatisation, ancienne génération [12 m](https://www.transbus.org/construc/iveco_urbanway12.html) et [articulée](https://www.transbus.org/construc/iveco_urbanway18.html). |
| Heuliez GX 137 et GX 137 L | 9,52 ou 10,745 × 2,33 × 3,035 | [Midibus diesel](https://www.transbus.org/construc/heuliez_gx137.html). |
| IVECO Crossway Line NP 13 | 12,962 × 2,55 × 3,455 | [Fiche gaz](https://www.transbus.org/construc/iveco_crossway-np.html). |
| IVECO Crossway LE Line NP 13 | 12,965 × 2,55 × à relever | [Plusieurs hauteurs de la version LE](https://www.transbus.org/construc/iveco_crossway-le.html). |
| Irisbus Citelis 12 et 18 | 11,99 ou à relever × 2,50 × à relever | [Standard](https://www.transbus.org/construc/irisbus_citelis12.html) et [articulé](https://www.transbus.org/construc/irisbus_citelis18.html). Écart de longueur du 18 avec la [source locale](https://tclyon.fr/irisbus-citelis/). |

Les références et les liens sont conservés dans `src/tclFleet.js`. Les dessins représentent une famille et une motorisation. Les silhouettes ne sont pas à l’échelle. Pour ajouter une série, distinguer la preuve de sa présence à Lyon de la fiche de la variante exacte, garder les dimensions inconnues à `null` et exécuter les contrôles du catalogue et du garage.
