# Participation Service

Microservice ParentConnect de **gestion des inscriptions** aux événements (entité principale `Participation`).

- Port : **8086** — Swagger UI : http://localhost:8086/swagger-ui/index.html
- Base : PostgreSQL `participations_db` (migrations Flyway dans `src/main/resources/db/migration`)
- Image Docker : `parentconnect-participation:1.0`
- Dépendance : Event Service (`EVENT_SERVICE_URL`, clé `INTERNAL_API_KEY`)

Documentation complète (architecture, cohérence, sécurité, Docker) : [README principal](../README.md).

## Endpoints

Routes publiques sous `/api/events` (compatibilité front / API Gateway) :

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/events/{id}/join` | S'inscrire (PARENT, ADMIN) |
| DELETE | `/api/events/{id}/leave` | Se désinscrire |
| GET | `/api/events/{id}/participants` | Participants confirmés (organisateur — vérifié auprès d'Event Service — ou ADMIN) |
| GET | `/api/events/me/joined` | Mes participations (filtre `status`) |
| GET | `/dev/tokens` | JWT de démonstration — **profil `dev` uniquement** |

## Entité `Participation`

`id`, `eventId` (UUID d'Event Service, **sans relation JPA ni clé étrangère**), `userId` (issu du JWT), `joinedAt`, `status` (`CONFIRMED` / `CANCELLED`), `reservationOperationId` (opération qui détient la place côté Event Service), `cancelledAt`, `createdAt`, `updatedAt`, `version`. Contrainte unique `(event_id, user_id)` : une réinscription réactive la même ligne.

## Saga d'inscription

1. Vérification locale (déjà inscrit ?) puis lecture de l'événement auprès d'Event Service.
2. Refus : organisateur, annulé, commencé/terminé, complet.
3. Réservation atomique avec un `operationId` unique (3 tentatives, idempotent).
4. Enregistrement local `CONFIRMED` (transaction courte, hors appel réseau).
5. Échec en 4 → compensation (libération de la place de cette opération). Échec de la compensation → la réconciliation périodique (`ReservationReconciliationService`, toutes les 5 min) libère la place orpheline.

Désinscription : annulation locale puis libération (conditionnée à l'`operationId`, donc sans double libération) ; si Event Service est injoignable, la réconciliation termine la libération.

## Lancer seul (hors Docker Compose)

Event Service et une base `participations_db` doivent être disponibles :

```bash
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

Variables utiles : `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (identique à Event Service), `INTERNAL_API_KEY` (identique à Event Service), `EVENT_SERVICE_URL`.

## Tests

```bash
mvn verify
```

Tests unitaires (`*Test` : Mockito, WireMock) et d'intégration (`*IT` : Testcontainers PostgreSQL + Event Service simulé par WireMock — Docker requis).

## Image Docker

```bash
docker build -t parentconnect-participation:1.0 .
```
