# Deployment notes

FieldPro includes a local setup and a Docker Compose stack. A shared demo needs a Node.js process, a MongoDB instance and a worker. Static hosting alone cannot serve the API.

## Local and Docker

Use Node 24.12 or newer with MongoDB. Follow README.md or run docker compose up --build with ports 4173 and 27017 free. Compose exposes both services on loopback only. Keep the database volume across restarts. The web container serves a prebuilt client and the separate worker connects to the same database. No external provider credentials are needed at runtime.

## Running a hosted demo

1. Prepare an isolated MongoDB database, private storage and an HTTPS reverse proxy. Restrict database access to the web and worker identities. Use the host's secret store for MONGO_URI. Files are private MongoDB documents, so include the files collection in backups.
2. Set MODE=public-demo, DB_NAME=fieldpro_demo_hosted, NODE_ENV=production, BASE_URL to the exact HTTPS origin with no trailing slash, HOST to the private listener address and PORT to the internal port. Use SESSION_HOURS=12 or less. Public demo rejects password login, signup and real invitations. Isolated fixture switching, sandbox reset and clock advance remain available. Use fictional input only.
3. Run npm ci and npm run build. Start npm start. The server applies migration 1 before listening. Set SEPARATE_WORKER=1 when running npm run worker as a separate supervised process. Run a single worker. Check /api/v1/health and the platform heartbeat. The demo has no live payment or message callback endpoints.
4. For an empty rehearsal, use MODE=standard and DB_NAME=fieldpro_standard in a different database behind HTTPS. Sign up at /signup. Fixture provisioning, role switching, clock advance and demo resets are rejected. This remains a demo build. Standard mode does not deliver recovery emails or enable real billing.
5. Back up before changing schema, then test restoration into a separate restricted instance. For demo cleanup prefer the automatic visitor TTL. Do not run the local reset script against hosted environments.

## Checklist before sharing externally

- [ ] Rehearse deployment and rollback against synthetic data. Test HTTPS, cookie behavior, health checks, visitor isolation and access restrictions.
- [ ] Review public demo resource quotas, database size, private file validation, distributed rate limits, authorization and retention. Limit anonymous requests at the edge.
- [ ] Validate the correct worker and reminder behavior after failover. Review conflicts under load.
- [ ] Review privacy, accessibility and account recovery. Keep simulators labelled. Ensure sensitive records are excluded from logs and public screenshots.
- [ ] For real operations, replace the demo identity and recovery design, scale the company data model, harden media processing and run an independent production readiness review. The payment and outbound communication providers are simulators.

