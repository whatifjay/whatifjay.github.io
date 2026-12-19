# João Sirgado: portfolio
 
My personal site: who I am, what I'm working on, and my CV.
 
**Live at:** [whatifjay.github.io](https://whatifjay.github.io)
 
I'm a data analyst at BNP Paribas in Lisbon, working with headcount and workforce cost data, and I'm moving into analytics engineering. This site collects my work and the projects I'm building along the way.
 
## What's on the site
 
- **Projects**: work case studies and side projects, each with the tools used and links to the code where it's public
- **About**: my background, the tools I use most, and what I'm focused on right now
- **CV**: a downloadable PDF of my CV
- **Contact**: email, GitHub and LinkedIn
 
## How it's built
 
A single static page: one `index.html` file with plain HTML and CSS and no framework or build step. It's hosted with GitHub Pages straight from the `main` branch.
 
```
whatifjay.github.io/
├── index.html   the whole site
├── cv.pdf       my CV, linked from the download buttons
└── README.md
```
 
Fonts: Bricolage Grotesque and Newsreader, from Google Fonts.
 
## Updating it
 
- **Projects:** each project is one `<li class="project-item">` block in `index.html`. I add a block for a new project and change "Now" to the year when it's done.
- **CV:** I upload a new `cv.pdf` with the same name, and the download buttons pick it up automatically.
- **Colours:** set at the top of the `<style>` section (`--paper`, `--ink`, `--cobalt`).
 
Changes go live a minute or two after they're committed to `main`.
 
## Contact
 
[joaosirgado.work@outlook.com](mailto:joaosirgado.work@outlook.com) · [LinkedIn](https://www.linkedin.com/in/joao-sirgado/) · [GitHub](https://github.com/whatifjay)
 