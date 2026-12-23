# Automation: the helper agents and the GitHub workflows

This page explains what runs on its own in this project and what you still decide yourself.

## The four helper agents (Claude Code)

They live in `.claude/agents/`. In Claude Code, ask for one by name, for example
"use the reviewer on this branch".

| Agent | What it does | What it may change |
|---|---|---|
| **developer** | Builds features and fixes bugs, following `AGENTS.md` and `docs/GUIDE.md`. Always adds tests for new rules, and runs the checks before it says it is done. | Code and tests. It does not commit or push. |
| **tester** | Runs every check: tests, lint/type check, build, and the app's checks. Writes missing tests and reports each failure with the error and the file. It never weakens a test to make it pass. | Test files only. It does not fix product code. |
| **reviewer** | Reads a change like a senior developer. Looks for bugs, security holes (who can touch offers, bookings, reviews, KYC files and admin pages), missing database migrations, and slowness on mobile internet. Gives a list, most serious first. | Nothing. It only reads and reports. |
| **deployer** | Prepares a release: what changed, which database migrations run and whether they are safe, the settings needed, and deploy and rollback notes in `docs/releases/`. | Only the release notes. It never deploys, merges or pushes on its own. |

`.claude/settings.json` backs this up. Claude Code always asks you first before any
`git push`, PR merge, GitHub release, workflow run or production database migration, in every
session and for every agent. It also keeps Claude away from `.env` and the private KYC files.

## The three GitHub workflows

They live in `.github/workflows/`.

- **`ci.yml`: checks every pull request once, and every push to `main`.** It installs everything and runs the lint and
  type check (`npm run lint`), all tests (`npm test`), the website build, and the app's lint and
  type check. The final check is called **CI passed**. With branch protection on (below), a PR
  cannot be merged until it is green.
- **`claude.yml`: Claude on GitHub.** Write `@claude` in an issue, a PR comment or a PR review,
  and Claude replies there. It can answer questions, review the PR, or push a fix to a
  branch. It uses your Claude subscription, not an API key. Each run is limited to 10 turns and
  30 minutes. Only you and collaborators can start it.
- **`deploy.yml`, "Release to production":** a button you press in GitHub (Actions → Release
  to production → Run workflow). Hostinger deploys the `production` branch, so **merging into
  `main` does not change the live site**. The button asks you to confirm two things: you backed up
  the database, and you ran its migrations. It checks that CI passed, then moves `production` to
  the latest `main`, and Hostinger builds and restarts. It needs no secrets and never
  force-pushes.
- **Safety net in the build (`scripts/check-migrations.mjs`):** on Hostinger, with
  `CHECK_MIGRATIONS=1`, the build first asks the database whether it has every migration. If
  not, the build stops, so the new code does not go live against an old database.

## One-time setup on GitHub

1. **Claude on GitHub:**
   - Install the Claude GitHub app on this repo: run `/install-github-app` in Claude Code, or go to
     github.com/apps/claude.
   - Run `claude setup-token` on your computer. It prints a token for your subscription.
   - Add that token in GitHub at Settings > Secrets and variables > Actions > New repository
     secret, with the name `CLAUDE_CODE_OAUTH_TOKEN`.
2. **Deploy safely (do this once, in this order):**
   1. On GitHub, create the branch `production` from `main`. Use the branch menu on the Code tab:
      type `production`, then choose "Create branch production from main".
   2. In hPanel, open your website → the Node.js app's **deployment / Git settings**. Change the
      branch from `main` to **`production`** and save. Exact names can differ a little in
      Hostinger's panel; the setting is the branch the site is built from.
   3. In hPanel, under **Environment variables**, add `CHECK_MIGRATIONS` with the value `1`, and
      save.
   4. Optional: at Settings → Environments → **production**, turn on "Required reviewers" and
      add yourself. Every release then waits for your click.
   - From then on, release with the checklist in `docs/GUIDE.md` §24: backup, migrate, then
     the **Release to production** button.

## Protect the `main` branch

On GitHub, go to Settings > Branches > Add branch protection rule, with the branch name pattern `main`.
Turn on:

- **Require a pull request before merging**
  - **Require approvals: 1**
  - **Dismiss stale pull request approvals when new commits are pushed**
- **Require status checks to pass before merging.** Search for and add **CI passed**. It shows up
  after CI has run once on a PR.
  - **Require branches to be up to date before merging**
- **Do not allow bypassing the above settings.** This rule covers admins too.
- Leave **Allow force pushes** and **Allow deletions** off.

Together these block direct pushes to `main`: every change has to come through a PR.

Note: GitHub does not let you approve your own pull request. If you work alone, either add a
collaborator who approves, or leave "Do not allow bypassing" off so you, as admin, can merge
your own PRs once CI is green.

## What you still approve yourself

- Every push and every merge into `main`.
- Every PR: the 1 approval.
- Every release to the live site: you press the button, after the backup and the migration.
- Running database migrations on the live database.
- Anything Claude suggests on GitHub: it opens or updates branches and PRs, and you merge them.
