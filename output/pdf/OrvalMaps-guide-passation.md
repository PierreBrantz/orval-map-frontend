:::page lecture|MODE D'EMPLOI|Comprendre avant de modifier
Ce document accompagne la reprise d'OrvalMaps par un développeur junior. Il explique le système à partir des deux projets locaux : le frontend **OrvalMaps** et le backend **orval-map**. Il couvre aussi les changements récents de signalement des prix. Il décrit le code présent sur disque, pas une version dont le déploiement aurait été vérifié.

## Trois niveaux de lecture
**Découvrir.** Lire d'abord le produit, l'architecture, les technologies et les deux arborescences. L'objectif est de savoir où chercher, pas de retenir tous les noms de fichiers.

**Comprendre un parcours.** Suivre ensuite la connexion, l'affichage de la carte, une visite et une correction de prix. Pour chaque action, identifier l'écran, l'appel HTTP, le contrôleur, le service et la donnée persistée.

**Contribuer.** Utiliser les chapitres environnement, tests, diagnostic et atelier. Les pages « points à traiter » évitent de reproduire des défauts présents dans le code actuel.

## Ce que signifient les indications
- **Constaté** : comportement lisible dans le code local.
- **Interprétation** : bénéfice probable d'un choix ; l'intention historique des auteurs n'est pas documentée.
- **À améliorer** : proposition ou écart observé ; ce guide ne modifie pas le code applicatif.
- **Exemple pédagogique** : extrait simplifié ou proposition, à ne pas confondre avec une implémentation déjà livrée.

