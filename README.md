# Geng Li — Academic Personal Website

A pure static HTML/CSS/JS academic homepage (zero build step, light/dark mode, scroll-spy navigation, publication filters, and an interactive `shell.html` terminal view) ready for GitHub Pages.

## Directory Structure

```text
gengli-homepage/
├── index.html          # Main personal homepage
├── shell.html          # Interactive terminal-style profile
├── css/academic.css    # Editorial light/dark stylesheet
├── js/site.js          # Theme toggle, scroll progress, scroll-spy, filters
├── assets/
│   ├── avatar.jpg      # Profile portrait (replace anytime)
│   └── Geng_Li_CV.pdf  # Latest CV PDF linked from homepage
└── .nojekyll           # Serves static files directly on GitHub Pages
```

## Deploy to GitHub Pages (3 Steps)

1. Create a public GitHub repository named `<your-github-username>.github.io` (e.g., `gengli.github.io`).
2. Push the contents of this folder to the `main` branch:

```bash
cd gengli-homepage
git init
git add .
git commit -m "Initial academic homepage"
git branch -M main
git remote add origin https://github.com/<your-github-username>/<your-github-username>.github.io.git
git push -u origin main
```

3. Open **Settings → Pages** in your GitHub repository, confirm **Source** is set to **Deploy from a branch** (`main` / `/ (root)`), and wait ~1 minute. Your site will be live at `https://<your-github-username>.github.io/`.

## Quick Customization Tips

- **Update Avatar**: Replace `assets/avatar.jpg` with any square/portrait photo.
- **Update CV PDF**: Overwrite `assets/Geng_Li_CV.pdf` whenever you revise your CV.
- **Add GitHub / X / LinkedIn Links**: Add links inside `.profile-links` in `index.html`.
