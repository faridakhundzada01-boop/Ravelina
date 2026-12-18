# Ravelina fitting audit

This is a simulated review of the four public views at `c485d3f`. The interface review used the [Vercel Web Design Guidelines skill](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) and [its pinned checklist](https://github.com/vercel-labs/web-interface-guidelines/blob/434b7f91364665f2f733b310ec54809bf8f37937/command.md). The [axe-core rules](https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md) supplement keyboard and visual review.

| Review | Evidence at baseline | Resolution and regression check |
| --- | --- | --- |
| Navigation and accessibility | `src/Landing.tsx:132` and `src/salon/Salon.tsx:55` lacked skip links. The quiz led to a sample score with no setup path. | Focus the skip link with Tab. Open avatar setup from the quiz or signup. Check AZ and EN navigation. |
| Onboarding and UX | `src/salon/Design.tsx:75` only stored a file. No body selector or avatar feedback. | Choose either base on onboarding, profile and Studio. Add the five views rapidly, check all five previews, remove one and compare the canvas. |
| 3D rendering | `src/salon/figure.ts:21` used a single build. `src/salon/Studio.tsx:17` only averaged the garment color. | Check both silhouettes, photo tone and width, side depth, face surface, neckline, sleeves and print as the mesh rotates. Inspect all poses. The renderer uses a depth buffer and Canvas 2D. |
| Product API | `src/salon/Studio.tsx:43` only parsed a URL path. | Test JSON-LD, relative images, direct images, blocked private addresses and fallback. The importer checks each destination, caps time and bytes, and returns a re-encoded product image. See [OWASP guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html). |
| Scoring and state | `src/salon/Analysis.tsx:44` always sent mild weather. `src/salon/Salon.tsx:16` reset all settings on reload. | Inspect the score request with a synthetic fixture, check the fit score on both bases, reload and clear the tab. Only settings and numeric photo estimates survive reload. |
| Mobile and E2E | `src/salon/Studio.tsx:56` placed the result above off-screen controls. | Use the return-to-mannequin action. Test touch orbit, pinch, vertical scroll, 390px and 1440px overflow, browser Back and reduced motion. |

## Repeating the review

Run [the release checks](RELEASE.md) with synthetic test files. Run axe-core on each rendered route at both widths with WCAG A and AA tags through 2.2. Inspect the desktop and phone screenshots and try the keyboard flow. Also test a permitted live product link outside CI. CI uses deterministic retailer responses alongside real FastAPI tests. Catalogue photos with complex backgrounds may need manual cut and color choices.

All fitting results are illustrative. Face projection requires a fresh photo after reload. No face reconstruction service or credentials are needed. Keep raw images, precise location and customer details out of logs and test artifacts.