Les références **F/** partent de la racine frontend ; **B/** partent de la racine backend. Ainsi, F/src/api/api.ts et B/src/main/java/com/orvalmap/security/JwtAuthFilter.java désignent deux fichiers distincts. Les numéros de ligne ne sont pas figés : les noms de fonctions sont plus durables.

> Périmètre : sources métier, écrans, API, configuration, modèles et tests. Les dépendances de node_modules, les binaires générés et l'infrastructure distante ne sont pas audités. Les secrets et identifiants de connexion ne sont pas reproduits.

État étudié : **25 septembre 2026**, avec modifications locales non commitées. HEAD frontend : **f38a094** ; HEAD backend : **7555c9d**. Un commit seul ne suffit donc pas à reproduire exactement cet état.

:::page sommaire|PARCOURS DE LECTURE|Sommaire
:::toc

:::page produit|01 / PRODUIT|Ce que fait OrvalMaps
OrvalMaps est une application indépendante de découverte de lieux où boire un Orval. La carte sert de point d'entrée. Une fiche présente un lieu, sa ville, son type, éventuellement sa photo et son prix. Le passeport transforme les visites et contributions en statistiques et badges.

## Les acteurs du système
| Acteur | Parcours attendu | Autorité réelle |
| Visiteur | Consulter la carte, rechercher une ville, lire une fiche | Lecture publique de l'API des lieux |
| Utilisateur connecté | Suggérer un lieu, enregistrer une visite, proposer un prix | Identité extraite du JWT et contrôlée au serveur |
| Propriétaire | Modifier son propre lieu et sa photo | ROLE_OWNER et correspondance avec le propriétaire en base |
| Administrateur | Modérer les lieux et les prix, gérer les lieux | Autorisations Spring Security |

Les boutons visibles ne sont que l'interface. Un client HTTP peut appeler le serveur sans passer par l'application : les règles doivent donc être réappliquées côté backend. Le code accepte parfois ADMIN et ROLE_ADMIN, mais d'autres routes utilisent hasRole('ADMIN'), qui attend normalement ROLE_ADMIN. Cette différence mérite une harmonisation.

## Trois objets à ne pas confondre
Un **Place** est un lieu publié. Un **PlaceRequest** est une proposition de nouveau lieu, encore en attente ou déjà traitée. Un **PriceReport** est une correction proposée pour le prix d'un lieu existant. Les deux files de modération ont des règles et des routes séparées.

La validation d'une proposition de lieu crée aussi une visite pour son auteur. La validation d'un prix ne crée pas de visite et ne compte pas comme suggestion de lieu dans le passeport. Ce sont des comportements métier à connaître avant de changer les statistiques.

> À retenir : « je propose » et « je publie » sont deux opérations différentes. Le serveur conserve la séparation, même si elles apparaissent dans un même écran d'administration.

Sources : F/src/screens/MapScreen.tsx ; B/controller/PlaceController.java, PlaceRequestController.java et PriceReportController.java, sous src/main/java/com/orvalmap/.

:::page architecture|02 / VUE D'ENSEMBLE|Un client mobile, un serveur, une base
:::diagram architecture
Le frontend affiche l'interface et collecte les intentions : chercher, suggérer, visiter, signaler. Il appelle une API HTTP avec des corps JSON. Le backend authentifie l'utilisateur, applique les règles et lit ou écrit dans PostgreSQL. Les photos passent par Cloudinary ; les mails sont envoyés via SendGrid.

## Pourquoi cette séparation est utile
Une règle comme « seul un administrateur valide un prix » existe une seule fois à l'endroit qui fait autorité : le serveur. Une préférence comme la langue reste locale au téléphone. Un état comme « quelle fiche est ouverte ? » n'a pas besoin d'aller en base.

Le backend est une **application Spring Boot monolithique organisée en couches**. Il n'y a pas de microservices, de bus d'événements ni de courtier de messages dans les sources étudiées. La « file » de corrections est une table de base de données filtrée sur PENDING, pas RabbitMQ ou Kafka.

Le frontend combine des composants React, des Contexts pour quelques états partagés et des modules d'API. Il n'emploie pas Redux ni une bibliothèque de cache de requêtes. Les requêtes, le cache et le rafraîchissement sont gérés explicitement.

> Frontend et backend évoluent séparément. Ajouter un champ dans une interface TypeScript ne crée aucune colonne SQL ; ajouter un endpoint Java ne déploie pas automatiquement l'application mobile.

Sources : F/App.tsx, src/api/api.ts, src/config.ts ; B/pom.xml, config/CloudinaryConfig.java, service/EmailService.java et application*.yml.

:::page technos|03 / TECHNOLOGIES|Le rôle de chaque outil
Les versions ci-dessous sont les versions ou plages déclarées dans les manifestes locaux. Elles ne prétendent pas être les dernières disponibles. package-lock.json fixe plus précisément les dépendances JavaScript résolues.

| Technologie | Version déclarée | À quoi elle sert ici |
| TypeScript | ~5.9.2, strict activé | Types et vérifications avant exécution |
| React | 19.1.0 | Composants, rendu et état de l'interface |
| React Native | 0.81.5 | Composants natifs Android et iOS |
| Expo | ~54.0.37 | Développement, configuration et modules natifs |
| React Navigation | native ^7.3.16 ; tabs ^7.18.16 | Onglets Carte, Passeport, Paramètres |
| react-native-maps | 1.20.1 | Carte mobile et marqueurs |
| AsyncStorage | 2.2.0 | JWT, préférence de langue et cache local |
| Java | 21 | Langage et cible de compilation backend |
| Spring Boot | 3.5.5 | Démarrage, configuration et assemblage serveur |
| Spring Web / Security / Data JPA | Gérés par Spring Boot | HTTP, droits et persistance |
| PostgreSQL JDBC | 42.7.3 | Pilote Java vers PostgreSQL |
| Lombok | Géré par le build | Génération de constructeurs, getters et builders |
| JJWT | 0.11.5 | Création et vérification des JWT |
| Cloudinary / SendGrid | 1.36.0 / 4.10.0 | Images hébergées et mails transactionnels |
| springdoc OpenAPI | 2.2.0 | Description et interface de l'API en développement |

**Maven** construit et teste Java ; **npm** installe et lance les outils frontend ; **Metro** prépare le bundle JavaScript ; **EAS** définit les builds mobiles. Axios est installé, mais le parcours de connexion actif utilise fetch : présence d'une dépendance ne signifie pas usage principal.

Sources : F/package.json, package-lock.json, tsconfig.json, metro.config.js, eas.json ; B/pom.xml. Lectures officielles : références D1 à D4 en fin de guide.

:::page choix|03 / TECHNOLOGIES - LES COMPROMIS|Comprendre les choix d'architecture
Les bénéfices ci-dessous sont une **lecture technique des choix observés**, pas une reconstitution des décisions historiques. Les sources ne contiennent pas de journal de décisions d'architecture.

## React Native et Expo : mutualiser sans effacer le natif
Une grande partie des écrans et de leur logique sert à Android et iOS. Expo fournit des modules cohérents pour la localisation, les photos et les informations de version. Le compromis reste visible : permissions, navigation externe et événements de carte demandent du code spécifique à la plateforme. Le repli web n'offre pas la même carte.

## TypeScript : rendre les contrats visibles
Les types rendent les champs attendus et les valeurs absentes explicites. Le mode strict aide à repérer des oublis pendant le développement. Son coût est de maintenir les types quand l'API change ; sa limite est de ne pas valider automatiquement le JSON reçu. Le cas username absent du JWT illustre cette frontière.

## Context et état local : une solution légère
La session et la langue sont partagées par Context ; le formulaire et le lieu sélectionné restent dans l'écran. C'est simple à suivre sans installer une solution de gestion d'état globale. En échange, la cohérence des données distantes repose sur des conventions manuelles : Set de visites, compteur passportRevision, cache des lieux et callbacks de rafraîchissement.

## Spring Boot et JPA : moins de plomberie, plus de conventions
Spring assemble le serveur HTTP, la sécurité, les transactions et les repositories. JPA permet d'exprimer les relations en Java. Cela accélère les fonctions classiques, mais un junior doit apprendre ce qui est implicite : proxies, chargement des relations, SQL généré et durée des transactions. Une méthode Java courte n'est pas forcément une requête peu coûteuse.

## PostgreSQL : des relations et des contraintes
Les comptes, lieux et visites sont naturellement reliés. La base peut garantir l'unicité du couple utilisateur/lieu et participer aux verrous de modération. Le prix à payer est de gérer le schéma, les migrations et les accès concurrents. Les listes chargées intégralement en mémoire n'exploitent pas encore tout son potentiel de filtrage.

## Services externes : déléguer un problème précis
Cloudinary évite de servir toutes les images depuis le processus Java ; SendGrid prend en charge l'envoi de mails. Ils introduisent des erreurs et des délais indépendants de PostgreSQL. Le parcours doit rester compréhensible quand une écriture réussit mais qu'une notification échoue.

Sources : synthèse de F/package.json, App.tsx, context/, components/Map.* et B/pom.xml, config/, service/ et repository/.

:::page front-tree|04 / FRONTEND|Se repérer dans le projet
```text
OrvalMaps/
  index.ts                 point d'entree Expo
  App.tsx                  providers, navigation, authentification
  app.config.js            permissions et configuration native
  src/
    screens/               ecrans et orchestration des actions
    components/            elements reutilisables, carte, prix
    context/               session et langue partagees
    hooks/                 connexion et inscription
    api/                   requetes HTTP et erreurs
    services/              verification de version active
    types/                 contrats TypeScript
    i18n/                  catalogue de traductions
    config.ts              URL API et liens derives
  tests/                   tests Node avec dependances simulees
```

## Où faire une modification ?
Pour modifier la présentation d'une fiche, commencer par **MapScreen.tsx**. Pour changer l'envoi HTTP d'une suggestion, ouvrir **api/places.ts**. Pour comprendre la session, lire **AuthContext.tsx**, puis **api/api.ts**. Pour les corrections de prix, la logique d'interface est isolée dans **PriceReporting.tsx**.

La séparation actuelle est utile mais incomplète : MapScreen rassemble recherche, localisation, formulaires, photos, visites et administration. C'est un écran orchestrateur assez volumineux. Avant d'ajouter une nouvelle responsabilité, envisager un composant ou un hook dédié avec un nom métier précis.

## Fichiers présents mais hors du parcours principal
**context/auth.ts** contient un ancien appel Axios vers le serveur local. **useApiBaseUrl.ts** tente une détection local/production, mais les écrans actifs utilisent API_BASE_URL directement. **UpdateChecker.tsx** et **api/version.ts** appartiennent à un ancien contrôle de version ; App.tsx utilise services/appVersionService.ts.

> Réflexe : vérifier les imports avant de modifier un fichier au nom prometteur. Un fichier inutilisé peut compiler sans jamais être exécuté.

Sources : F/index.ts, App.tsx, src/ et recherche des imports dans les sources applicatives.

:::page react|05 / BASES REACT|Lire un composant sans se perdre
Un composant React est une fonction qui décrit l'interface à afficher. En React Native, **View** organise la mise en page, **Text** affiche du texte, **TextInput** reçoit une saisie et **TouchableOpacity** déclenche une action. Le JSX ressemble à du HTML, mais ces éléments ne sont pas des balises de navigateur.

## Props, état, événement
Une **prop** est une donnée ou une fonction fournie par le parent. Un **state** mémorise une information propre au composant. Un gestionnaire d'événement transforme une action utilisateur en changement d'état ou en requête.

```tsx
// Exemple pedagogique inspire de la selection d'un lieu
const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);

<Map places={places} onMarkerPress={setSelectedPlace} />
{selectedPlace && <Text>{selectedPlace.name}</Text>}
```

Le marqueur ne modifie pas directement le panneau. Il appelle la fonction reçue. Le parent mémorise le lieu sélectionné, puis React recalcule le rendu. C'est un **flux de données descendant** avec des événements remontant par des callbacks.

**Place | null** signifie qu'un lieu peut être présent ou absent. **price?: number** signifie que la propriété est optionnelle. Cette distinction évite de traiter une absence comme zéro. Dans le JSX, le test price != null accepte aussi 0, contrairement à un simple test de vérité.

## Les types ne contrôlent pas le réseau
TypeScript détecte beaucoup d'erreurs de programmation avant l'exécution. Il ne garantit pas que le JSON reçu d'un serveur correspond réellement à une interface. Un cast TypeScript n'est pas une validation. appVersionService.ts vérifie certains champs à l'exécution ; plusieurs autres modules renvoient directement response.json().

> Mini-exercice : pourquoi setSelectedPlace(null) ferme-t-il la fiche sans supprimer le lieu ? Parce qu'il modifie uniquement l'état d'affichage ; aucune requête DELETE n'est envoyée.

Sources : F/src/screens/MapScreen.tsx, src/components/Map.native.tsx, src/types/Place.ts, src/services/appVersionService.ts. D1 pour les bases React.

:::page hooks|06 / ÉTAT ET ASYNCHRONE|Comprendre les hooks et les courses
**useState** mémorise une valeur qui influence le rendu. **useRef** conserve une valeur mutable entre les rendus sans provoquer de nouveau rendu. **useEffect** synchronise le composant avec un système extérieur : chargement réseau, abonnement à un événement ou stockage local.

Dans MapScreen, un effet recharge les lieux lorsque le nom d'utilisateur, le filtre ou le compteur de nouvelle tentative change. Son nettoyage passe active à false : si une ancienne réponse arrive après un changement de filtre, elle ne doit plus remplacer les données actuelles. Cela ignore la réponse ; cela n'annule pas physiquement la requête HTTP.

```tsx
// Exemple pedagogique du principe utilise
useEffect(() => {
  let active = true;
  fetchPlaces(API_BASE_URL, selectedFilterType).then(result => {
    if (active) setPlaces(result);
  });
  return () => { active = false; };
}, [selectedFilterType]);
```

## Pourquoi un ref en plus d'un bouton désactivé ?
Après setBusy(true), le prochain rendu n'est pas immédiat. Deux pressions très rapprochées pourraient entrer dans le même gestionnaire. Un ref comme sending.current ou processingRequest.current se met à jour immédiatement et protège le début de l'opération. Le state busy reste nécessaire pour montrer le chargement à l'écran.

## Les collections doivent être remplacées
AuthContext emploie un Set d'identifiants visités. Il crée un nouveau Set avant d'ajouter ou de retirer un élément. Modifier le même objet sans changer sa référence peut empêcher un rendu attendu et rendre le suivi des changements difficile.

**sessionVersion** protège une autre course : une réponse liée à une ancienne session ne doit pas repeupler les visites après une déconnexion. Ce mécanisme local complète les droits serveur ; il ne les remplace pas.

> Question utile pendant une revue : « Que se passe-t-il si l'utilisateur ferme l'écran, change de filtre ou se déconnecte pendant cette requête ? »

Sources : F/src/screens/MapScreen.tsx, src/context/AuthContext.tsx, src/components/PriceReporting.tsx.

:::page demarrage|07 / DÉMARRAGE|Du lancement aux trois onglets
index.ts appelle registerRootComponent(App). App installe ensuite trois couches : SafeAreaProvider, LanguageProvider et AuthProvider. AppContent ne peut utiliser correctement useLanguage et useAuth que parce qu'il se trouve sous ces providers.

```text
App
  SafeAreaProvider
    LanguageProvider
      AuthProvider
        AppContent
          NavigationContainer
            Carte / Passeport / Parametres
          Modal de connexion
          Modal de mise a jour obligatoire
```

**LanguageProvider** lit la langue enregistrée avant d'afficher ses enfants. **AuthProvider** restaure le JWT local et détermine si la session est encore utilisable. **AppContent** affiche un indicateur pendant ce chargement, puis les onglets et les fenêtres nécessaires.

## Navigation et authentification sont deux mécanismes distincts
Les onglets sont gérés par React Navigation. La connexion, l'inscription et le mot de passe oublié sont des écrans alternés dans une Modal à partir d'un authMode. Ce n'est pas une pile complète de routes d'authentification.

Après suppression de compte, navigationVersion change. Il devient la key du NavigationContainer, ce qui provoque une recréation de cette partie de l'arbre. Cela aide à effacer l'état de navigation lié au compte supprimé.

## Les liens de réinitialisation
AppContent écoute les liens reçus et l'URL initiale. Un chemin reset-password contenant token ouvre ResetPasswordScreen. Sur le web, il existe un rendu dédié de succès. Le schéma orvalmaps est déclaré dans app.config.js ; la route HTTPS et la configuration d'hébergement nécessaires à son ouverture ne sont pas entièrement décrites par ces sources.

> À vérifier sur appareil : démarrage à froid avec un lien, application déjà ouverte et passage du navigateur vers le mobile. Le simple parsing d'une URL ne prouve pas que les liens universels sont configurés.

Sources : F/index.ts, App.tsx, app.config.js, src/context/LanguageContext.tsx et AuthContext.tsx.

:::page auth-front|08 / SESSION FRONTEND|Le parcours de connexion
LoginScreen nettoie l'identifiant, contrôle la présence des champs et appelle useLoginUser. Le hook envoie un POST /api/auth/login avec **login** et **password**. Le login peut être un nom d'utilisateur ou une adresse mail. La réponse attendue contient token.

:::diagram login

AuthContext.login décode le JWT, vérifie son expiration, le stocke sous jwtToken dans AsyncStorage et ferme la fenêtre de connexion. Il charge ensuite les identifiants des lieux visités. Le décodage côté client permet d'afficher une session ; seule la vérification cryptographique au serveur donne une preuve d'authenticité.

## Quand une session expire
authenticatedFetch ajoute Authorization: Bearer au besoin. Sur HTTP 401, il appelle le gestionnaire enregistré par AuthProvider. Celui-ci efface la session et ouvre la connexion requise. Les appels publics de login utilisent fetch directement : un mauvais mot de passe ne doit pas être traité comme l'expiration d'une session déjà ouverte.

## Écart à connaître dans le contrat
L'interface User du frontend attend **username**. JwtUtil met le nom d'utilisateur dans **sub** et ajoute **roles**, mais ne crée pas de claim username dans le code observé. Le typage ne remplit pas ce champ à l'exécution. Cela peut affecter l'affichage du nom et les contrôles visuels de propriété. Une correction possible serait de normaliser username depuis sub lors du décodage, ou de définir un DTO de session explicite.

> AsyncStorage n'est pas un coffre sécurisé. Un stockage adapté aux secrets du système mobile est une piste d'amélioration ; le code actuel n'utilise pas SecureStore.

Sources : F/src/screens/LoginScreen.tsx, src/hooks/useLoginUser.ts, src/context/AuthContext.tsx, src/api/api.ts ; B/security/JwtUtil.java.

:::page api-front|09 / CLIENT HTTP|Cache, erreurs et rafraîchissement
Le module api/api.ts centralise les appels authentifiés. Il construit l'URL avec API_BASE_URL, ajoute le JWT et transforme certains statuts en exceptions. Les modules métier gardent la responsabilité de comprendre leur route, leurs paramètres et les erreurs spécifiques.

## JSON et multipart
authenticatedFetch ajoute Content-Type: application/json. authenticatedFetchMultipart n'impose pas ce header : le moteur réseau doit produire la frontière multipart du formulaire. Réutiliser le wrapper JSON pour une photo casserait souvent l'upload.

## Cache des lieux
fetchPlaces consulte AsyncStorage pour une liste sans filtre, avec une durée de cinq minutes. Il ignore un cache illisible. Il récupère les pages, déduplique par id et n'enregistre que la liste complète. Les résultats filtrés ne sont pas stockés dans ce cache global.

Le backend actuel renvoie tous les résultats filtrés dans une Page non paginée. Le client supporte aussi une API paginée : il continue selon last, totalPages ou une page vide. Ce décalage est compatible aujourd'hui, mais ne constitue pas une pagination efficace côté serveur.

## Une mutation et sa conséquence visuelle
Après une modification de lieu ou une validation de prix, il faut invalider le cache, relire les lieux et mettre à jour la fiche sélectionnée. « Requête réussie » et « nouvel affichage chargé » sont deux résultats différents : les interfaces de modération les distinguent pour ne pas prétendre que la décision a échoué lorsqu'elle a déjà été enregistrée.

| Statut | Sens à vérifier dans ce projet |
| 400 / 422 | Entrée invalide |
| 401 | Connexion manquante ou expirée |
| 403 | Opération interdite ; parfois mot de passe incorrect |
| 404 | Ressource ou route absente |
| 409 | Doublon ou conflit métier |
| 429 / 5xx | Limitation ou indisponibilité du service |

> Le paramètre baseUrl de plusieurs fonctions métier est hérité d'une ancienne API ; authenticatedFetch utilise la constante globale. Modifier seulement l'argument ne redirige donc pas ces appels.

Sources : F/src/api/api.ts, places.ts, errors.ts, priceReports.ts et src/config.ts.

:::page carte|10 / CARTE ET GPS|Lire MapScreen par responsabilités
MapScreen charge les lieux, obtient une région, affiche les filtres, gère la sélection et ouvre les formulaires. Le composant Map reçoit les données et les callbacks nécessaires au rendu cartographique. Le panneau de fiche est animé ; sélectionner un marqueur le fait apparaître, toucher la carte le referme.

## Localiser n'est pas rechercher
Au démarrage mobile, l'écran demande l'autorisation de localisation, essaie la dernière position connue puis une position courante. En cas d'échec ou de refus, il utilise une région par défaut autour d'Orval. La recherche d'une ville appelle Location.geocodeAsync pour convertir un texte en coordonnées. Une visite déclenche une nouvelle lecture GPS.

Sur le web, Map.web.tsx affiche un message : la carte interactive est réservée au mobile. Metro choisit le fichier .native.tsx ou .web.tsx. Map.tsx aide TypeScript à trouver les types ; ce fichier n'implémente pas une troisième carte autonome.

## Un exemple de problème natif réel
Sur iOS, un tap sur un marqueur peut aussi déclencher un événement de carte. Si on ferme la fiche immédiatement sur cet événement, la sélection semble ne pas fonctionner. Map.native mémorise le dernier tap de marqueur, ignore une fenêtre de 400 ms et retarde la fermeture de 250 ms pour laisser un événement de sélection l'annuler. Le timer est nettoyé au démontage.

## Limites à garder en tête
Les couleurs des marqueurs dépendent du Set des visites, pas du prix. Le bouton d'itinéraire construit un lien Apple Maps ou Google Navigation selon la plateforme. Une permission accordée ne garantit ni une position immédiate ni une précision parfaite.

> Diagnostic conseillé : distinguer « la carte ne s'affiche pas », « les lieux ne chargent pas », « le GPS échoue » et « la fiche se ferme ». Ces symptômes passent par des couches différentes.

Sources : F/src/screens/MapScreen.tsx, src/components/Map.native.tsx, Map.web.tsx et tests/map-interactions.test.cjs.

:::page suggestion|11 / CONTRIBUTIONS|Suggérer un lieu et une photo
Un visiteur qui tente de suggérer un lieu est invité à se connecter. L'utilisateur connecté fournit un nom, une ville, un type, un prix éventuel et une photo. La position courante est utilisée pour la proposition ; l'interface demande donc d'être sur place.

## Le parcours effectif
1. handleSuggestPress récupère le GPS et initialise editingPlace.
2. ImagePicker ouvre la photothèque après autorisation. pendingImageUri conserve la photo choisie tant qu'elle n'est pas confirmée.
3. La confirmation de photo met à jour le brouillon. L'envoi du formulaire reste bloqué tant que la confirmation n'est pas terminée.
4. Si une image locale doit être envoyée, le client l'upload vers /api/place-requests/upload-image, récupère son URL, puis envoie la suggestion JSON.
5. PlaceRequestService contrôle les doublons, enregistre PENDING et appelle EmailService pour notifier l'administration.
6. Un administrateur valide ou refuse. La validation crée le Place, une visite pour l'auteur et une notification mail.

## La détection de doublons
Le serveur normalise le nom : suppression d'accents, passage en minuscules et nettoyage des caractères. Il compare ensuite les coordonnées avec une distance de 100 mètres. Il examine les lieux publiés et les suggestions en attente ; il recontrôle les lieux publiés lors de la validation.

Cela réduit les erreurs usuelles, mais ce contrôle par lecture puis écriture n'est pas à lui seul une garantie contre deux créations concurrentes. Il ne faut pas le présenter comme une contrainte unique en base.

## Deux points de vigilance
Le formulaire comporte description, mais les modèles Java de lieu et de suggestion étudiés ne portent pas ce champ. Sa présence à l'écran ne prouve donc pas sa persistance. L'upload et la suggestion sont deux opérations : si la seconde échoue, une image peut rester hébergée sans lieu associé.

> Ne pas réutiliser la proposition de nouveau lieu pour corriger un prix : le contrôle de doublons et l'effet sur les visites seraient inadaptés.

Sources : F/src/screens/MapScreen.tsx, src/api/places.ts ; B/service/PlaceRequestService.java, model/PlaceRequestDTO.java et Place.java.

:::page back-tree|12 / BACKEND|Les couches Spring Boot
```text
src/main/java/com/orvalmap/
  OrvalMapApplication.java  demarrage Spring Boot
  controller/              routes HTTP et reponses
  service/                 regles metier et orchestration
  repository/              acces aux donnees JPA
  model/                   entites, enums et plusieurs DTO
  dto/                     autre emplacement de DTO
  security/                JWT et identite Spring Security
  config/                  securite, CORS, Cloudinary
  advice/                  transformation d'erreurs
  exception/               exception metier et ancien fichier
  utils/                   calcul de distance
src/main/resources/        profils et pages statiques
src/test/java/             tests Java
```

## Le trajet d'une requête
Le **contrôleur** extrait l'URL, le corps et l'identité. Le **service** décide si l'action est autorisée métier et quelles écritures effectuer. Le **repository** traduit l'accès aux entités en opérations de base. Un **DTO** définit les informations reçues ou renvoyées par HTTP.

Spring crée les objets et leur fournit leurs dépendances : c'est l'**injection de dépendances**. Un service reçoit un repository au constructeur ; il ne construit pas lui-même une connexion SQL. @RequiredArgsConstructor de Lombok génère ce constructeur pour les champs final.

## L'architecture réelle n'est pas parfaitement uniforme
AuthController utilise directement les repositories et plusieurs réponses exposent des entités JPA. Les DTO sont répartis entre model, dto et des classes internes aux contrôleurs. Ce n'est pas une architecture hexagonale complète : les services dépendent des types Spring et JPA.

**Interprétation :** cette organisation réduit le nombre de couches à maintenir pour une petite application. En contrepartie, la discipline de séparation repose sur les développeurs. Il est utile de suivre la couche service pour les nouvelles règles plutôt que d'épaissir les contrôleurs.

Sources : B/src/main/java/com/orvalmap/ et B/pom.xml.

:::page java|13 / BASES JAVA ET SPRING|Décoder les annotations
| Annotation / construction | Ce qu'elle signifie dans ce code |
| @RestController | Objet dont les méthodes exposent des réponses HTTP sérialisées |
| @RequestMapping, @GetMapping, @PostMapping | Correspondance entre URL, verbe HTTP et méthode Java |
| @RequestBody, @PathVariable | Valeur issue du JSON ou d'un segment d'URL |
| @Valid | Déclenche la validation de l'objet reçu lorsqu'elle est intégrée à ce point d'entrée |
| @NotBlank, @NotNull, @Digits | Contraintes de contenu, présence ou précision |
| @Service | Composant Spring représentant une responsabilité métier |
| @Transactional | Frontière d'une transaction gérée par Spring |
| @Entity, @Id | Objet persistant et identifiant de ligne |
| @ManyToOne, @OneToMany | Relations entre entités |
| @PreAuthorize | Expression de contrôle d'accès avant l'appel |
| @Data, @Builder | Code standard généré par Lombok |
| record | Petit type Java de données, utilisé pour certaines requêtes et réponses |

## Exemple pédagogique
```java
@PostMapping("/{id}/validate")
@PreAuthorize("hasAnyAuthority('ADMIN', 'ROLE_ADMIN')")
public ResponseEntity<Void> approve(@PathVariable Long id) {
    service.decide(id, true);
    return ResponseEntity.noContent().build();
}
```

L'URL donne l'identifiant, la sécurité contrôle l'admin, le service exécute la règle et HTTP 204 annonce une réussite sans corps. Le contrôleur ne calcule pas le nouveau prix et ne choisit pas sa date.

Une annotation n'est pas une formule magique : les contraintes d'un DTO de register ne sont pas forcément appliquées si @Valid manque sur son argument. Les transactions et la sécurité par méthode passent généralement par des proxies Spring ; appeler une méthode sur un objet créé manuellement dans un test ne teste pas automatiquement ces mécanismes.

Sources : B/controller/PriceReportController.java, AuthController.java, service/PriceReportService.java ; D3 et D4.

:::page donnees|14 / MODÈLE DE DONNÉES|Qui est relié à quoi ?
:::diagram entities
**User** stocke identité, mot de passe haché et données de réinitialisation. Ses rôles passent par user_roles. **Place** stocke les coordonnées, le prix, sa date, la photo, le type et éventuellement un propriétaire. **PlaceVisit** relie un utilisateur à un lieu avec visitedAt ; une contrainte unique empêche deux lignes pour le même couple.

**PlaceRequest** possède sa propre copie des informations proposées, un auteur nullable et un statut PENDING, APPROVED ou REJECTED. Cette copie permet de conserver la proposition après publication. La suppression du compte anonymise l'auteur de ces propositions.

**PriceReport** stocke des identifiants scalaires de lieu et de demandeur, les informations du lieu au moment de l'envoi, l'ancien prix, l'ancienne date, le prix proposé et la date de création. Ces identifiants ne sont pas des relations JPA : il n'y a donc pas de cascade automatique vers eux.

## Entité, DTO et type TypeScript
Ces trois représentations répondent à trois usages. L'entité décrit la persistance, le DTO contrôle le contrat réseau et l'interface TypeScript aide le client. Leurs champs ne sont pas nécessairement identiques. Par exemple, PlaceDTO ne renvoie pas ownerUsername ni description dans l'état étudié, même si le frontend les prévoit.

> À surveiller : PriceReport.requesterId reste actuellement présent après suppression du compte ; AccountService ne traite pas cette table. L'absence de clé étrangère évite un blocage, mais ne constitue pas une stratégie d'anonymisation.

Sources : B/model/User.java, Place.java, PlaceVisit.java, PlaceRequest.java, PriceReport.java, PlaceDTO.java ; F/src/types/Place.ts.

:::page routes1|15 / CONTRAT HTTP|Les routes des lieux et des comptes
Les chemins ci-dessous sont relatifs à API_BASE_URL. Le contrat décrit les contrôleurs locaux ; la présence de ces routes sur le serveur déployé doit être vérifiée séparément.

| Méthode et route | Entrée / résultat | Accès |
| POST /api/auth/register | username, email, password -> token | Public |
| POST /api/auth/login | login, password -> token | Public |
| POST /api/auth/forgot-password | email -> réponse sans données métier | Public |
| POST /api/auth/reset-password | token, newPassword | Public |
| DELETE /api/account | password -> 204 | Connecté, mot de passe vérifié |
| GET /api/places | filtres -> Page de PlaceDTO | Public |
| GET /api/places/{id} | PlaceDTO ou 404 | Public |
| POST /api/places | PlaceCreationDTO -> lieu | ROLE_ADMIN |
| PUT /api/places/{id} | informations du lieu -> lieu | Admin ou propriétaire autorisé |
| DELETE /api/places/{id} | 204 | ROLE_ADMIN |
| POST /api/places/{id}/upload-image | multipart file -> URL | Admin ou propriétaire autorisé |
| POST /api/places/{placeId}/visit | lat, lng -> visite | Connecté |
| DELETE /api/places/{placeId}/visit | 204 | Connecté |

## Lire un exemple de réponse
```json
{
  "content": [{
    "id": 12, "name": "Cafe exemple", "city": "Florenville",
    "lat": 49.70, "lng": 5.31, "price": 5.50,
    "priceUpdatedAt": "2026-09-01T10:00:00Z",
    "placeType": "BAR", "hasUserVerified": false
  }],
  "last": true, "totalPages": 1
}
```

Exemple pédagogique, pas une réponse capturée en production. hasUserVerified est alimenté depuis les visites ; le nom historique ne doit pas être interprété comme une validation du prix.

Sources : B/controller/AuthController.java, AccountController.java, PlaceController.java et VisitController.java ; B/service/PlaceService.java.

:::page routes2|16 / CONTRAT HTTP|Modération, passeport et version
| Méthode et route | Rôle | Accès |
| POST /api/place-requests | Proposer un nouveau lieu | Connecté |
| POST /api/place-requests/upload-image | Héberger sa photo | Connecté |
| GET /api/place-requests/pending | Lister les suggestions en attente | ADMIN ou ROLE_ADMIN |
| POST /api/place-requests/{id}/validate | Publier la proposition | ADMIN ou ROLE_ADMIN |
| POST /api/place-requests/{id}/reject | Refuser la proposition | ADMIN ou ROLE_ADMIN |
| POST /api/price-reports | Envoyer placeId et proposedPrice | Connecté |
| GET /api/price-reports/pending | Lire les prix à vérifier | ADMIN ou ROLE_ADMIN |
| POST /api/price-reports/{id}/validate | Appliquer la correction | ADMIN ou ROLE_ADMIN |
| POST /api/price-reports/{id}/reject | Refuser sans changer le lieu | ADMIN ou ROLE_ADMIN |
| GET /api/users/me/passport | Statistiques, badges, objectif | Connecté |
| GET /api/users/me/visits | Liste des lieux visités | Connecté |
| GET /api/app/version | Versions Android et lien du store | Public |

## Exemple de proposition de prix
```http
POST /api/price-reports
Authorization: Bearer <jeton de test>
Content-Type: application/json

{"placeId":12,"proposedPrice":6.50}
```

Le client ne peut pas choisir requesterId, status ou createdAt : le serveur les déduit. Les décisions de prix répondent 204 ; la proposition répond 201. Il ne faut pas tenter de lire un JSON sur une réponse vide.

Les routes /privacy.html, /terms.html et /support.html servent des documents statiques. Swagger et les descriptions OpenAPI sont autorisés par la configuration de sécurité dans le profil dev. Le vieux chemin /api/version encore cité par certains fichiers frontend n'est pas la route de version active.

> Une interface TypeScript peut rester compatible avec un champ JSON supplémentaire. Supprimer ou renommer un champ déjà utilisé par une ancienne application mobile peut en revanche casser celle-ci pendant longtemps.

Sources : B/controller/PlaceRequestController.java, PriceReportController.java, PassportController.java, AppVersionController.java et config/SecurityConfig.java.

:::page securite|17 / SÉCURITÉ|Authentifier puis autoriser
**Authentifier**, c'est savoir qui appelle. **Autoriser**, c'est décider ce que cette personne peut faire. Dans ce projet, Spring Security réalise les deux, avec des mots de passe hachés en BCrypt et des JWT signés en HS256.

## Ce que fait le serveur à la connexion
AuthenticationManager confie l'identifiant à UserDetailsServiceImpl. Celui-ci cherche d'abord un username, puis un email. Le mot de passe fourni est comparé au hachage enregistré. JwtUtil crée ensuite un token avec sub, roles, issuedAt et une expiration de 24 heures.

## Ce que fait le serveur sur les appels suivants
JwtAuthFilter lit Authorization, extrait le sujet, recharge l'utilisateur et contrôle le token. S'il est valide, il remplit le SecurityContext avec l'identité et les autorités de l'utilisateur rechargé. Un JWT signé ne remplace donc pas ici toute lecture de base.

SecurityConfig fonctionne sans session HTTP serveur : SessionCreationPolicy.STATELESS. Les routes publiques sont explicitement autorisées ; les autres nécessitent une authentification. Les annotations @PreAuthorize restreignent ensuite les actions sensibles. Pour un propriétaire, isOwner vérifie la relation réelle en base.

## Ce qui n'est pas implémenté
Il n'y a pas de refresh token ni de liste de révocation des JWT dans ces sources. Changer le mot de passe ne révoque pas explicitement les tokens déjà émis. Supprimer le compte empêche normalement son rechargement par le filtre. Le décodage du token sur le téléphone n'est jamais une vérification suffisante.

La protection CSRF est désactivée dans cette configuration à jeton Bearer. CORS concerne les navigateurs ; il ne protège pas une API contre un client mobile ou un script malveillant. Deux configurations CORS coexistent, avec des règles différentes : elles doivent être clarifiées avant d'en déduire une politique stricte.

> Bonne pratique de revue : tester la route avec un utilisateur ordinaire, pas seulement vérifier que son bouton admin est caché.

Sources : B/config/SecurityConfig.java, WebConfig.java, security/JwtAuthFilter.java, JwtUtil.java et UserDetailsServiceImpl.java ; D4.

:::page patterns|18 / PATTERNS|Les techniques réutilisées dans le code
| Pattern | Exemple concret | Bénéfice et limite |
| Couches contrôleur / service / repository | PriceReport et lieux | Isole la règle métier ; séparation encore inégale |
| Injection par constructeur | Services à champs final | Dépendances explicites, tests avec mocks |
| DTO | PriceReportController.Pending | Évite d'exposer toute l'entité ; pas généralisé |
| Repository | JpaRepository et méthodes dérivées | Réduit le SQL manuel ; peut masquer des requêtes coûteuses |
| Composition React | MapScreen + Map + PriceReporting | Découpe l'interface ; éviter un écran géant |
| Context + hook | useAuth, useLanguage | Partage ciblé de l'état sans passage de props partout |
| États de workflow | PENDING -> APPROVED ou REJECTED | Sépare proposition et publication |
| Cache avec expiration | Liste des lieux, cinq minutes | Réduit les appels ; invalidation à gérer |
| Garde contre les doubles clics | Ref processing / sending | Évite deux départs locaux ; ne remplace pas le serveur |
| Verrou pessimiste | findLockedById pour les prix | Sérialise les décisions concurrentes sur une ligne |

## Une transaction n'est pas un simple try/catch
@Transactional regroupe les opérations de base : une exception non contrôlée provoque normalement leur annulation. Dans une validation de prix, la mise à jour du Place et le changement de statut du PriceReport appartiennent à la même transaction.

Les appels extérieurs ne suivent pas ce mécanisme : une image déjà envoyée à Cloudinary ou un mail déjà accepté par SendGrid ne « revient pas en arrière » avec PostgreSQL. Pour une fiabilité supérieure, une amélioration possible est d'enregistrer une tâche à envoyer après validation de la transaction, avec reprise sur erreur. Ce mécanisme n'existe pas actuellement.

## Idempotence et conflit
Une action idempotente peut être répétée sans multiplier son effet. Retirer une visite absente est sans effet supplémentaire. Valider deux fois le même prix renvoie un conflit au second appel : c'est une protection contre la répétition, pas la promesse de renvoyer deux fois le même succès.

Sources : B/service/PriceReportService.java, VisitService.java, PlaceRequestService.java ; F/src/api/places.ts et src/context/.

:::page visites|19 / VISITES ET PASSEPORT|Du GPS aux badges
Lorsqu'un utilisateur touche « Je l'ai visité », le frontend récupère sa position et envoie lat et lng. VisitService charge l'utilisateur et le lieu, calcule la distance avec GeoUtils, puis accepte la visite si elle ne dépasse pas **0,2 km**, soit 200 mètres.

GeoUtils emploie la formule de Haversine, qui approxime la distance entre deux points sur une sphère. La règle de proximité est côté serveur ; les coordonnées restent fournies par le client. C'est une vérification de cohérence, pas une garantie contre une position falsifiée.

## Persistance et affichage
PlaceVisit contient un couple utilisateur/lieu unique et une date. Une nouvelle visite du même lieu met à jour la date au lieu d'ajouter volontairement une ligne. La contrainte SQL reste importante si deux requêtes arrivent en même temps.

Après succès, le frontend ajoute l'id au Set visitedPlaceIds, ce qui colore le marqueur. Le passeport, lui, est calculé par PassportService à partir de la base : nombres de lieux et villes, contributions approuvées/en attente/refusées, badges et prochain objectif.

| Famille | Seuils utilisés |
| Découverte | 1, 5, 10, 25 et 50 lieux |
| Contribution | 1 et 5 suggestions de lieux approuvées |

Les suggestions refusées sont affichées séparément et ne comptent pas dans le total positif approved + pending. L'objectif suivant est choisi parmi les badges non acquis selon le plus petit seuil numérique, même entre familles différentes.

## Deux cas à tester explicitement
Si tous les badges sont acquis, le backend renvoie nextGoal = null, alors que le frontend accède directement à nextGoal.target. Ce contrat doit être corrigé. De plus, ajouter ou retirer une visite modifie le Set mais n'incrémente pas passportRevision : un onglet passeport déjà monté peut garder ses anciennes statistiques.

> Exercice : expliquer pourquoi un marqueur vert et un compteur de passeport ancien peuvent coexister. Ils proviennent de deux états chargés et rafraîchis différemment.

Sources : B/service/VisitService.java, PassportService.java, utils/GeoUtils.java ; F/src/screens/PassportScreen.tsx et src/context/AuthContext.tsx.

:::page prix-parcours|20 / FIL ROUGE|Une correction de prix de bout en bout
La fonctionnalité de prix est un bon premier parcours à lire : son interface, son contrat et son service sont relativement isolés. Le prix affiché reste indicatif ; sa date n'est pas inventée si elle est inconnue.

:::diagram prices

## Les étapes à suivre dans l'éditeur
1. **MapScreen.openPriceReport** vérifie la session et mémorise le lieu à signaler.
2. **PriceReportModal** collecte le montant. parsePrice accepte une virgule ou un point, de 0,01 à 999,99 avec deux décimales au plus. Le prix doit différer du prix affiché.
3. **submitPriceReport** envoie uniquement placeId et proposedPrice.
4. **PriceReportController** applique validation et authentification. **PriceReportService.submit** charge le lieu avec verrou et contrôle les doublons du même auteur.
5. Le serveur mémorise ancien prix, ancienne date et createdAt ; le Place ne change pas.
6. **PriceReportQueue** charge la file PENDING dans l'onglet « Prix à vérifier » du panneau admin, puis appelle validate ou reject.
7. Après une validation, **refreshPrices** invalide le cache, recharge les lieux et synchronise la fiche ouverte.

Un prix proposé n'est pas un prix approuvé. Le message de succès à l'envoi indique une attente de validation. Le refus ne touche ni le prix ni sa date. Un visiteur doit se connecter pour proposer ; un compte connecté ordinaire ne peut pas lire la file admin.

> La file est persistante sur le serveur, mais elle n'est pas en temps réel : le composant charge les données et offre « Actualiser ». Il n'y a pas de WebSocket, de push ou de mail pour ces corrections.

Sources : F/src/components/PriceReporting.tsx, src/api/priceReports.ts, src/screens/MapScreen.tsx ; B/controller/PriceReportController.java et service/PriceReportService.java.

:::page prix-concurrence|21 / DATES ET CONCURRENCE|Ne pas rendre récent un vieux prix
La date priceUpdatedAt signifie ici quand le prix a été renseigné dans le parcours retenu. Lors d'une correction approuvée, elle prend **createdAt du signalement**, et non l'heure à laquelle l'admin appuie sur Valider. Une demande vieille de trois semaines reste donc datée de trois semaines.

## Exemple à deux administrateurs
Un signalement propose 6,50 € à partir de 5,00 €. Entre-temps, un autre traitement publie 7,00 €. Le premier signalement ne doit pas rétablir 6,50 € à partir d'un contexte devenu faux. decide verrouille le signalement puis le lieu, compare le prix **et sa date** avec les valeurs mémorisées, et renvoie 409 en cas d'écart.

Le verrou pessimiste bloque une autre transaction cherchant le même verrou jusqu'à la fin de celle en cours. Il protège mieux qu'un simple bouton désactivé, car deux téléphones ou deux admins n'ont pas le même état local. Les modifications directes via PlaceService.updatePlace prennent aussi le verrou du lieu.

| Événement | Date enregistrée |
| Création directe avec prix | Heure serveur de création |
| Suggestion de lieu avec prix puis validation | Date de renseignement dans la suggestion |
| Modification effective du prix | Heure serveur de modification |
| Modification du nom sans changement de prix | Date conservée |
| Correction de prix approuvée | Date d'envoi du signalement |
| Ancienne donnée sans date | null ; l'interface indique une date inconnue |

La date est un Instant côté Java pour ces champs. L'affichage de prix utilise actuellement le fuseau Europe/Brussels et le format jour/mois/année, même si la langue change. Les dates invalides ou futures ne sont pas présentées comme une date fiable par priceDate.

## Limites du premier système
Un signalement devenu obsolète reste en attente tant qu'il n'est pas refusé. Les ids scalaires peuvent référencer un lieu supprimé. Il n'y a ni pagination de la file, ni commentaire justificatif, ni photo de ticket, ni journal de l'admin ayant décidé. Ce sont des extensions possibles, pas des fonctionnalités déjà disponibles.

Sources : B/service/PriceReportService.java, PlaceService.java, PlaceRequestService.java et repository/PlaceRepository.java ; F/src/api/priceReports.ts.

:::page compte|22 / CYCLE DU COMPTE|Mot de passe et suppression
## Réinitialiser un mot de passe
ForgotPasswordScreen appelle l'API avec l'email. Le serveur génère un UUID, stocke ce token et une expiration à une heure, puis construit un lien HTTPS de réinitialisation. Le client traite un compte inconnu avec une confirmation neutre, mais le serveur répond encore différemment selon son existence : le masquage frontend ne supprime pas cette différence observable directement par HTTP.

ResetPasswordScreen contrôle la confirmation et une longueur minimale, puis envoie token et newPassword. Le backend vérifie l'expiration, hache le nouveau mot de passe et efface les champs de réinitialisation. Les règles de validation serveur méritent d'être renforcées : plusieurs DTO annotés n'ont pas @Valid sur le point d'entrée.

## Supprimer son compte
SettingsScreen demande une confirmation puis le mot de passe actuel. DELETE /api/account utilise l'identité authentifiée, pas un identifiant arbitraire envoyé par le client. AccountService vérifie BCrypt, supprime les visites, anonymise l'auteur des suggestions, retire les relations de propriété et supprime l'utilisateur dans une transaction.

Le frontend nettoie ensuite jwtToken et les caches de lieux, vide les visites, force une connexion et recrée la navigation. La préférence de langue est conservée. Si l'effacement local échoue après la suppression serveur, l'écran réessaie le nettoyage sans renvoyer inutilement le DELETE.

## Ce qu'une reprise doit contrôler
- Ne jamais journaliser le mot de passe saisi ni les tokens.
- Vérifier la politique de données pour les signalements de prix, qui ne sont pas encore anonymisés par AccountService.
- Prévoir le cas d'une suggestion dont l'auteur a été anonymisé avant validation : la création automatique d'une visite attend encore un utilisateur non nul.
- Tester les anciens JWT après changement de mot de passe et documenter la politique de révocation souhaitée.

> Une opération réussie au serveur peut échouer dans sa dernière étape locale. Le booléen accountDeleted évite de confondre ces deux situations.

Sources : F/src/screens/SettingsScreen.tsx, ForgotPasswordScreen.tsx, ResetPasswordScreen.tsx, src/api/auth.ts ; B/controller/AuthController.java, AccountController.java et service/AccountService.java.

:::page i18n|23 / LANGUES ET ERREURS|Écrire une interface cohérente
Le catalogue utilise les phrases françaises comme clés stables. Chaque entrée fournit ensuite les traductions anglaise, néerlandaise, italienne et allemande, dans cet ordre. LanguageProvider mémorise le code choisi dans AsyncStorage et expose t, translateText et errorMessage.

```tsx
// Exemple : garder la valeur variable hors de la cle
t('Prix renseigné le {date}', { date: '25/09/2026' });
```

Les paramètres remplacent des champs nommés comme {date}, {name} ou {count}. Éviter de construire une phrase avec plusieurs morceaux traduits : leur ordre n'est pas forcément identique selon la langue. Les tests vérifient la présence de quatre traductions et l'égalité des champs interpolés.

## Typage et valeurs du serveur
t reçoit une TranslationKey, ce qui aide à détecter une clé absente à la compilation. translateText permet aussi de traduire un texte reçu du backend, par exemple le nom d'un badge. Les noms non connus restent lisibles par repli sur le texte reçu.

## De l'erreur technique au message utile
HttpError porte un statut. getErrorMessage traduit les problèmes de connexion, l'expiration, les droits, la ressource absente et les indisponibilités. Le serveur peut renvoyer des détails internes : ils ne doivent pas tous être présentés tels quels à l'utilisateur. DuplicateSuggestionError est un cas particulier de message de doublon prévu pour l'affichage.

Les erreurs doivent aussi laisser une action possible : réessayer la liste, corriger la saisie ou se reconnecter. « Aucun résultat » n'est pas synonyme de « chargement impossible ». PriceReportQueue distingue les deux.

## Accessibilité et clavier
Les nouveaux contrôles utilisent des rôles et libellés accessibles. Les formulaires tiennent compte du clavier avec KeyboardAvoidingView et ScrollView. Cela ne remplace pas un essai avec grande police, lecteur d'écran et petit appareil. Les libellés traduits peuvent occuper plus de place que le français.

Sources : F/src/i18n/translations.ts, src/context/LanguageContext.tsx, src/api/errors.ts, src/components/PriceReporting.tsx et tests/i18n.test.cjs.

:::page local|24 / ENVIRONNEMENT LOCAL|Démarrer sans viser la production
Préparer Node/npm compatibles avec Expo SDK 54, un JDK **21**, les deux projets et une base PostgreSQL de développement. Le backend utilise le Maven Wrapper : une installation globale de Maven n'est pas indispensable. Les versions exactes de Node ne sont pas verrouillées dans les manifestes étudiés ; suivre la documentation Expo correspondante et vérifier le build local.

## Frontend
```powershell
# Depuis la racine OrvalMaps
npm ci
npm run typecheck
npm run start-dev
# Alternatives selon le parcours : npm run android / npm run web
```

Le mode web ne permet pas de valider la vraie carte native. Un build de développement est utile pour vérifier les permissions, le GPS, les modules natifs et les liens. Les sources Android/iOS générées ne doivent pas être confondues avec la configuration Expo de référence.

## Backend sur une base jetable
```powershell
# Depuis la racine orval-map ; adapter le chemin du JDK
$env:JAVA_HOME = '<dossier du JDK 21>'
$env:SPRING_PROFILES_ACTIVE = 'dev'
$env:SPRING_DATASOURCE_URL = 'jdbc:postgresql://localhost:5432/orval_dev'
$env:SPRING_DATASOURCE_USERNAME = '<utilisateur local>'
$env:SPRING_DATASOURCE_PASSWORD = '<mot de passe local>'
$env:SPRING_JPA_HIBERNATE_DDL_AUTO = 'update'
.\mvnw.cmd spring-boot:run
```

Il faut aussi renseigner les variables requises de JWT et des intégrations, ou remplacer les intégrations par des doubles locaux adaptés. Une valeur fictive ne rend pas un envoi de mail ou de photo fonctionnel.

> Danger concret : application-dev.yml utilise ddl-auto: create et DataLoader crée des données de démonstration. Ne jamais activer ce profil contre une base à conserver. Vérifier l'URL effective et utiliser une base dédiée avant le démarrage.

**Point clé :** F/src/config.ts pointe explicitement sur Railway. Pour tester localement, configurer une URL commune réellement utilisée par tous les appels. Sur un téléphone, localhost désigne le téléphone ; utiliser l'adresse réseau du PC ou un tunnel adapté. useApiBaseUrl n'est pas branché dans le parcours actif.

Sources : F/package.json, src/config.ts ; B/application-dev.yml, DataLoader.java, pom.xml. D2 et D3 pour compléter l'installation.

:::page configuration|25 / CONFIGURATION|Savoir ce qui vient de l'environnement
| Paramètre | Consommateur | Point d'attention |
| PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD | Configuration PostgreSQL | Valeurs de l'environnement serveur |
| JWT_SECRET | jwt.secret / JwtUtil | Secret Base64 adapté à HS256 ; aucune valeur réelle dans ce guide |
| CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | CloudinaryConfig | Variables lues directement par la classe |
| SENDGRID_API_KEY, SENDER_EMAIL | EmailService | Nécessaires à la résolution des propriétés et à l'envoi réel |
| ANDROID_LATEST_VERSION, ANDROID_MINIMUM_VERSION | AppVersionController via YAML | Cohérence avec les versions distribuées |
| ANDROID_STORE_URL | Réponse de version | Lien proposé pour mettre à jour |
| PORT | Serveur Spring | 8080 par défaut dans le YAML |
| GOOGLE_MAPS_API_KEY | app.config.js / build Android | Configuration de la carte mobile |

## Profils Spring
application.yml porte la configuration générale ; application-dev.yml et application-prod.yml la complètent selon le profil actif. Le profil n'est pas déduit du nom de dossier. Une variable d'environnement peut surcharger une propriété ; il faut contrôler les valeurs effectives lors du démarrage.

Les propriétés app.cloudinary.* présentes dans le YAML ne sont pas les expressions lues par CloudinaryConfig, qui vise directement CLOUDINARY_*. C'est un bon exemple de configuration qui semble correcte sans forcément être consommée à l'endroit attendu.

## Configuration mobile
app.config.js déclare le nom, les identifiants natifs, la version, les permissions et le schéma de liens. eas.json décrit les profils development, preview et production. Le profil production construit un Android App Bundle et auto-incrémente le numéro de build distant.

**Constaté :** une clé Google Maps est enregistrée dans eas.json, et des valeurs sensibles ou de démonstration existent dans certaines configurations. Les valeurs ne sont pas recopiées ici. Leur gestion et leurs restrictions sont à revoir avant de partager largement le dépôt. Une clé distribuée dans un binaire mobile doit notamment être restreinte à son usage attendu.

Sources : F/app.config.js, eas.json ; B/src/main/resources/application*.yml, config/CloudinaryConfig.java, security/JwtUtil.java, service/EmailService.java.

:::page livraison|26 / LIVRAISON|Deux applications à faire évoluer ensemble
Modifier du TypeScript et du Java sur disque ne suffit pas à livrer une fonctionnalité. Il faut rendre l'API compatible, déployer le serveur, vérifier son contrat puis distribuer le client mobile. L'URL du frontend cible Railway, mais les sources locales ne permettent pas de confirmer l'état du déploiement distant.

## Exemple : livrer les corrections de prix
1. Exécuter les tests de service et de droits ainsi que le contrôle TypeScript.
2. Prévoir la création de la table PriceReport et des colonnes de date sans inventer de date pour les données anciennes.
3. Déployer une version backend qui accepte les nouvelles routes et conserve les anciennes réponses utilisées par les anciens clients.
4. Tester avec des comptes de test : soumettre, voir la file admin, refuser et valider.
5. Distribuer un build mobile compatible, puis vérifier la date et la fiche après invalidation du cache.

Le projet utilise Hibernate ddl-auto: update en configuration générale/production. Cela peut faire évoluer le schéma au démarrage, mais il n'y a pas de migrations Flyway ou Liquibase versionnées dans le code observé. Pour des données durables, introduire des migrations contrôlées et une procédure de sauvegarde est une évolution recommandée.

## Les mises à jour Android
App.tsx appelle le service actif de version uniquement sur Android. L'API renvoie latestVersion, minimumVersion et playStoreUrl. Une version sous minimum affiche une fenêtre bloquante ; sous latest, elle propose une mise à jour facultative. Si le contrôle réseau échoue, le code journalise l'erreur et ne bloque pas automatiquement l'application.

L'application déclare 1.0.2 alors que le YAML serveur prévoit 1.1.0 par défaut pour latest et minimum. Les variables de production peuvent les remplacer : vérifier les valeurs réellement servies avant de conclure qu'un utilisateur sera bloqué.

> Ne pas publier une version minimale obligatoire tant que la version correspondante n'est pas disponible pour les utilisateurs concernés. La commande de build et la disponibilité en store sont deux étapes distinctes.

Sources : F/eas.json, app.config.js, App.tsx, src/services/appVersionService.ts ; B/controller/AppVersionController.java et application.yml.

:::page tests|27 / TESTS|Ce qui est vérifié et ce qui ne l'est pas
Le frontend utilise **node:test**, assert et la transpilation TypeScript dans des fichiers .cjs. Plusieurs tests remplacent React, le stockage ou le réseau par des doubles. Ils sont rapides et ciblés, mais ne démarrent ni iOS ni Android. Il n'y a pas de suite Detox ou Playwright de parcours mobile dans les sources étudiées.

```powershell
# Frontend
npm run typecheck
node --test tests/*.test.cjs
# Ciblage rapide
node --test tests/price-reports.test.cjs tests/i18n.test.cjs

# Backend, avec Java 21
.\mvnw.cmd test
# Ciblage des nouvelles regles et de leurs dependances
$tests = 'PriceReportServiceTest,PriceDateTest,PriceReportSecurityTest'
.\mvnw.cmd "-Dtest=$tests" test
```

## Les catégories de tests Java
Les tests de services utilisent JUnit, Mockito et AssertJ : les repositories sont simulés pour vérifier les décisions et les appels. Les tests Spring de contrôleur ou de repository demandent un contexte plus complet. PriceReportSecurityTest utilise un vrai proxy de sécurité par méthode : un mock de service seul ne suffirait pas à vérifier @PreAuthorize.

## État des vérifications observées pendant la session
TypeScript et les neuf tests frontend ciblant prix/traductions ont réussi. Les douze nouveaux tests Java prix/date/sécurité ont réussi, ainsi que les tests ciblés existants de PlaceService et PlaceRequestService. Ces résultats viennent de la préparation de la fonctionnalité, pas d'une recette en production.

Une exécution de la suite backend complète a échoué sur six erreurs de contexte. Les traces montrent notamment une ancienne classe compilée GlobalExceptionHandler en conflit et l'absence de base embarquée pour les tests JPA. Un clean peut supprimer la classe résiduelle, mais ne fournit pas la base de test manquante. Ne pas annoncer une suite entièrement verte.

> Une bonne assertion vérifie une règle : refuser ne change pas le prix ; un utilisateur normal ne peut pas valider ; une réponse tardive ne restaure pas une ancienne session. Tester uniquement la présence d'un bouton ne prouve pas cela.

Sources : F/tests/ ; B/src/test/java/ et résultats de tests de la session.

:::page diagnostic|28 / DIAGNOSTIC|Remonter du symptôme à la couche
| Symptôme | Vérifications dans l'ordre |
| Carte vide | Erreur de chargement, réponse GET /api/places, content, filtres, coordonnées, composant natif |
| Fiche qui disparaît au tap | Événements marker/map, plateforme iOS, timers de Map.native |
| Nom utilisateur absent | Claims du JWT, sub versus username, normalisation AuthContext |
| Connexion locale sans effet | API_BASE_URL réellement utilisée, adresse du téléphone, imports du hook |
| Nouveau prix absent | Validation admin, réponse 204, clearPlacesCache, refreshPrices, version backend |
| Erreur 409 sur un prix | Signalement déjà traité, prix/date modifiés, demande en attente du même auteur |
| Passeport ancien | Visites serveur, passportRevision, dépendances de l'effet de PassportScreen |
| Photo non enregistrée | Permission, URI confirmée, multipart, réponse Cloudinary, création du lieu |
| Backend ne compile pas | java -version, JAVA_HOME, JDK 21, annotation processing Lombok |
| Tests JPA en échec | Base de test disponible ; dépendance H2 commentée dans le pom |
| Mise à jour forcée inattendue | Version native, minimumVersion réellement servie, variables Android |

## Une méthode reproductible
Noter le comportement attendu et l'action exacte. Reproduire avec un compte et un lieu de test. Examiner le statut HTTP et le JSON sans copier les secrets dans les logs. Suivre la route jusqu'au service, puis la requête de repository. Réduire le cas à une assertion ou à une recette courte.

Pour un problème d'exécution Java, poser un breakpoint à l'entrée du service et inspecter l'identité, les valeurs et la branche prise. Un endpoint connu dans le code local peut être absent de la version déployée : comparer les versions avant d'accuser le réseau.

## Éviter les faux diagnostics
Un HTTP 204 ne contient pas de JSON. Un 401 n'est pas un 403. Une liste vide n'est pas un timeout. Un cache encore valide n'est pas une absence d'écriture en base. Une donnée reçue mais non affichée est différente d'une donnée absente de la réponse.

> Pour demander de l'aide : fournir plateforme, scénario, résultat attendu, statut HTTP et fonction concernée. Masquer tokens, mots de passe, adresses personnelles et coordonnées d'utilisateurs.

Sources : parcours croisés F/api, screens et components ; B/controller, service et security.

:::page dette-fonctionnelle|29 / POINTS À TRAITER|Les écarts fonctionnels à connaître
Cette page est un relevé de code, pas une liste de corrections déjà effectuées. L'intérêt pour un junior est de ne pas prendre chaque comportement existant pour une règle souhaitée.

| Écart constaté | Effet possible | Première piste |
| JWT sans username, frontend l'attend | Nom ou contrôles de propriété absents | Normaliser la session ou préciser le contrat |
| description absente du modèle Java | Remarques saisies non conservées | Ajouter le champ de bout en bout avec test |
| ownerUsername absent de PlaceDTO | Bouton propriétaire difficile à afficher | DTO explicite de propriétaire, sans exposer User |
| nextGoal nullable au serveur | Erreur quand tous les badges sont acquis | Type nullable et état « objectifs terminés » |
| Visite sans refreshPassport | Compteurs potentiellement anciens | Invalidation partagée ou rechargement au focus |
| Validation après anonymisation de l'auteur | Création de visite avec utilisateur absent | Conserver le lieu sans créer cette visite |
| Contrôle de doublons des lieux non verrouillé | Doublons possibles sous concurrence | Règle et verrou/contrainte adaptés |
| Ancien système de version encore présent | Modification au mauvais endroit | Nettoyage après vérification des usages |
| Paramètre baseUrl parfois ignoré | Test local dirigé vers le mauvais serveur | Une seule stratégie de configuration |

## Comment prioriser
Commencer par un défaut reproductible et son risque métier. Pour un champ non persisté, un test de lecture après écriture est plus utile qu'un simple contrôle de formulaire. Pour un crash rare, créer les données qui atteignent réellement la branche : tous les badges acquis, auteur supprimé, lieu supprimé.

Ne pas corriger tous les écarts dans une seule modification. Chaque changement doit avoir un contrat clair, une vérification ciblée et une explication de compatibilité. Un frontend plus strict peut révéler un ancien contrat serveur ; ce n'est pas nécessairement une régression du frontend.

> Le prochain atelier prend description comme exemple parce qu'il traverse toutes les couches. Le guide propose la démarche ; il ne prétend pas que le champ a déjà été ajouté au backend.

Sources : F/src/types/Place.ts, AuthContext.tsx, PassportScreen.tsx ; B/JwtUtil, PlaceDTO, Place, PlaceRequestDTO, PassportService et PlaceRequestService.

:::page dette-technique|30 / POINTS À TRAITER|Sécurité, données et montée en charge
## Protéger les données réellement présentes
L'ancien context/auth.ts journalise le mot de passe dans une fonction non branchée au parcours actif : supprimer ce comportement avant toute réutilisation. VisitService écrit coordonnées et identité dans les logs ; réduire ces données et définir leur conservation. Vérifier les secrets et valeurs de démonstration présents dans la configuration sans les republier.

Les contraintes de register/reset doivent être appliquées au serveur, pas seulement dans les écrans. L'envoi de mails HTML insère des valeurs utilisateur dans certains modèles : les échapper avant interpolation. Une confirmation neutre côté frontend ne masque pas les différences HTTP du endpoint forgot-password.

## Clarifier les contrats
Les réponses retournant directement Place ou PlaceRequest peuvent exposer davantage de relations que souhaité, notamment des informations du User lié. @JsonIgnore masque le mot de passe, mais ce n'est pas une politique complète de minimisation. Préférer des DTO de réponse explicites et des codes d'erreur métier stables plutôt que des textes variables.

## Préparer les volumes futurs
PlaceService charge tous les lieux puis filtre en mémoire. Les doublons de suggestions parcourent aussi des listes. La file de prix charge tous les PENDING. À petite échelle c'est simple ; avec davantage de données, déplacer filtrage et pagination vers les repositories, ajouter les index adaptés et mesurer les requêtes.

Place.price utilise Double alors que le prix proposé utilise BigDecimal. Une représentation décimale cohérente en base et en Java simplifierait les comparaisons monétaires. Le cache des lieux n'est pas indexé par compte ; des champs personnalisés comme hasUserVerified peuvent donc être anciens après un changement de session, même si la couleur actuelle utilise le Set séparé.

## Fiabilité et exploitation
Prévoir des migrations de schéma, un environnement de test indépendant, un traitement fiable des notifications et le nettoyage des images orphelines. EmailService journalise le statut SendGrid mais ne transforme pas tous les rejets du fournisseur en échec métier. Les mails envoyés dans une transaction ne sont pas annulables avec elle.

> Ces points sont des suites logiques du code observé. Aucun audit d'infrastructure Railway, de permissions Cloudinary ou de configuration réelle des stores n'a été effectué.

Sources : F/src/context/auth.ts, api/places.ts ; B/AuthController, EmailService, VisitService, PlaceService, PriceReport et configurations.

:::page atelier|31 / ATELIER GUIDÉ|Ajouter un champ de bout en bout
**Objectif pédagogique :** rendre persistantes les remarques déjà prévues dans le frontend. Avant de coder, définir le contrat : description est facultative, un texte vide est accepté, la longueur maximale est par exemple 1 000 caractères. Cette limite est une proposition à décider, pas une règle existante.

## Étape 1 - Faire circuler la donnée
Ajouter description à Place, PlaceRequest, PlaceCreationDTO, PlaceRequestDTO et PlaceDTO. Une colonne textuelle nullable permet aux anciennes lignes de rester valides. Dans un projet doté de migrations, créer la migration correspondante. Reporter la valeur dans addPlace, updatePlace, createRequest, validateRequest et convertToDto.

```java
// Exemple propose pour un DTO, a adapter au contrat retenu
@Size(max = 1000)
private String description;

// Exemple propose dans le mapping de sortie
dto.setDescription(place.getDescription());
```

## Étape 2 - Ne pas oublier les contrôles
Vérifier que @Valid est réellement présent sur les requêtes concernées. Définir la différence entre « champ absent » et « effacer la description ». La route actuelle de mise à jour utilise PUT avec un objet complet : envoyer seulement description pourrait écraser d'autres champs ou échouer à la validation.

## Étape 3 - Relier l'interface existante
Le frontend possède déjà description dans Place et dans le formulaire. Vérifier qu'elle part dans le JSON, revient à la lecture, puis est affichée après fermeture et réouverture de l'application. Invalider le cache après modification. Ajouter les traductions de tout nouveau message de validation.

## Étape 4 - Prouver la persistance
Tester création, suggestion puis approbation, modification, effacement et limite de longueur. Ajouter un contrôle de lecture après écriture au niveau repository/API dès qu'une base de test existe. Un test qui vérifie uniquement setDescription sur un mock ne prouve pas que la colonne est correctement créée.

> Critère de réussite : une remarque saisie par un utilisateur autorisé est encore visible après une nouvelle lecture serveur. Les anciens clients continuent de fonctionner avec ce champ facultatif supplémentaire.

Sources : F/src/screens/MapScreen.tsx et src/types/Place.ts ; B/model/Place*.java, service/PlaceService.java et PlaceRequestService.java.

:::page atelier-tests|32 / ATELIER GUIDÉ|Écrire un test qui protège une règle
Prendre une règle courte : « refuser un prix ne modifie pas le lieu ». Elle a une entrée, une action et un résultat observable. C'est plus précis que « la modération fonctionne ».

```java
// Extrait pedagogique inspire de PriceReportServiceTest
PriceReport report = report(); // statut PENDING
when(reports.findLockedById(7L)).thenReturn(Optional.of(report));

service.decide(7L, false);

assertThat(report.getStatus()).isEqualTo("REJECTED");
verifyNoInteractions(places);
```

**Arrange** prépare les données et les doubles. **Act** exécute l'opération. **Assert** vérifie l'effet métier. verifyNoInteractions(places) est utile ici : le refus ne devrait même pas toucher le lieu.

## Choisir le bon niveau
Un test unitaire du service contrôle la règle, mais pas les verrous réellement pris par PostgreSQL. Un test de sécurité avec proxy contrôle les annotations, mais pas toute la chaîne HTTP/JWT. Un test d'intégration sur une base dédiée contrôle mapping, contraintes et transaction. Une recette mobile contrôle clavier, permissions, navigation et rendu. Ces niveaux se complètent.

## Exercice proposé
Écrire un test pour « une modification du nom ne rafraîchit pas la date du prix ». Partir d'un lieu à 5 € daté du 1er septembre, changer seulement son nom et vérifier que la date ne change pas. Ajouter ensuite le cas où le prix devient 6 € et doit recevoir une nouvelle date. PriceDateTest offre déjà un exemple proche : l'étendre avec une date connue est un exercice de lecture.

## Une revue utile avant de livrer
- Le serveur décide-t-il de l'identité et des droits ?
- La requête peut-elle être reçue deux fois ?
- La réponse peut-elle arriver après fermeture de l'écran ?
- L'erreur peut-elle survenir après une écriture déjà réussie ?
- Le cache et les traductions sont-ils mis à jour ?
- Quel ancien client pourrait encore appeler cette route ?

Sources : B/src/test/java/com/orvalmap/service/PriceReportServiceTest.java, PriceDateTest.java et controller/PriceReportSecurityTest.java ; F/tests/price-reports.test.cjs.

:::page parcours-junior|33 / PREMIÈRE SEMAINE|Un parcours de prise en main
| Séance | Travail | Résultat attendu |
| 1 - Se repérer | Lire les deux arbres, lancer TypeScript et les tests unitaires ciblés | Expliquer où se trouvent UI, API, règle et stockage |
| 2 - Suivre une lecture | Tracer GET /api/places jusqu'à un marqueur | Dessiner le parcours et expliquer le cache |
| 3 - Suivre une écriture | Étudier une correction de prix et son refus | Identifier authentification, transaction et statut |
| 4 - Modifier petit | Réaliser un exercice isolé sur une branche | Test démontrant le comportement attendu |
| 5 - Faire relire | Montrer changement, test et recette à un collègue | Expliquer limites, compatibilité et livraison |

## Questions de compréhension
**1. Pourquoi cacher le bouton admin ne suffit-il pas ?** Parce que l'API peut être appelée directement ; les droits doivent être imposés au serveur.

**2. Pourquoi ne pas utiliser la date de dernière visite pour dater le prix ?** Une visite ne confirme pas le montant. Les deux faits ont des significations différentes.

**3. Pourquoi le prix reste-t-il inchangé après l'envoi d'un signalement ?** L'envoi crée une proposition PENDING. Seule une validation admin modifie Place.

**4. Pourquoi utiliser un DTO plutôt que renvoyer User ?** Pour sélectionner les données exposées et stabiliser le contrat sans publier les relations ou champs internes.

**5. Pourquoi une clé TypeScript correcte ne garantit-elle pas le JSON ?** Les types sont effacés à l'exécution ; le serveur peut renvoyer un objet différent.

**6. Pourquoi le profil dev peut-il être dangereux ?** Son ddl-auto: create recrée le schéma. Le nom « dev » ne garantit pas que l'URL configurée vise une base jetable.

## Définition d'une première contribution réussie
Le junior peut reproduire le besoin, localiser toutes les couches concernées, expliquer la règle, ajouter une vérification pertinente et décrire ce qui doit être déployé. Il sait aussi annoncer ce qu'il n'a pas pu tester. La taille de la modification compte moins que cette compréhension.

Sources : synthèse des parcours et exercices de ce guide.

:::page glossaire|34 / MÉMO|Le vocabulaire du projet
| Terme | Définition pratique |
| API / endpoint | Contrat d'échange / route précise de ce contrat |
| JSON | Format textuel des corps de requête et réponse |
| DTO | Objet prévu pour transporter des données entre couches ou par HTTP |
| Entité | Objet dont l'état est enregistré en base via JPA |
| ORM / JPA / Hibernate | Correspondance objets-tables / API Java / implémentation utilisée par Spring |
| Repository | Abstraction d'accès aux entités persistées |
| Injection de dépendances | Fourniture des collaborateurs d'un objet par le conteneur Spring |
| JWT / claim | Jeton signé / information contenue dans ce jeton |
| Bearer | Convention d'envoi du token dans Authorization |
| Hachage | Transformation utilisée pour vérifier un mot de passe sans le conserver en clair |
| Transaction | Ensemble d'opérations de base validées ou annulées ensemble |
| Verrou pessimiste | Réservation d'une ligne pour empêcher des modifications concurrentes incompatibles |
| Race condition | Résultat dépendant d'un ordre d'exécution imprévu |
| Idempotence | Répéter une opération ne multiplie pas son effet |
| Hook / Context | Fonction React de logique d'état / mécanisme de partage de valeurs |
| Prop / state / ref | Entrée d'un composant / donnée de rendu / mémoire mutable sans rendu |
| Cache / TTL | Copie temporaire / durée de validité |
| Invalidation | Suppression ou déclassement d'une copie devenue ancienne |
| Multipart | Encodage permettant notamment d'envoyer un fichier |
| Deep link | URL qui ouvre un écran précis de l'application |
| CORS | Politique navigateur sur les appels entre origines |
| Migration | Changement de schéma de base versionné et contrôlé |
| Mock / double | Remplaçant contrôlé d'une dépendance dans un test |
| Build / déploiement | Production d'un livrable / mise à disposition de ce livrable |

> Distinction essentielle : un test unitaire vert, un build réussi et une fonctionnalité disponible en production sont trois preuves différentes.

:::page index-front|ANNEXE A / SOURCES|Index des fichiers frontend
| Fichier sous F/ | Responsabilité |
| index.ts ; App.tsx | Entrée Expo ; providers, onglets, auth, liens, version |
| app.config.js ; eas.json ; metro.config.js | Configuration native, builds et bundler |
| package.json ; package-lock.json ; tsconfig.json | Dépendances, scripts et typage strict |
| src/config.ts | API_BASE_URL et liens légaux |
| src/screens/MapScreen.tsx | Carte, fiches, édition, suggestions, visites, accès admin |
| src/screens/PassportScreen.tsx | Statistiques, badges, visites et règles |
| src/screens/SettingsScreen.tsx | Langue, support, informations, suppression du compte |
| src/screens/LoginScreen.tsx ; RegisterScreen.tsx | Formulaires d'entrée et validation locale |
| src/screens/ForgotPasswordScreen.tsx ; ResetPasswordScreen.tsx | Demande de lien et nouveau mot de passe |
| src/components/Map.native.tsx ; Map.web.tsx ; Map.tsx | Carte native, repli web et pont de types |
| src/components/PriceReporting.tsx | Formulaire et file admin des prix |
| src/components/LanguageSelector.tsx | Choix de langue |
| src/context/AuthContext.tsx | Session, visites en mémoire et réinitialisation |
| src/context/LanguageContext.tsx | Langue persistée et traduction |
| src/api/api.ts ; errors.ts | Transport authentifié et messages d'erreur |
| src/api/places.ts ; priceReports.ts | Appels lieux et corrections de prix |
| src/api/auth.ts ; passport.ts | Réinitialisation, suppression et passeport |
| src/hooks/useLoginUser.ts ; useRegisterUser.ts | Connexion/inscription puis activation de session |
| src/services/appVersionService.ts | Contrôle de version actif |
| src/types/Place.ts ; src/i18n/translations.ts | Contrats et catalogue linguistique |

## Héritage à identifier avant modification
src/context/auth.ts, src/hooks/useApiBaseUrl.ts, src/components/UpdateChecker.tsx et src/api/version.ts ne sont pas branchés au parcours principal observé. Leurs noms peuvent tromper lors d'une recherche rapide. Les dossiers assets et app-store-assets contiennent les visuels ; les dossiers générés ne sont pas le lieu principal des règles métier.

Les tests frontend couvrent notamment account-deletion, errors, i18n, map-interactions, passport, places et price-reports. tests/helpers fournit les doubles partagés.

:::page index-back|ANNEXE B / SOURCES|Index du backend : API et données
Tous les chemins Java de cette page partent de B/src/main/java/com/orvalmap/.

| Fichier ou groupe | Responsabilité |
| OrvalMapApplication.java | Démarrage et configuration Spring Boot |
| DataLoader.java | Rôles, comptes et lieux de démonstration sous profil dev |
| controller/AuthController.java | Inscription, login et mots de passe |
| controller/AccountController.java | Suppression du compte authentifié |
| controller/PlaceController.java | Lecture, création, modification, suppression, photos |
| controller/PlaceRequestController.java | Soumission et modération de nouveaux lieux |
| controller/PriceReportController.java | Soumission et décisions sur les prix |
| controller/VisitController.java | Ajouter/retirer une visite |
| controller/PassportController.java | Passeport et liste personnelle de visites |
| controller/AppVersionController.java | Configuration de version Android |
| model/User.java ; Role.java | Identité et rôles |
| model/Place.java ; PlaceType.java | Lieu publié et catégorie |
| model/PlaceRequest.java ; PlaceRequestStatus.java | Proposition de lieu et statut |
| model/PlaceVisit.java | Association utilisateur/lieu datée et unique |
| model/PriceReport.java | Proposition de prix et contexte au moment de l'envoi |
| model/PlaceDTO.java ; PlaceCreationDTO.java | Sortie publique et entrée de création |
| model/PlaceRequestDTO.java ; VisitRequestDTO.java | Entrées de suggestion et de visite |
| model/PassportDTO.java ; dto/AppVersionResponse.java | Réponses du passeport et de version |
| repository/PlaceRepository.java | Recherche, verrou du lieu et retrait de propriétaire |
| repository/PlaceRequestRepository.java | Statuts, compteurs et anonymisation |
| repository/PlaceVisitRepository.java | Visites et suppression par utilisateur/lieu |
| repository/PriceReportRepository.java | File en attente, doublons et verrou de signalement |
| repository/UserRepository.java ; RoleRepository.java | Recherche d'identités et rôles |

> Les DTO internes à AuthController, PassportController et PriceReportController font aussi partie du contrat. Une recherche limitée au dossier dto serait incomplète.

:::page index-back2|ANNEXE C / SOURCES|Index du backend : règles et exploitation
| Fichier sous B/src/main/java/com/orvalmap/ | Responsabilité |
| service/PlaceService.java | Filtres, DTO, édition, propriété et images |
| service/PlaceRequestService.java | Doublons, modération, création de visite et notifications |
| service/PriceReportService.java | Validation monétaire, snapshots, conflits, publication |
| service/VisitService.java | Proximité et persistance de visite |
| service/PassportService.java | Statistiques, badges et objectif |
| service/AccountService.java | Effacement/anonymisation des données du compte |
| service/EmailService.java | Adaptateur SendGrid |
| security/JwtUtil.java ; JwtAuthFilter.java | Signature, lecture du token et filtre de requête |
| security/UserDetailsImpl.java ; UserDetailsServiceImpl.java | Adaptation de User à Spring Security |
| security/CustomAuthenticationEntryPoint.java | Réponse d'authentification requise |
| config/SecurityConfig.java ; WebConfig.java | Droits HTTP, CORS, fichiers et encodage |
| config/CloudinaryConfig.java | Construction du client d'images |
| advice/GlobalExceptionHandler.java | Traduction de certaines exceptions en réponses |
| exception/DuplicatePlaceException.java | Conflit de doublon avec contexte |
| utils/GeoUtils.java | Distance Haversine |

## Ressources et tests
application.yml, application-dev.yml et application-prod.yml configurent le serveur ; application.properties indique son remplacement. static/privacy.html, terms.html et support.html sont des pages publiques. pom.xml porte les dépendances et plugins Java ; mvnw.cmd et .mvn définissent le wrapper.

Les tests portent sur le contexte d'application, le gestionnaire d'erreurs, PlaceController, PlaceRepository, AccountService, PassportService, PlaceRequestService, PlaceService, PriceDate, PriceReportService et PriceReportSecurity.

## Vestiges identifiés
Plusieurs fichiers ne contiennent qu'un commentaire de retrait : VersionController, VersionProperties, GeocodingResultDTO, VersionDTO, UserPlaceVerification, UserPlaceVerificationRepository, GeocodingService et l'ancien exception/GlobalExceptionHandler. RequestStatus est un enum historique distinct de PlaceRequestStatus. Les supprimer exige de vérifier les références et de nettoyer les classes compilées résiduelles.

:::page references|ANNEXE D / POUR ALLER PLUS LOIN|Références et limites de la passation
## Sources primaires de ce guide
Le contenu applicatif provient des fichiers des deux projets locaux, des contrôleurs et services effectivement présents, des imports du frontend, des manifestes et des tests. Les références F/ et B/ sont données au fil des chapitres pour permettre de revenir au code.

Ce guide intègre les changements locaux de prix et de date ainsi que les autres modifications déjà présentes. Il ne constitue pas un inventaire du serveur Railway déployé, une inspection de sa base, ni une confirmation des versions disponibles sur les stores.

## Documentation officielle consultée
**D1 - React, apprentissage des composants et de l'état.** https://react.dev/learn

**D2 - Expo, référence du SDK 54.** https://docs.expo.dev/versions/v54.0.0/

**D3 - Spring Boot, documentation de la branche 3.5.** https://docs.spring.io/spring-boot/3.5/index.html

**D4 - Spring Security, sécurité par méthode.** https://docs.spring.io/spring-security/reference/servlet/authorization/method-security.html

Consultation : 25 septembre 2026. Les pages non figées sur une version peuvent évoluer. Pour une mise à niveau, confronter leurs recommandations aux versions verrouillées du projet et aux notes de migration. Les explications de ce guide sont rédigées à partir du code, sans reproduction de longs extraits de ces documentations.

## Comment maintenir ce document
À chaque ajout métier, mettre à jour le parcours concerné, le contrat HTTP, les champs persistés, les tests et les points de déploiement. Lorsqu'un écart est corrigé, le retirer des pages « points à traiter » et ajouter la règle désormais garantie. Une documentation utile distingue toujours ce qui est livré, ce qui est seulement local et ce qui est envisagé.

## À faire en binôme lors de la passation
Ouvrir un parcours dans l'éditeur, l'exécuter sur une base de test et faire expliquer au junior chaque frontière traversée. Terminer par une petite modification qu'il sait tester et annuler. Le but est qu'il sache raisonner sur une évolution, pas qu'il mémorise ce PDF.

> Livrable de connaissance : architecture, règles, exemples, limites et exercices. Les remarques de sécurité et de fiabilité sont des constats de lecture et des pistes de travail, pas une certification de l'application.
