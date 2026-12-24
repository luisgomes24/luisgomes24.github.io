# luisgomes24.github.io

Personal site, built with Jekyll and served by GitHub Pages from `main`.

```bash
bundle install
bundle exec jekyll serve
```

- **Add a paper:** copy a file in `_publications/`. The front matter fills the header and the lists; the HTML below it is the page. `art` names a drawing in `_includes/art/`, used on the home and research pages.
- **Experience, education, awards, teaching, links:** `_data/profile.yml`
- **News:** one file each in `_news/`
- **Diagram demo (Visual Loop):** `assets/js/board.js`, checked with `node tests/board.test.js`
