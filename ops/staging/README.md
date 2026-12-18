# CI and staging

GitHub Actions runs the backend, PostgreSQL, frontend and Chromium tests on branch pushes, PRs and version tags. The browser checks the built app through its real API and a temporary database. When a regression fails, fix the app. If the expected behavior has changed, link the decision and have the other code owner review the test change.

## Cut a staging release

Open feature PRs against the protected `staging` branch. Once the intended changes pass CI and merge, tag the commit you want to test. Use `vMAJOR.MINOR.PATCH-rc.N` with `N` starting at 1.

Before cutting the candidate, update [the changelog](../../backend/src/CHANGELOG.md) in the feature PRs. For a release, change the pending section's heading to the candidate tag and keep it above older versions. Use bullets under the added, changed and fixed headings. The application reads this Markdown from the deployed revision.

```sh
git fetch origin staging
git tag -a v1.1.0-rc.1 origin/staging -m "Staging v1.1.0-rc.1"
git push origin refs/tags/v1.1.0-rc.1
```

On `batuhan-oracle1`, `gtu-stage-sync.timer` checks for a newer release candidate on `staging` as the `gtu-its-stage` user. The exact tag and commit need a green CI run. Branch pushes alone do not deploy. If the newest candidate is pending or fails, the active release stays in place. Fix the issue on `staging` and cut a higher candidate tag. GitHub protects version tags from updates and deletions.

Deployment applies migrations and checks the gateway and database-backed API. If the application fails its startup checks, the script restarts the previous application images. Staging database migrations must remain compatible with that version.

Test and approve the deployed candidate before opening a release PR to `main`. A new candidate starts a new test window. Stable tags such as `v1.1.0` are reserved for approved releases on `main`. University deployments use a separate process.

## Open staging

Open [gtu-its.com.tr](https://gtu-its.com.tr). For the winter demo, select `2026–2027 Dönem Arası (Staging)`. The dates are sample values. Use synthetic records.

Use the SSH tunnel if you need to check the gateway directly:

```sh
ssh -N -L 18126:127.0.0.1:18126 batuhan-oracle1
```

Open `http://127.0.0.1:18126` while the tunnel is running.

| Role | Demo email |
| --- | --- |
| General Admin | `admin1@gtu.edu.tr` |
| Commission Chair | `ceng_chair@gtu.edu.tr` |
| Commission Member | `ceng_member1@gtu.edu.tr` |

The 11 staff accounts use the local demo names and emails. Their individual passwords start with `staging-`. Ask Batuhan for staging access and the password for your account.

## Server setup

Use an isolated rootless Docker account with its own home, systemd user session and resource limits. Clone the repository to `$HOME/source` without checking it out. Create `$HOME/staging.env` with mode `0600` and independent, randomly generated hexadecimal `POSTGRES_PASSWORD` and `JWT_SECRET` values. Install `sync.sh` as `$HOME/bin/gtu-stage-sync` and both units under `$HOME/.config/systemd/user/`. Run `systemctl --user daemon-reload` and `systemctl --user enable --now gtu-stage-sync.timer`. Check the deployment log with `journalctl --user -u gtu-stage-sync.service` and the active tag and SHA with `readlink current`. Reinstall the script and units when they change.

After the first deploy, run this as the staging user from its home. Keep the generated password file for repeat runs.

```sh
umask 077
release=$(basename "$(readlink current)")
export REVISION=${release##*-}
compose() { docker compose -p gtu-its-staging --env-file staging.env -f current/ops/staging/compose.yml "$@"; }
if [ ! -f demo-accounts.json ]; then
  compose exec -T api node --input-type=module - --generate-passwords < current/ops/staging/seed-demo.mjs > demo-accounts.json.tmp &&
    mv demo-accounts.json.tmp demo-accounts.json
fi
STAGING_DEMO_PASSWORDS=$(cat demo-accounts.json) compose exec -T -e STAGING_DEMO_PASSWORDS api \
  node --input-type=module < current/ops/staging/seed-demo.mjs
```

## Seed the internship demo

Enable `DEMO_MODE=true` in `staging.env` to expose the sample document controls. For a local demo use `APP_ENV=local`, `DEMO_MODE=true` and an absolute `DEMO_SAMPLE_DIR` pointing to `ops/staging/samples`. Run the seed against a dedicated local PostgreSQL database named `its_demo_*` or `its_portal_*`, or run it in the staging API container.

Generate and keep two independent random secrets in a restricted file. Pass them as `DEMO_STUDENT_CODE` and `DEMO_STAFF_PASSWORD` to the seed. The staff password applies to seats created by this command. Existing computer engineering commission accounts keep their passwords.

```sh
node --import tsx scripts/seed-internship-demo.ts seed
node --import tsx scripts/seed-internship-demo.ts refresh
node --import tsx scripts/seed-internship-demo.ts reset
```

`seed` and `refresh` fill missing fixtures for the configured 2025–2027 demo periods and preserve edits. Advance the fictional dates in the fixture when the demo moves to a new academic period. `reset` discards portal work under the seeded student accounts and restores their seeded internship history. On staging, pass `--ceng-only` to remove six unused staff accounts created by the old staging seed for electronics and mechanical engineering.

At `/ogrenci`, sign in as `demo.student.141@example.test` with the demo student code to open the scenario picker. The picker switches between six synthetic accounts. It uses the same student session rules as a normal login, including one active session per scenario account. Use the regular staff upload screen to test matching the synthetic internship form and transcript with student number `990000123456`.
