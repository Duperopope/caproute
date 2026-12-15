# Anciens codes de lignes TCL

Vérification : 15 décembre 2026. Ces alias servent uniquement à rechercher des lignes présentes dans `public/data/tcl.json`. Ils ne constituent ni une équivalence de parcours, ni une instruction de remplacement. Une recherche peut avoir plusieurs résultats : conserver cette ambiguïté et laisser choisir la ligne et son sens.

## Sources officielles lues

- **Guide TCL 2026**, fichier publié dans le répertoire de mai 2026, couverture « À partir du 1er septembre 2026 », pages imprimées/PDF 4–5 : changements effectifs le **31 août 2026**. [PDF TCL](https://www.tcl.fr/sites/default/files/2026-05/TCL_Campagne_Unification_Guide_Tarifaire_Mai2026_W.pdf).
- **Nouveaux numéros de bus – Lignes Junior Direct**, édition **juin 2026**, deux pages PDF, changements au **31 août 2026**. [PDF TCL](https://www.tcl.fr/sites/default/files/2026-06/Lignes%20JD_Changement-numero.pdf), lié depuis la [page officielle des changements](https://www.tcl.fr/se-deplacer/de-nouveaux-numeros-pour-certaines-lignes-de-bus).
- **Guide du réseau TCL unifié**, édition **juillet 2025**, applicable au **1er septembre 2025**, pages imprimées 6–9 (pages PDF 4–5). Les anciennes URL tcl.fr de juillet/août 2025 renvoient 404 lors du contrôle. Le guide de l’éditeur TCL a été lu dans sa [copie diffusée sur PanneauPocket](https://panneau-pocket.s3.gra.perf.cloud.ovh.net/source/sign_pdf/209735355368b1fecc2b4513.50709746-1756495564.pdf). Provenance éditoriale TCL vérifiée sur le document ; cette copie est hébergée hors du domaine TCL.
- **Votre ligne C3 devient le Tram-Bus TB11**, applicable au **1er septembre 2025**, page PDF 2 : uniquement la section Gare Saint-Paul – Laurent Bonnevay. [PDF TCL](https://www.tcl.fr/sites/default/files/2025-08/TCL_carte_TB11_A5_210x150_2025_05.pdf).

Les tableaux ont été rendus en images et lus visuellement : leurs numéros sont des pictogrammes absents de l’extraction texte simple.

## Précautions d’interprétation

- `C3` est associé à **TB11** (section centrale transformée en 2025) et **C27** (section restante réunie à C11 en 2026). **C11 → C27**, pas TB12. Aucun alias TB12 n’est déduit.
- Les Cars du Rhône **118 → 204** et **142 → 203** en 2025 deviennent respectivement **C204** et **C203** en 2026. Les deux étapes sont explicites dans les guides ; les anciens codes 118 et 142 restent donc recherchables sur les codes actuels.
- Un ancien numéro numérique peut correspondre à plusieurs réseaux historiques : par exemple `2` retrouve 102 (ancien TCL) et 152 (ancien Libellule). Les préfixes `JD`, `C`, `S`, `GE`, `ZI` sont conservés, sans fabriquer d’équivalence entre un ancien Junior Direct et un bus de même numéro.
- Les divisions Junior Direct de la page 1 sont toutes conservées lorsqu’elles existent dans l’extrait local ; aucun itinéraire n’est choisi automatiquement.
- Les lignes dont le numéro n’a pas changé ne sont pas ajoutées. Les regroupements scolaires génériques de 2025 (« 002 à 762 », etc.) ne permettent pas de correspondance individuelle et ne sont pas transformés en alias.
- Cette table couvre les correspondances explicites des documents listés, pas l’ensemble de l’histoire des lignes.

## Relevé de contrôle (ancien → actuel)

### 2026, guide pages 4–5

C3 → C27 ; C7 → 36 ; C11 → C27 ; C15E → 32 ; C19 → 41 ; C20E → C20EX ; C22E → C22EX ; 2 → 102 ; 3 → 103 ; 5 → 105 ; 6 → 106 ; 6E → 106EX ; 7 → 107 ; 8 → 108 ; 9 → 109 ; 10 → 110 ; 10E → 110EX ; 11 → 111 ; 12 → 112 ; 14 → 114 ; 15 → 115 ; 15E → 99EX ; 16 → 116 ; 17 → 117 ; 18 → 118 ; 19 → 119 ; 20 → 120 ; 21 → 121 ; 22 → 122 ; 23 → 123 ; 24 → 124 ; 25 → 125 ; 26 → 126 ; 27 → 127 ; 30 → 230 ; 32 → 232 ; 47 → 248 ; 52E → 52EX ; 89D → 89EX ; 98E → 98EX ; GE2 → 130 ; GE4 → 131 ; GE6 → 132 ; S1 → 133 ; S2 → 138 ; S3 → 139 ; S4A → 104A ; S4B → 104B ; S5 → 140 ; S6 → 141 ; S7 → 142 ; S8 → 143 ; S9 → 144 ; S10 → 134 ; S11 → 135 ; S14 → 136 ; S15 → 137 ; ZI1 → 145 ; ZI2 → 146 ; ZI3 → 147 ; ZI4 → 148 ; ZI5 → 149 ; ZI8 → 150 ; 203 → C203 ; 204 → C204.

### 2025, guide pages imprimées 6–9 (pages PDF 4–5)

1E → C201 ; 1 → 151 ; 2 → 152 ; 3 → 153 ; 4 → 154 ; 5 → 155 ; 2EX → C202 ; 145EX → C205 ; 111 → 211 ; 112 → 212 ; 113 → 213 ; 114 → 214 ; 115 → 215 ; 116 → 216 ; 117 → 231 ; 118 → C204 ; 119 → 165 ; 120 → 220 ; 122 → 222 ; 142 → C203 ; 143 → 243 ; 145 → 245 ; 147 → 247 ; 234 → 161 ; 264 → 164 ; R2 → 82 ; C3 → TB11.

### 2026, dépliant Junior Direct page PDF 2

JD2 → JD781 ; JD4 → JD904 ; JD6 → JD783 ; JD8 → JD924 ; JD10 → JD777 ; JD11 → JD758 ; JD13 → JD753 ; JD15 → JD780 ; JD16 → JD759 ; JD21 → JD951 ; JD22 → JD952 ; JD23 → JD953 ; JD27 → JD938 ; JD28 → JD949 ; JD31 → JD836 ; JD32 → JD837 ; JD33 → JD838 ; JD35 → JD835 ; JD36 → JD846 ; JD41 → JD754 ; JD53 → JD853 ; JD54 → JD854 ; JD55 → JD855 ; JD56 → JD856 ; JD57 → JD857 ; JD61 → JD811 ; JD62 → JD812 ; JD63 → JD803 ; JD70 → JD870 ; JD74 → JD874 ; JD75 → JD875 ; JD77 → JD877 ; JD79 → JD879 ; JD81 → JD821 ; JD92 → JD699 ; JD100 → JD695 ; JD111 → JD721 ; JD120 → JD920 ; JD121 → JD921 ; JD122 → JD922 ; JD123 → JD923 ; JD125 → JD925 ; JD126 → JD926 ; JD127 → JD927 ; JD128 → JD928 ; JD129 → JD929 ; JD130 → JD960 ; JD132 → JD968 ; JD133 → JD959 ; JD135 → JD969 ; JD136 → JD966 ; JD137 → JD967 ; JD140 → JD820 ; JD151 → JD851 ; JD161 → JD681 ; JD162 → JD682 ; JD163 → JD683 ; JD164 → JD684 ; JD165 → JD685 ; JD166 → JD686 ; JD167 → JD687 ; JD168 → JD688 ; JD169 → JD689 ; JD171 → JD671 ; JD172 → JD672 ; JD173 → JD673 ; JD174 → JD674 ; JD176 → JD676 ; JD177 → JD677 ; JD181 → JD881 ; JD182 → JD882 ; JD183 → JD883 ; JD184 → JD884 ; JD185 → JD885 ; JD186 → JD886 ; JD187 → JD887 ; JD190 → JD956 ; JD192 → JD954 ; JD195 → JD955 ; JD200 → JD800 ; JD201 → JD801 ; JD202 → JD802 ; JD203 → JD810 ; JD204 → JD804 ; JD205 → JD805 ; JD206 → JD806 ; JD207 → JD807 ; JD208 → JD808 ; JD209 → JD809 ; JD211 → JD791 ; JD212 → JD792 ; JD221 → JD958 ; JD231 → JD890 ; JD241 → JD895 ; JD242 → JD896 ; JD243 → JD897 ; JD244 → JD898 ; JD252 → JD992 ; JD260 → JD760 ; JD261 → JD761 ; JD262 → JD762 ; JD263 → JD763 ; JD264 → JD764 ; JD266 → JD766 ; JD268 → JD768 ; JD269 → JD769 ; JD271 → JD628 ; JD272 → JD629 ; JD282 → JD757.

### 2026, dépliant Junior Direct page PDF 1 (divisions par destination)

JD3 → JD900 ; JD3 → JD902 ; JD3 → JD903 ; JD19 → JD988 ; JD19 → JD989 ; JD25 → JD983 ; JD25 → JD984 ; JD25 → JD985 ; JD25 → JD986 ; JD25 → JD987 ; JD71 → JD868 ; JD71 → JD869 ; JD71 → JD871 ; JD72 → JD862 ; JD72 → JD872 ; JD73 → JD863 ; JD73 → JD873 ; JD76 → JD876 ; JD76 → JD880 ; JD78 → JD866 ; JD78 → JD867 ; JD251 → JD990 ; JD251 → JD991 ; JD253 → JD993 ; JD253 → JD995 ; JD254 → JD994 ; JD254 → JD996 ; JD254 → JD997 ; JD267 → JD765 ; JD267 → JD767.

## Codes absents de l’extrait local, non ajoutés

234ZI → 162; N239 → N189; 264ZI → 163; JD58 → JD858
