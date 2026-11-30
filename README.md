# Portfolio

A static site (HTML, CSS, JS), no build step.

## Edit content
Everything you'd change is in `js/content.js`: name, intro, badge, About text,
experience, projects, exploration clips, socials and email. Lines marked ✎ are placeholders.

- Project images go in `media/work/`, exploration clips (short muted MP4 + JPG poster) in `media/explore/`.
- Replace `media/headshot.svg` with your photo and update `about.photo`.
- Add a project by copying one object in `projects`; its page is `work.html?p=<slug>`.

## Run locally
```
python3 -m http.server 4321
```
Then open http://localhost:4321 (videos need a server; opening the file directly won't play them reliably).

## Deploy
Upload the whole folder to any static host (Netlify drop, Vercel, GitHub Pages, Cloudflare Pages).

## Fonts
Uses Fraunces from Google Fonts. The reference site uses PP Kyoto (paid, Pangram Pangram); if you buy a licence,
add it with `@font-face` and change `--display` / `--body` in `css/style.css`.
