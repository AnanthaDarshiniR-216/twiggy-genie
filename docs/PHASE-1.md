# Phase 1: what to do after merging

## 1. Apply the SQL through Lovable

Send Lovable this message with the contents of `docs/sql/phase-1.sql` pasted below it:

> Apply this SQL as a database migration exactly as written, then regenerate the database types.

Then check in the Cloud SQL editor (expected: `true`, then `false`):

```sql
select public.take_rate_limit('manual-check', 60, 1);
select public.take_rate_limit('manual-check', 60, 1);
delete from public.rate_limits where key = 'manual-check';
```

Until this is applied, limits are counted in each server's memory and are much weaker.

## 2. Keys

A pattern scan of every commit found no secret key. `.env` history holds only values meant for
browsers: publishable keys, project URLs and IDs, and a Google Maps browser key and tracking ID.
No key has to be rotated on the evidence found. The scan cannot detect every kind of secret.

- Google Maps browser key: the app's code does not use it. In Lovable's connector settings,
  restrict it to your site's addresses, or replace it.
- Keep the service role, AI and server Maps keys only in Cloud > Secrets.

## 3. Check by hand

- Preview an order in chat, reply "no": nothing is placed. Reply "confirm order": it is placed.
- Set a budget of ₹50: the cart asks you to tick an approval box before placing.
