# Le Bar à Omelettes · Démonstration

[Télécharger la démo autonome](https://github.com/othdalaoui/bareomlettes/raw/refs/heads/main/index.html) · [Consulter le code de la carte](source/app/page.tsx) · [Consulter le code de la gestion](source/app/admin/)

Ouvre `index.html` dans un navigateur récent. Sélectionne **Gestion** pour passer de la carte client au back-office. Dans la barre supérieure, **Carte** permet de revenir au menu. Les photos de cuisson, la carte et la gestion sont intégrées au fichier. Toutes les commandes sont simulées. Les prix et les quantités de départ sont des exemples.

## Tester la carte

- Choisis une mkila ou une omelette parmi les 33 suggestions. Ajuste le nombre et le type d’œufs, la cuisson, les doses et le pain.
- Utilise le cœur pour enregistrer ta composition sous un nom.
- Ajoute le plat au panier et utilise un prénom fictif pour simuler une commande. Retrouve le détail dans **Gestion → Commandes**.
- Dans **Gestion → Tarifs**, modifie un prix de vente par dose, enregistre, puis reviens à la carte pour observer le nouveau total. Sans prix manuel, le tarif conseillé est égal au coût matière multiplié par 2,5.
- Dans **Gestion → Recettes**, crée une suggestion, modifie ses ingrédients ou retire-la de la carte.

Le navigateur conserve les essais sur cet appareil si le stockage local est autorisé. Le bouton **Effacer les essais** restaure la carte d’origine et supprime les commandes, recettes personnelles et réglages de cette démo. Les essais ne sont ni synchronisés entre appareils ni transmis au restaurant. La gestion est ouverte à chaque testeur sur son propre appareil. Utilise uniquement des données fictives.

## Mise en ligne de la démo

Le fichier `index.html` suffit à la racine du dépôt. Pour GitHub Pages, dans **Settings → Pages**, choisis **Deploy from a branch**, la branche `main` et le dossier `/(root)`, puis **Save**. Le site de démonstration fonctionne également depuis un sous-dossier. Aucune clé de service ou base de données n’est requise.

## Modifier le projet

Les fichiers modifiables de la démo sont dans `source/`. À la racine du projet décompressé, avec Node.js 22.13 ou supérieur et npm, lance les commandes suivantes.

```sh
cd source
npm install
npm run build
cp dist/index.html ../index.html
```

Le fichier `source/app/bases.json` contient les suggestions. Les tarifs de départ sont dans `source/app/demo.ts` et le calcul des prix dans `source/app/pricing.ts`. Après modification des valeurs de départ, utilise **Effacer les essais** pour les charger sur un navigateur déjà utilisé.

Cette version fonctionne entièrement dans le navigateur. Les commandes partagées avec la cuisine, l’accès réservé à l’administrateur et la mise à jour automatique des prix nécessitent le service du site privé.
