# Browser study deliverable register

**[Study examples and calculations](../planner/README.md)** use the existing **Import JSON or CSV** control. Load a protocol specification to generate records and calculate supported scenarios, or use a [ready-made register](../planner/ready/oncology-ib-iia-iii-iv.json) with the original importer. Calculations run on import. Keep the source separately and reimport it to change the assumptions. An exported register stores the resulting records. The original reference starter contains 180 records despite the historical 132-row button label.

Open `index.html` through the toolkit website. Start blank, add records or explicitly load every canonical record from `biostat_pipeline/_register.json` (the starter generated from the [deliverables pipeline](../../biostat_pipeline/index.html)). The source starter remains unchanged. Every original reference field remains editable and is retained in complete JSON, CSV and print exports.

The page supports study labels, guided record editing, removal, undo, stage/status filters, all-field search and atomic JSON/CSV replacement imports. Filters never limit exports. Unsaved row edits must be saved or discarded before other state-changing actions or exports. JSON is the lossless interchange format; CSV adds a protective apostrophe to spreadsheet formula-like values and retains that apostrophe on import.

Records exist only in tab memory. No study content is stored in browser persistent storage, sent to a model or posted to a service. The optional study methods load from the same site for a study specification. Loading the reference starter fetches the public example after a user click. The shared toolkit theme stores only its light/dark preference. Export JSON before leaving or reloading.

Statuses and QC text are planning notes. Neither entering “Review recorded” nor exporting a file creates an approval, signature or audit trail. Review the starter's scientific, regulatory and workflow references for the study's actual requirements.

Developer checks:

```sh
node --test browser_modules/register/tests/core.test.mjs
PLAYWRIGHT_MODULE=/absolute/path/to/playwright node browser_modules/register/tests/browser.cjs http://127.0.0.1:8000 /absolute/path/to/qc-output
```

The browser check exercises actual inputs, exports, malformed imports, undo/reset, theme changes, phone layout, literal rendering of imported markup, tab-memory privacy and the absence of external data requests. It needs a local static server and Chrome; neither is required by toolkit users.
