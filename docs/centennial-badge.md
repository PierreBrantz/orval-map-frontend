# Badge « Le Centième »

The backend awards `HUNDREDTH_PLACE` to the author of the approved suggestion
that becomes the hundredth published place. A direct administrative creation
counts as a publication and attributes the badge to the authenticated creator.
Pending and rejected suggestions do not count. The app only displays the server's
decision; it must never infer the winner from place ID 100 or personal suggestion totals.

Deploy the backend changes in the sibling `orval-map` repository before the
hundredth publication. Its existing Hibernate `ddl-auto: update` setting creates
the `community_milestone` table. If production uses schema validation instead,
provision that table through the deployment's database migration process first.

The first publication initializes the counter from the existing place count.
Subsequent publications increment it in the same transaction as place creation.
A PostgreSQL transaction lock serializes publication and initialization; failure
rolls back both the counter and the award. Deletions after initialization do not
decrement the counter. Account deletion removes the winner's user ID without
resetting the counter or allowing a second award.

Historical deletions cannot be reconstructed from the current place count.
If the community has already reached 100 publications, audit the historical
records and identify the actual contributor before enabling this feature; do not
guess from place IDs. If the current count is already at least 100, automatic
initialization leaves the badge unassigned instead of awarding a later contributor.

The badge is listed in passport rules in all six languages and returned among
server badges. It is excluded from personal next-goal calculations because it
is a unique community milestone, not a personal progress target.

Validation: targeted backend unit tests and frontend passport/translation tests.
Database locking and rollback have not been integration-tested against PostgreSQL
in this session. No production deployment or historical award was performed.
