# Ravelina audit checklist

Adapted for React/Vite and FastAPI from [Vercel's Web Interface Guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines) and [React Best Practices](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices).

- Exercise landing, auth, design, Studio and Analysis with keyboard and touch. Confirm labels, visible focus, reduced motion, zoom, no horizontal overflow and a recovery path for failed requests.
- Keep Studio-only code outside the landing bundle. Keep image space stable, avoid unnecessary render work and verify localized controls in both languages.
- Test API validation, upload and response limits, timeout behavior and consent before external inference. Review outbound destinations and redirects. Parse retailer pages as data.
- Keep personal inputs out of logs and persistent caches. Review runtime headers and concurrency in both Compose and the Space. Run Super-Linter, the API suite and Playwright, and review dependency advisories before deployment.
