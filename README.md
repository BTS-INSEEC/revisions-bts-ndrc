# BTS NDRC — Mes révisions

Site de révision pour les 6 matières du BTS NDRC : QCM, réponses tapées, page blanche, répétition espacée, calculs guidés, sujets chronométrés… avec un compte élève pour retrouver sa progression sur tous ses appareils.

Site statique : aucun outil à installer, aucune étape de compilation. Vercel (ou GitHub Pages) sert les fichiers tels quels.

## Organisation

| Dossier / fichier | Rôle |
|---|---|
| `index.html` | Accueil : compte, révisions du jour, évaluations, matières, préférences, sauvegarde |
| `rcnv.html`, `rcd.html`, `arc.html`, `cejm.html`, `ang.html`, `cge.html` | Une page par matière (toutes identiques, seul le nom change) |
| `data/<matière>.js` | **Les questions** de chaque matière : c'est le seul endroit où l'on ajoute des cours |
| `js/engine.js` | Le moteur des jeux (commun aux 6 matières) |
| `js/store.js` | Progression, répétition espacée, préférences, sauvegarde par code |
| `connexion.html`, `js/connexion.js` | Page de connexion (obligatoire dès que Firebase est configuré) |
| `js/theme.js` | Bouton jour / nuit (en haut à droite) |
| `js/acces.js` | Envoie vers la page de connexion si personne n'est connecté |
| `js/cloud.js` | Comptes élèves (Firebase) : lien par e-mail, Google, Microsoft |
| `js/calc.js` | Exercices de calcul aux chiffres aléatoires |
| `notes/` | Notes de cours déposées par les contributeurs, transformées ensuite en questions |
| `scripts/check-data.mjs` | Vérifications automatiques (lancées par GitHub à chaque modification) |

## ⚠️ La règle d'or : ne jamais effacer la progression

La progression de chaque élève repère une question par sa **position** dans son tableau (`q0`, `q1`… pour les QCM, `v…` pour les vrai/faux, `f…` les flashcards, `t…` les phrases à trous).

- On ajoute de nouvelles questions **uniquement à la fin** des tableaux.
- On ne supprime, ne déplace et ne réordonne jamais une question. Pour corriger une erreur, on modifie son texte, à la même place.
- On ne change jamais `CFG.sk` ni l'`id` d'un chapitre.

La vérification GitHub (onglet *Actions*) bloque automatiquement une modification qui casserait cette règle.

## Ajouter des cours

1. Dépose tes notes dans `notes/<matière>/AAAA-MM-JJ-titre.md` (voir `notes/README.md`).
2. La mise à jour du soir les transforme en questions dans `data/<matière>.js`, sans doublon avec ce qui existe déjà.
3. Ou ajoute toi-même des questions à la fin des tableaux, au même format que les autres, puis vérifie : `node scripts/check-data.mjs`.

## Travailler à deux

- Chacun crée une branche, fait ses modifications, puis ouvre une *pull request*.
- Vercel publie un lien d'aperçu pour chaque pull request : on teste avant de fusionner.
- On fusionne dans `main` seulement si la vérification GitHub est verte.

## Mise en ligne

### 1. Firebase (comptes élèves) — gratuit
1. [console.firebase.google.com](https://console.firebase.google.com) → *Ajouter un projet*.
2. *Build → Authentication → Sign-in method* : activer **E-mail/Mot de passe** AVEC l'option **Lien envoyé par e-mail** (5 liens par jour en formule Spark ; formule Blaze nécessaire au-delà), puis **Google**. Microsoft est facultatif (voir plus bas) : une fois activé, passer `microsoft` à `true` dans `js/firebase-config.js`.
3. *Build → Firestore Database* → créer la base (région Europe, ex. `eur3`), puis onglet *Règles* : coller le contenu de `firestore.rules` et publier.
4. *Paramètres du projet → Vos applications → Web* : copier le bloc `firebaseConfig` dans `js/firebase-config.js`.
5. *Authentication → Paramètres → Domaines autorisés* : ajouter l'adresse Vercel du site (ex. `revisions-bts-ndrc-five.vercel.app`).

**Connexion Microsoft (Outlook de l'école)** : sur [portal.azure.com](https://portal.azure.com) → *Inscriptions d'applications* → *Nouvelle inscription*, type de compte « comptes dans un annuaire organisationnel et comptes Microsoft personnels », URI de redirection = celle affichée par Firebase dans le fournisseur Microsoft. Copier l'ID d'application et un secret client dans Firebase. Si l'école bloque les applications externes, l'élève verra un message : il faudra l'accord du service informatique (la connexion par lien e-mail fonctionne en attendant).

> La page de connexion sépare les données de chaque élève. Elle ne cache pas les questions : les fichiers `data/` et ce dépôt restent publics.

### 2. Vercel
*Add New → Project* → importer ce dépôt → *Framework Preset : Other* → *Deploy*. Rien d'autre à régler.

> L'offre gratuite de Vercel (Hobby) est réservée à un usage non commercial. Si l'école finance le site, passer sur une offre payante.

### 3. GitHub
Dans *Settings → Secrets and variables → Actions*, créer le secret `FORBIDDEN_WORDS` : liste de noms et mots personnels séparés par des virgules, qui ne doivent jamais apparaître dans les questions (le site est public).

## Données personnelles (RGPD)
Pour chaque élève connecté, on enregistre uniquement : son adresse e-mail (gérée par Firebase), ses préférences et ses scores. Pas de nom, pas de suivi publicitaire. Chaque élève peut supprimer ses données en ligne depuis l'accueil (« Supprimer mon compte »). Les règles Firestore empêchent un élève de lire les données d'un autre.

## Les méthodes de révision et la recherche
- **Se tester** (QCM, réponse tapée, page blanche) : Roediger & Karpicke (2006), Dunlosky et al. (2013).
- **Répétition espacée** (révisions du jour) : Cepeda et al. (2006).
- **Réapprendre jusqu'à réussir plusieurs fois** : Rawson & Dunlosky.
- **Pratique entrelacée** (mélange) : Rohrer & Taylor (2007).
- **Niveau de certitude / hypercorrection** : Butterfield & Metcalfe (2001).
- **Questions « pourquoi ? »** (élaboration) : Dunlosky et al. (2013).
- **Exemples résolus puis guidage qui s'efface** (calculs guidés) : Sweller ; Renkl.
- **Conditions d'examen** (sujet chronométré, examen blanc).
