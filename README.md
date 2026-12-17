# Fast & Affordable Recipe Platform

SQA Project (603490) — **Phase 2: Individual Implementation**  
Student: **Leen Ahmad** (`leenahmadabdalnabii-sketch`)

## Project Overview

A standalone web-based application designed for university students and individuals with limited time or budgets to discover, share, and manage fast and affordable recipes.

### User Roles (RBAC)
- **Visitors:** Browse recipes and view full details (ingredients, prep time, estimated cost, cooking instructions).
- **Registered Users:** Register, log in, submit new recipes, and edit or delete **only their own** recipes via their personal dashboard.
- **Administrators:** View all submitted recipes with submitter details, edit any recipe when necessary, and manage user accounts.

## Repository Structure

```text
/src                                 Application source code (API, RBAC auth, recipe service, MongoDB store)
/tests                               Unit & authorization tests (with LCOV coverage)
/docs                                SQA plan summary, traceability matrix, and implementation notes
/.github/workflows/quality.yml       CI quality pipeline (build, tests, coverage, SonarQube, Docker, Trivy)
/.github/ISSUE_TEMPLATE/             Defect report & change-request issue templates
/.github/pull_request_template.md    Pull request checklist (including AI-use disclosure)
/.github/CODEOWNERS                  Change control reviewers
/.github/dependabot.yml              Automated dependency security updates
Dockerfile                           Multi-stage, non-root application image
docker-compose.yml                   Application + MongoDB stack with healthchecks and volumes
sonar-project.properties             SonarQube Cloud configuration
CHANGELOG.md                         Semantic versioning release changelog
```

## Quick Start

### Run Locally (Node.js 22+)
```bash
npm run build
npm run test:coverage
npm start
```

### Run with Docker Compose (App + MongoDB)
```bash
docker compose up --build -d
docker compose ps
```
Open `http://localhost:3000` in Chrome, Firefox, or Edge.
