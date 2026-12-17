# Sample documents

These files contain fictional records. The two Excel files keep the OBS detailed export layout, including the weekday blocks, headings and cell styles. They contain two and three occupied weekdays. Their course rows were replaced.

The PDFs reproduce the field order and page structure of the GTÜ internship form, transcript and combined internship report with fictional values. The scanned variant contains an image of the synthetic cover. Use it to check that the report upload requires searchable text.

The staging compose file mounts these files read-only. An API configured with `APP_ENV=local` or `APP_ENV=staging`, `DEMO_MODE=true` and the absolute `DEMO_SAMPLE_DIR` serves them at runtime. Enable `DEMO_MODE=true` in `staging.env` for release deployments. For local development, point `DEMO_SAMPLE_DIR` at this folder. The production image has no sample directory or feature flag enabled by default.
