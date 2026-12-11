# Sessions persistantes

Le backend fournit désormais `token` (JWT de 24 heures, compatible avec les anciennes applications) et `refreshToken` lors de la connexion et de l'inscription. La nouvelle application conserve le second dans Expo SecureStore sur iOS/Android (AsyncStorage sur le web).

Une réponse 401 déclenche un seul renouvellement partagé entre les requêtes simultanées, puis une seule nouvelle tentative de la requête initiale. Au démarrage, un JWT expiré est renouvelé avant de charger le passeport. Les erreurs réseau et serveur conservent les identifiants ; un refus définitif du renouvellement demande une connexion.

Le renouvellement utilise une clé aléatoire de 256 bits dont seul le SHA-256 est enregistré dans la table `refresh_session`. Elle expire après 90 jours sans renouvellement. La clé reste stable pour permettre une nouvelle tentative si la réponse réseau se perd. Chaque appareil possède sa propre session. Un verrou de ligne sérialise le renouvellement et sa révocation.

La déconnexion efface les identifiants locaux et tente de révoquer la session serveur. Hors ligne, seule la suppression locale est garantie. Un changement du mot de passe ou une suppression de compte interdit les futurs renouvellements. Les JWT déjà émis restent valables jusqu'à leur expiration de 24 heures (une suppression de compte les invalide via la recherche utilisateur).

## Mise en production

1. Déployer le backend en premier. Hibernate `ddl-auto: update` crée la table ; si ce mode est désactivé en production, prévoir la migration équivalente avant le déploiement.
2. Reconstruire et publier l'application iOS/Android : le module natif `expo-secure-store` nécessite une nouvelle compilation.
3. Les anciennes sessions n'ont pas de clé de renouvellement : leurs utilisateurs devront se reconnecter une dernière fois pour bénéficier du mécanisme.

Les anciennes applications continuent de fonctionner avec leur JWT habituel. Aucun nouveau réglage Railway n'est nécessaire. Les lignes expirées ne sont pas encore purgées automatiquement ; prévoir une purge périodique de `refresh_session` avec `expires_at < CURRENT_TIMESTAMP`.

## Vérifications

- `node --test tests/session.test.cjs tests/account-deletion.test.cjs`
- `node node_modules/typescript/bin/tsc --noEmit`
- Backend : `./mvnw.cmd -Dtest=RefreshSessionServiceTest,AccountServiceTest,PassportServiceTest,PlaceServiceTest,PlaceRequestServiceTest,CommunityMilestoneServiceTest test`
- Sur appareil : connexion, fermeture/réouverture, JWT expiré, réseau indisponible, déconnexion pendant une requête, changement du mot de passe.
