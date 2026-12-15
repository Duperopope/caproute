# Installation web — CapRoute et LignePilote 1.3.0

Les deux liens ouvrent le panneau d’installation.

- [Installer CapRoute](https://duperopope.github.io/caproute/#installer)
- [Installer LignePilote](https://duperopope.github.io/caproute/tcl/#installer)

Le fragment ouvre le panneau d’installation et disparaît à sa fermeture. Le lien partagé est reconstruit depuis la racine publique de l’application ; il ne reprend ni recherche, ni parcours, ni position. Les deux applications ont des manifestes, identifiants, périmètres et raccourcis distincts. Aucune boutique ni téléchargement exécutable n’est requis.

L’installation se trouve aussi dans Réglages et en bas de la fiche de préparation. Cette dernière entrée disparaît pendant le guidage ; aucun bandeau ne recouvre la carte. La fenêtre peut se fermer avec Échap et rend le focus au contrôle d’origine.

## Parcours selon le navigateur

La détection propose des instructions ; le sélecteur permet de choisir un autre appareil. Elle n’est pas une garantie de compatibilité.

- iPhone/iPad : menu de partage, Sur l’écran d’accueil, puis Ouvrir comme app web si proposé. Safari est le recours si le navigateur n’expose pas cette commande.
- Android Chrome/Edge : commande Installer ou Ajouter à l’écran d’accueil du menu. Firefox Android possède également sa commande d’installation.
- Chrome/Edge sur ordinateur : icône ou commande d’installation du navigateur.
- Safari Mac : Ajouter au Dock sur les versions compatibles (macOS Sonoma 14 ou ultérieur selon Apple).
- Firefox ordinateur : fonction web app sur Windows lorsqu’elle est disponible ; sinon marque-page ou autre navigateur compatible. Ne pas annoncer une absence universelle de support Firefox.

Le bouton Installer maintenant existe uniquement après `beforeinstallprompt`. Le geste utilisateur déclenche `prompt()` une seule fois ; l’événement est ensuite retiré. Un refus ne marque pas l’application installée. Une acceptation annonce seulement une demande acceptée. `appinstalled`, le mode d’affichage `standalone` ou `navigator.standalone` établissent le mode installé détectable. Une autre installation dans un autre navigateur n’est pas détectée.

Copier le lien reste disponible indépendamment du partage natif. En cas de refus du presse-papiers, le champ en lecture seule permet la sélection manuelle. Fermer le partage ne déclenche pas une erreur artificielle. L’installation ne garantit ni cartes hors ligne, ni suivi GPS en arrière-plan. Les données locales peuvent dépendre du navigateur ou du profil installé.

## Contrôles reproductibles

Depuis le dépôt, sans toucher à `dist/` :

```sh
npx vite build --outDir ../cap-lab/inst-dist --emptyOutDir
node tools/build-pwa.mjs ../cap-lab/inst-dist
npx vite preview --outDir ../cap-lab/inst-dist --host 127.0.0.1 --port 35984 --strictPort
BASE_URL=http://127.0.0.1:35984/caproute/ SCREENSHOT_DIR=../cap-lab/install-captures node tests/install.mjs
```

La suite Chromium bloque les fournisseurs externes et les écritures réseau. Elle couvre les deux applications à 320 et 1440 px, les instructions, partage/copie simulés et repli manuel, refus/acceptation simulés du prompt, événement d’installation, mode standalone simulé, fermeture/focus clavier, axe WCAG, débordement, manifestes et JSON-LD sans notes inventées. Les user agents vérifient le choix des instructions, pas l’installation sur un vrai appareil Apple/Android/Windows. Les boîtes natives d’installation et le suivi GPS réel restent à contrôler sur ces appareils ; aucun test navigateur headless ne les certifie.

Les JSON-LD décrivent une WebApplication gratuite, son auteur et sa version, sans notes ni avis. Leur présence ne garantit aucun résultat enrichi dans un moteur de recherche. Les icônes existantes sont conservées et restent déclarées `any` ; aucune compatibilité maskable non vérifiée n’est annoncée.

## Références officielles consultées

- [MDN : conditions et prise en charge de l’installation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).
- [Google web.dev : événement et invitation d’installation](https://web.dev/learn/pwa/installation-prompt). Les détails iOS de cette page peuvent être anciens ; la documentation MDN et Apple prime pour les navigateurs récents.
- [Apple : application web sur iPhone](https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26).
- [Apple : application web Safari sur Mac](https://support.apple.com/en-ie/104996).
- [Mozilla : applications web Firefox sous Windows](https://support.mozilla.org/en-US/kb/web-apps-firefox-windows).

- [Mozilla : applications web Firefox Android](https://support.mozilla.org/en-US/kb/use-web-apps-firefox-android).
