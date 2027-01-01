# Jaysingh Thakur — Personal Portfolio

A responsive, single-page personal portfolio built with semantic HTML, CSS and vanilla JavaScript. The site keeps its established navy, pink, purple and blue visual identity.

## Run locally

1. Clone the repository and open the project folder.
2. Confirm the portrait exists at `assets/images/jaysingh.webp`.
3. Run the source and syntax checks:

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

## Website structure

- **Home** — introduction, portrait and primary calls to action.
- **About** — background, education and personal direction.
- **Experience** — MITTSURE Technologies, entrepreneurship, event execution, frontend work, NSS and marketing exposure.
- **Projects** — VYAVANK, 2027 Self Tracker, Velorán brand website and Personal Portfolio.
- **Ventures** — AAROH umbrella vision and its evolving directory: Velorán, AEC, Properties, Events, Social Media & Marketing, and future initiatives.
- **Skills** — development, business and creative capabilities, with learning-stage skills identified.
- **Creator Life** — content themes and interests.
- **Contact** — email and social links.

AAROH is presented in the Ventures section as a developing long-term vision, not as an established corporate group.

## Project structure

- `index.html` — semantic page structure, content and metadata
- `css/style.css` — core visual system, responsive layouts and component styling
- `css/premium-effects.css` — typography, portrait depth, responsive refinements and motion
- `js/main.js` — navigation, project filters, contact links and Self Tracker purchase interactions
- `js/premium-effects.js` — progressive reveals and pointer micro-interactions
- `portfolio_tools.py` — local source audit and preview server
- `supabase/functions/tracker-account/index.ts` — tracked source for the purchase-status Edge Function
- `.github/workflows/deploy-tracker-account.yml` — deploys the tracked `tracker-account` function

## Responsive and accessibility notes

- Desktop uses the fixed section sidebar and top navigation.
- Mobile uses a visible, horizontally scrollable section navigation; there is no hamburger drawer.
- The Self Tracker form uses the native HTML `dialog` element for focus containment, Escape handling and focus restoration.
- A keyboard-accessible “Skip to content” link is provided.
- Reduced-motion preferences are respected by the animation layer.

## Self Tracker purchase flow

The frontend currently supports:
- UPI payment initiation through a QR code or UPI app link.
- Submission of customer name, email and payment reference.
- Manual payment verification before an order is approved.
- Order-status checking through the `tracker-account` function.

The frontend also references `submit-tracker-order` and `download-tracker` endpoints. Only `tracker-account` currently has its function source and deployment workflow committed in this repository. Confirm the other two functions exist and are configured in the connected Supabase project before relying on the complete purchase/download flow.

Never commit a Supabase service-role key. Keep deployment credentials in GitHub Actions secrets. A browser-visible publishable key is not a substitute for server-side authorization and validation.

## Deployment and release checks

The static portfolio is published through GitHub Pages. The Supabase workflow currently deploys only the tracked `tracker-account` function and requires the `SUPABASE_ACCESS_TOKEN` repository secret.

Before a production backend release, verify:
- GitHub Pages loads over HTTPS and the portrait/social-preview image resolve.
- Desktop, tablet and mobile navigation work at common viewport widths.
- All section anchors, project links and social links resolve.
- Self Tracker order submission, manual payment approval, status lookup and protected download work against the deployed Supabase functions.
- Keyboard navigation, dialog close/focus restoration and reduced-motion behavior are usable.
