# luisgomes24.github.io

Personal site, built with Jekyll and served by GitHub Pages from `main`.

```bash
bundle install
bundle exec jekyll serve
```

- **Add a paper:** copy a file in `_publications/`. The front matter fills the header and the lists; the HTML below it is the page. `direction` must be an id from `_data/directions.yml`.
- **Experience, education, awards, links:** `_data/profile.yml`
- **News:** one file each in `_news/`
- **Whiteboard demos:** `assets/js/board.js`, checked with `node tests/board.test.js`
