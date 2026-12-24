# Jaysingh Thakur — Portfolio

## Run locally
1. Keep `assets/images/jaysingh.webp` in place (copy your portrait into this path).
2. Open a terminal in this folder.
3. Run `python portfolio_tools.py check` to audit local references.
4. Run `python portfolio_tools.py serve` and open http://localhost:8000.

## Files
- `index.html` — page content and structure
- `css/style.css` — original visual system and section styling
- `css/premium-effects.css` — typography, responsive menu, portrait depth, effects and software shelf
- `js/main.js` — navigation, project filters, contact links and core interactions
- `js/premium-effects.js` — progressive reveals and pointer micro-interactions
- `portfolio_tools.py` — local audit, report and preview server

## Notes
- Existing navy / pink / purple / blue color scheme is retained.
- Software shelf lists tools already identified in the supplied portfolio content: Picsart, CapCut and Adobe Photoshop, alongside the web technologies and GitHub listed in the skills section.
- Font Awesome icons load from its CDN; Google Fonts also require an internet connection.
- The portrait image is not embedded in this package unless it was available in the uploaded files. Add it at `assets/images/jaysingh.webp`.


## Latest structure cleanup
- Projects contains only BizPulse and Personal Portfolio.
- Ventures contains the AAROH umbrella and its venture directory: Velorán, AEC and Future Ventures.
- Removed duplicate AAROH and Velorán project cards and the obsolete Brands filter.
- Updated Projects copy and count to reflect the two remaining projects.
- AAROH identity and venture cards participate in scroll reveal and subtle pointer effects.
