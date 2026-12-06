# 0xCyNj4X_Write-Ups

Personal cybersecurity knowledge base, SOC triage write-ups, interactive flashcards, and scenario-based quizzes built with Jekyll and managed through Pages CMS.

## Overview

- **Write-Ups (`_posts/`)**: Investigation notes, detection engineering walkthroughs, terminal codeblocks, callouts (`[tip]`, `[warning]`, `[note]`), inline/block spoilers (`%%...%%`), stateless checklists, and end-of-post read tracking.
- **Flashcards (`_flashcards/`)**: Card decks rendered directly inside the unified write-up feed with 3D flip transitions and progress tracking.
- **Quizzes (`_quizzes/`)**: Single-choice and multi-select knowledge checks with instant per-option grading, inline explanations, and gated progression.
- **Unified Search**: Full-content client-side search across titles, descriptions, categories, tags, and bodies via `search.json`, complete with animated terminal empty-state feedback.
- **Custom Terminal UI**: Fullscreen boot splash on new visits, custom animated `/404.html` terminal page, dark/light themes, system theme default with cookie persistence (`cynj4x_theme`), and read-post card tracking (`cynj4x_read_posts`).

## Repository Structure

```text
.
├── _config.yml          # Jekyll site & collection configuration
├── _posts/              # Cybersecurity write-ups
├── _flashcards/         # Interactive flashcard decks
├── _quizzes/            # Single & multi-select quizzes
├── _tabs/               # Standalone pages (About, Archives, Categories, Tags)
├── _includes/           # Custom head, topbar, search loader, site data
├── _layouts/            # Flashcard and quiz page layouts
├── _plugins/            # Slug normalization and last-modified hooks
├── assets/              # Stylesheets, client scripts, media, 404 terminal page
└── .pages.yml           # Pages CMS content schemas and slash snippets
```

## Local Development

Run locally using Ruby + Bundler (or container runtime):

```bash
bundle exec jekyll serve --host 127.0.0.1 --port 4000 --livereload
```

Build & validate HTML/links:

```bash
bundle exec jekyll build -d _site
bundle exec htmlproofer _site --disable-external --ignore-urls "/^http:\/\/127.0.0.1/,/^http:\/\/0.0.0.0/,/^http:\/\/localhost/"
```

## Deployment

Pushes to `main` trigger the GitHub Actions workflow in `.github/workflows/pages-deploy.yml`, which builds the production bundle, validates links with `htmlproofer`, and deploys to GitHub Pages.
