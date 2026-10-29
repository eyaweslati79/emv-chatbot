# Event Service

Microservice ParentConnect de **gestion des événements** (entité principale `Event`).

- Port : **8085** — Swagger UI : http://localhost:8085/swagger-ui/index.html
- Base : PostgreSQL `events_db` (migrations Flyway dans `src/main/resources/db/migration`)
- Image Docker : `parentconnect-event:1.0`

Documentation complète (architecture, cohérence, sécurité, Docker) : [README principal](../README.md).

## Responsabilités

- Créer, modifier, annuler, consulter et rechercher des événements (`/api/events`).
- Détenir la **vérité sur les places** : réservation et libération atomiques et idempotentes pour Participation Service (`/internal/**`, clé `X-Internal-Api-Key`).
- Passer automatiquement les événements terminés au statut `COMPLETED`.
- Publier les notifications `EventUpdated` et `EventCancelled`.

## Endpoints

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/events` | Créer (organisateur = utilisateur du JWT) |
| GET | `/api/events` | Lister / rechercher : `city`, `category`, `dateFrom`, `dateTo`, `childAge`, `lat`, `lng`, `radiusKm`, `onlyAvailable`, `status`, `page`, `size`, `sort` |
| GET | `/api/events/{id}` | Détails |
| PUT | `/api/events/{id}` | Modifier (organisateur ou ADMIN) |
| DELETE | `/api/events/{id}` | Annuler (organisateur ou ADMIN) |
| GET | `/api/events/me/organized` | Mes événements |
| GET | `/internal/events/{id}` | Instantané interne |
| POST | `/internal/events/{id}/reservations` | Réserver une place `{userId, operationId}` |
| POST | `/internal/events/{id}/reservations/release` | Libérer `{userId, operationId, requireIdleSeconds?}` |
| GET | `/internal/reservations/active` | Places actives inchangées depuis `idleForSeconds` (pagination par `afterId`) |
| GET | `/dev/tokens` | JWT de démonstration — **profil `dev` uniquement** |

## Réservation atomique

`SeatReservationService` verrouille la ligne de l'événement (`SELECT ... FOR UPDATE`), contrôle l'état (publié, non commencé, non complet, demandeur ≠ organisateur), incrémente `reserved_places` et enregistre la place dans `seat_reservations` (une ligne par couple événement/utilisateur avec l'`operation_id` détenteur). Rejouer une opération ne consomme jamais de seconde place ; une libération n'agit que sur l'opération détentrice encore active ; libérer une opération inconnue pose une « pierre tombale » qui bloque une réservation retardée.

`seat_reservations` est un registre **technique** interne (idempotence, réconciliation) et non une entité métier exposée : l'unique entité métier du service reste `Event`.

## Lancer seul (hors Docker Compose)

PostgreSQL local requis (`events_db`), puis :

```bash
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

Variables utiles : `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `INTERNAL_API_KEY` (le profil `dev` fournit des valeurs de repli réservées au développement).

Pour démarrer seulement la base avec Docker :

```bash
docker compose -f ../docker-compose.yml up -d event-postgres
```

puis utiliser `DB_PORT=5433`.

## Tests

```bash
mvn verify
```

Tests unitaires (`*Test`, Mockito) et d'intégration (`*IT`, Testcontainers PostgreSQL — Docker requis).

## Image Docker

```bash
docker build -t parentconnect-event:1.0 .
```
