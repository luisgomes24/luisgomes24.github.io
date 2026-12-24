# luisgomes24.github.io

Personal site, built with Jekyll and served by GitHub Pages from `main`.

```bash
bundle install
bundle exec jekyll serve
```

- **Add a paper:** copy a file in `_publications/`. The front matter fills the opening, the drawn story, the key numbers, the abstract and the BibTeX. `tint` and `deep` are the paper's two colours; the HTML below it is the rest of the page.
- **Drawings:** `_includes/art/`. Elements with `data-in="2 3"` show in scenes 2 and 3. Each scene has a `[title, text]` pair under `story` in the paper's front matter. Shared figures are in `_includes/defs.html`.
- **Experience, education, awards, courses, links:** `_data/profile.yml`
- **Logos:** `_data/logos.yml`
- **News:** one file each in `_news/`
- **Diagram demo (Visual Loop):** `assets/js/board.js`, checked with `node tests/board.test.js`
