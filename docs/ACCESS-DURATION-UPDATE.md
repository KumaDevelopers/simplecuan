# Access duration update

Admin account creation, restoration and duration editing share 13 allowed options: 1–12 calendar months and lifetime. The server validates the selected ID and calculates the expiry using PostgreSQL `make_interval`. The existing `quarter`, `year` and `lifetime` identifiers remain valid; other durations use `month_N`. Lifetime has a NULL expiry. Existing accounts are unchanged unless explicitly edited. Changing an existing duration replaces the remaining access period starting now, consistent with the existing confirmation dialog. Paid renewals keep their existing extension behavior.

The public promotion and renewal API remain limited to the original three priced packages. No new database migration is required if `db/membership.sql` has already been applied; otherwise apply and verify that migration before deployment.

Validation: `node --test tests/access-duration.test.mjs tests/membership.test.mjs` (11 passed). Full Next.js build, live database and browser integration were not executed in this environment.
