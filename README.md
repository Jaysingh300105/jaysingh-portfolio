# Jaysingh Thakur — Personal Portfolio

A responsive, single-page portfolio built with semantic HTML, CSS and vanilla JavaScript. The visual direction retains the existing navy / pink / purple / blue palette.

## Run locally

1. Clone the repository and open the project folder.
2. Confirm the portrait exists at `assets/images/jaysingh.webp`.
3. Run the source audit:

   ```bash
   python portfolio_tools.py check
   node --check js/main.js
   node --check js/premium-effects.js
   ```

4. Start the local preview:

   ```bash
   python portfolio_tools.py serve
   ```

5. Open http://localhost:8000.

## Project structure

- `index.html` — semantic page structure, metadata and content
- `css/style.css` — core visual system, responsive layouts and component styling
- `css/premium-effects.css` — typography, mobile navigation, portrait depth and motion
- `js/main.js` — navigation state, project filters, contact links and Self Tracker flow
- `js/premium-effects.js` — progressive reveals and pointer micro-interactions
- `portfolio_tools.py` — local source audit, report and preview server
- `supabase/functions/tracker-account/index.ts` — source for the purchase-status Edge Function
- `.github/workflows/deploy-tracker-account.yml` — deploys the tracked `tracker-account` function

## Responsive and accessibility notes

- Desktop uses the fixed section sidebar.
- Mobile uses a visible, horizontally scrollable section navigation; there is no hamburger drawer.
- The Self Tracker purchase form uses the native HTML `dialog` element for focus containment, Escape handling and focus restoration.
- A keyboard-accessible “Skip to content” link is provided.
- Reduced-motion preferences are respected by the animation layer.

## Self Tracker backend requirements

The frontend currently calls these Supabase Edge Function endpoints:

- `submit-tracker-order` — submits customer and payment-reference details
- `tracker-account` — checks the order and prepares an approved download token
- `download-tracker` — creates the protected download URL

**Repository limitation:** only `tracker-account` currently has source code committed in this repository, and the included GitHub Actions workflow deploys only that function. The source and deployment configuration for `submit-tracker-order` and `download-tracker` must be added and reviewed before the full backend can be reproduced from this repository. Verify those two functions in the Supabase project before relying on the purchase flow.

Never commit a Supabase service-role key. Keep deployment credentials in GitHub Actions secrets. A browser-visible publishable/anon key is not a substitute for server-side authorization and validation.

## Deployment

The static portfolio is published through GitHub Pages. The Supabase workflow requires the `SUPABASE_ACCESS_TOKEN` repository secret and currently deploys only `tracker-account`.

Before release, verify:

- GitHub Pages loads over HTTPS and metadata/social preview images resolve.
- Desktop and mobile navigation work at common viewport widths.
- All section anchors, project links and social links resolve.
- The Self Tracker order submission, payment-status check and approved download work against the deployed Supabase functions.
- Keyboard navigation, dialog close/focus restoration and reduced-motion behavior are usable.
