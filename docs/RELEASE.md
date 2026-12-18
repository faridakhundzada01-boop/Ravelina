# Development and release

## Verify dev on Windows PowerShell 5.1

```powershell
Set-Location 'C:\Users\user\Documents\ChatGPT\Ravelina'
git switch dev
if ($LASTEXITCODE -ne 0) { throw 'Could not switch to dev' }
git check-ignore .env backend/.env .env.production
if ($LASTEXITCODE -ne 0) { throw 'Review the environment file ignore rules' }
$trackedSecrets = git ls-files | Where-Object { $_ -match '(^|/)\.env($|\.)|\.(pem|key)$' -and $_ -notmatch '(^|/)\.env\.example$' }
if ($trackedSecrets) { throw 'A sensitive path is tracked' }
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
if (!(Test-Path 'backend/.venv/Scripts/python.exe')) { py.exe -3.12 -m venv backend/.venv }
$python = 'backend/.venv/Scripts/python.exe'
& $python -m pip install -r backend/requirements.txt -r tests/requirements.txt
if ($LASTEXITCODE -ne 0) { throw 'Python dependency install failed' }
& $python -m ruff check --select E9,F63,F7,F82 backend tests
if ($LASTEXITCODE -ne 0) { throw 'Lint failed' }
& $python -m unittest discover -s backend/tests -v
if ($LASTEXITCODE -ne 0) { throw 'API tests failed' }
& $python -m playwright install chromium
if ($LASTEXITCODE -ne 0) { throw 'Chromium install failed' }
docker compose up --build -d --wait
if ($LASTEXITCODE -ne 0) { throw 'Compose build or readiness failed' }
if ((Invoke-RestMethod 'http://localhost:8080/health').status -ne 'ok') { throw 'Health check failed' }
& $python tests/browser.py
if ($LASTEXITCODE -ne 0) { throw 'Browser tests failed' }
```

Screenshots use bundled sample images and are written to `artifacts/` for review. Tests also check mobile overflow and console errors. Introduce per-platform screenshot baselines after approving the initial visual reference.

## Publish through a pull request

Review the changes and stage the listed files. Use the repository owner's GitHub account.

```powershell
git config --local user.name 'Farid Akhundzada'
git config --local user.email 'farid.akhundzada01@gmail.com'
git add -- .github .gitignore AGENTS.md Dockerfile README.md docs/RELEASE.md backend/Dockerfile backend/config.py backend/main.py backend/models.py backend/tests/test_api.py docker-compose.yml index.html nginx.conf package-lock.json src/editorial.css src/main.tsx tests
git diff --cached --check
if ($LASTEXITCODE -ne 0) { throw 'Review staged whitespace errors' }
git diff --cached --stat
git commit -m 'Add editorial studio and release quality gates'
if ($LASTEXITCODE -ne 0) { throw 'Commit failed' }
gh auth status --hostname github.com
$login = gh api user --jq .login
if ($LASTEXITCODE -ne 0 -or $login -ne 'faridakhundzada01-boop') { throw 'Authenticate with the repository owner account' }
gh auth setup-git --hostname github.com
git push origin HEAD:refs/heads/dev
if ($LASTEXITCODE -ne 0) { throw 'Push to dev failed' }
gh pr create --base main --head dev --fill
gh pr checks dev --watch
```

An admin can inspect existing rules with `gh api repos/faridakhundzada01-boop/Farelina/rulesets`. Once CI has reported both check names, configure a main-only ruleset that requires a pull request, a peer approval when a second maintainer is available, up-to-date checks **Build, API and browser** and **Secret scanning**, and blocks force pushes and deletion. Confirm the private repo plan supports enforcement. Review an existing ruleset before replacing any settings.

After merging the PR, create release notes from the approved commit with `gh release create vX.Y.Z --target <approved-main-sha> --generate-notes --draft`. Review the draft before publishing. PR labels control the groups in `.github/release.yml`.

## Launch decisions

| Area | Plan |
| --- | --- |
| Storage | Keep the current photo flow ephemeral. Add PostgreSQL and Alembic when saved looks or billing require durable records. Use private object storage with short-lived URLs and deletion jobs only with explicit retention consent. |
| Auth and abuse | Introduce managed OIDC before protected user features or paid model calls. Enforce quotas by account. Nginx applies IP limits to this Compose setup. A hosted ingress must define trusted proxy CIDRs. Add Redis only for shared quotas or jobs across replicas. |
| Observability | Request IDs, status and latency are logged. Connect OpenTelemetry and alerts for failure rate, latency and inference cost when a monitoring destination is available. Keep photos, attributes and request payloads out of telemetry. |
| Brand and discovery | Approve image rights, public origin, social image and localized routes before adding canonical URLs or opening indexing. The sample cards remain bundled illustrations. |
| QA and release | Review keyboard focus, reduced motion and screenshot artifacts in PRs. Before public deployment, pin GitHub Actions to reviewed SHAs, add dependency/container vulnerability scanning, rehearse rollback and configure staging approval. |
| AI quality and privacy | Validate representative garments, lighting and body poses before enabling a production provider. Review terms, deletion behavior and user consent in AZ/TR/EN. |

`AGENTS.md` applies to compatible repository agents when they open the project. The CI workflow and Dependabot config live in GitHub. No additional MCP server is required for verification or publishing.
