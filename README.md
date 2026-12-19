# João Sirgado: portfolio

My personal site, built as a dashboard: who I am, where I'm heading, my toolkit, and the projects I'm building along the way.

**Live at:** [whatifjay.github.io](https://whatifjay.github.io)

## What's on the site

- **Headline numbers**: experience in data, tools, certificates, postgraduate progress (all computed from the data, so they stay current)
- **About** and **Where I'm heading**
- **Career timeline**: work, education and certificates over time
- **Toolkit over time** and **project pipeline** (Planned → Building → Shipped), filterable by category
- **Experience** and **Education & research**
- **Contact**: email, LinkedIn, GitHub and CV

## How it's built

Plain HTML, CSS and hand-built SVG charts. No framework, no build step, no dependencies.
Hosted with GitHub Pages straight from the `main` branch.

```
index.html          page layout
data/profile.js     all the content (the only file to edit)
assets/style.css    theme (dark default + light) and layout
assets/app.js       rendering, charts, filters, tooltips
cv.pdf              public CV (no phone number), linked from the site
src/                `uv run whatifjay-github-io` local preview server
private/            git-ignored personal files (raw CV)
```

## Updating it

Everything on the page comes from [`data/profile.js`](data/profile.js). Bump `updated` when you edit.

- Dates are `"YYYY-MM"` (or `"YYYY"`); `end: null` means ongoing, `expectedEnd` sets a planned finish.
- **New role:** add it to the employer's `roles`.
- **New tool:** add it to `tools` with `since`, `category` and `where`.
- **Project progress:** change `status` to `Building` or `Shipped` and add the repo `url`.

## Preview locally

```sh
uv run whatifjay-github-io   # serves the site at http://127.0.0.1:8000 and opens a browser
```

Opening `index.html` directly in a browser also works.
