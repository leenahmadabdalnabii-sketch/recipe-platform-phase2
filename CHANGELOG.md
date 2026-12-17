# Changelog

All notable changes to the **Fast & Affordable Recipe Platform** project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]
- Pending quality-gate verification pull request (blocked and fixed) for Phase 2 (`IM5`).

## [1.0.0] - 2026-12-17
### Added
- Initial **Fast & Affordable Recipe Platform** web application (`src/`) supporting Visitors, Registered Users, and Administrators with Role-Based Access Control (RBAC).
- MongoDB repository layer with in-memory fallback for isolated unit testing.
- Automated unit, reliability, and authorization test suite (`tests/`) with LCOV coverage reporting.
- GitHub change-control governance: `CODEOWNERS`, Pull Request template, Defect Report template, Change Request template, and Dependabot configuration.
- Multi-stage, non-root `Dockerfile` and `docker-compose.yml` running the web app and MongoDB 7 with persistent storage and healthchecks.
- SonarQube configuration (`sonar-project.properties`) and GitHub Actions CI quality pipeline (`.github/workflows/quality.yml`) including build, test coverage, SonarQube scan, quality gate check, Docker build, Trivy image scan, and dependency review.
