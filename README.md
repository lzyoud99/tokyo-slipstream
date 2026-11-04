# Tokyo Slipstream

Static browser racing game, prepared for Codex Cloud on 2026-11-04.

Serve `dist/` with a static HTTP server. There is no dependency installation or build step.

For example, if Python 3 is installed:

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. The source uses HTML, CSS and JavaScript and synthesizes its audio.

Read docs/CLOUD-HANDOFF.md before continuing development. Gameplay edits remain on hold while the user gathers vehicle reference images.
