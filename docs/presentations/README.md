# Presentations

## Second presentation (CSE 496 — intermediate, 2 Dec 2026)

`ITS_Second_Presentation.pptx` — progress presentation: what we delivered since the
first presentation, the redesigned architecture, and the plan for the rest of the term.

Outline: Project Definition · What We Did So Far · System Architecture · Architecture
Before · Architecture After · Frontend · Security · Future Work · Timeline · Task
Division · Success Criteria · References.

### Rebuilding

Diagrams are rendered with PlantUML and embedded as images; the deck is generated with
`python-pptx` on top of the GTÜ graduate-project template.

- `assets/` — rendered UML/diagram PNGs. Used by the deck: `work_flow`, `system_design`,
  `arch_old`, `arch_new`. Also available: `backend_seq`, `deploy`, `eligibility`.
- `build/render_uml.py` — renders the PlantUML sources to `assets/*.png`.
- `build/build_deck.py` — builds the `.pptx` from the template and the assets.

Both scripts use absolute paths from the machine they were authored on; adjust the paths
before re-running.
