# Art collection audit

Run from the repository with Python 3.10+:

```sh
python3 tools/audit_art.py --check-images
```

Produces `art-audit-output/art-audit.json` and `art-audit-output/art-collection.candidate.json`. The report counts actual returned candidates, assigned slots, missing slots, duplicate candidates and source errors. Without `--check-images`, image-link availability is unverified. The script does not replace the live collection or erase progress. Candidate assignments are keyed by verb and tense, but must be reviewed for visual duplicates, content, style and existing reward migration before activation. Metadata filtering alone is not a visual inspection. A failed source is recorded rather than interpreted as proof of absence.

## Painting-only policy

Only records with explicit painting technique (oil, watercolor, tempera, gouache, pastel, acrylic, encaustic or fresco) pass. Unknown media, tapestries, sculptures, prints, drawings, photographs, framed views, fragments and other excluded metadata are rejected. Commons requires artwork medium metadata, not merely a search category. These conservative rules can exclude valid paintings with incomplete metadata; visual inspection is still needed.

## GitHub Actions

The Museum collection audit workflow runs on its initial push (if enabled), or manually from Actions → Museum collection audit → Run workflow. It queries AIC, Commons and The Met and targets 20% extra per level. Results are in the job summary and downloadable museum-audit artifact. It never commits candidates to production. The expanded artist list is provisional and requires review of individual paintings and dates. Sources with errors and pagination limits are reported. Rijksmuseum and NGA are not yet integrated.

## Audit v2

Uses Met v1.1 search with pagination, NGA bulk open-access primary-image CSV data, and GET + Pillow decoding instead of HEAD. Reports actual decoded image dimensions, pixel digests, source counts, and failure reasons. An incomplete collection exits with status 2; report and candidate artifacts still upload. Exact normalized pixel hashes do not prove absence of near duplicates. NGA attribution matching and strict media rules remain conservative; no automatic activation.
