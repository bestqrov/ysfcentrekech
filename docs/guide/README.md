# Guide d'utilisation (PDF)

`guide.html` is the source of `frontend/public/guide/guide-youmed.pdf`, opened by the
**Guide** button in the top bar. Edit the HTML, then rebuild the PDF with Google Chrome:

```sh
# macOS (from the repository root)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer \
  --allow-file-access-from-files --virtual-time-budget=3000 --print-to-pdf=frontend/public/guide/guide-youmed.pdf \
  "file://$PWD/docs/guide/guide.html"
```

On Linux / Windows use the `google-chrome` / `chrome.exe` binary with the same flags.
The logo is read from `frontend/public/assets/youmed-logo.jpg`.

Content flows from page to page (no forced page per part); a small script at the
end of `guide.html` simulates the A4 pages and moves a heading to the next page
when it would be left alone at the bottom. Keep `--virtual-time-budget` so it runs
before printing.
