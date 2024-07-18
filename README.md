# Secrets Management Automation 🔐

Automated rotation for HashiCorp Vault and AWS Secrets Manager. Rotates secrets, keeps logs, sends alerts. Built because manually rotating prod secrets every 90 days was annoying.

## What it does

Rotates secrets in Vault and AWS Secrets Manager on a schedule. Keeps audit logs, makes compliance reports, sends alerts when stuff breaks (or works). Works pretty well for what it does.

## Features

- Automatic secret rotation for Vault & AWS Secrets Manager
- Multiple secret types: DB creds, API keys, tokens
- Configurable rotation policies
- Audit logging (queryable history)
- Compliance reports (JSON/PDF) 📊
- Slack & email notifications
- Health check endpoints
- CLI interface ⚡

## Quick Start

```bash
npm install
cp .env.example .env
# edit .env with your creds

npm run build
npm start
```

## Config

Set these in `.env`:

```bash
VAULT_ADDR=https://vault.example.com
VAULT_TOKEN=your-token
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret

# rotation settings
ROTATION_CHECK_INTERVAL=3600000  # 1 hour in ms
DEFAULT_ROTATION_DAYS=90

# alerts
SLACK_WEBHOOK_URL=https://hooks.slack.com/...
SMTP_HOST=smtp.gmail.com
ALERT_EMAIL=ops@example.com
```

## Architecture

```
┌─────────────┐
│  Scheduler  │──┐
└─────────────┘  │
                 ├──> Rotation Engine ──> Vault API
┌─────────────┐  │                    └─> AWS SDK
│   CLI Tool  │──┤
└─────────────┘  │
                 ├──> Audit Logger ──> Log Storage
┌─────────────┐  │
│  HTTP API   │──┘
└─────────────┘       └──> Compliance Reporter
                           └──> Alert System
```

## Usage

### CLI

```bash
# list all secrets
npm run cli -- list

# rotate specific secret
npm run cli -- rotate --id db-prod-password

# generate compliance report
npm run cli -- report --format pdf --output report.pdf

# check rotation status
npm run cli -- status
```

### API

Start server: `npm start`

```
GET  /health              - Health check
GET  /secrets            - List managed secrets  
POST /secrets/:id/rotate - Force rotation
GET  /audit              - Query audit logs
GET  /compliance/report  - Generate report
```

## Secret Types

- Database creds (PostgreSQL, MySQL, MongoDB)
- API keys
- OAuth tokens  
- SSH keys
- TLS certs (experimental - kinda works)

## Rotation Strategies

- **Time-based**: Rotate after N days
- **Event-based**: Rotate on trigger
- **Immediate**: Force rotation now

## Dev

```bash
npm run dev        # watch mode
npm test          # run tests (coverage ~60%)
npm run lint      # eslint check
npm run build     # compile typescript
```

## TODO

- [ ] Add GCP Secret Manager support
- [ ] Fix TLS cert rotation (it's tricky)
- [ ] Add metrics endpoint
- [ ] Better error recovery
- [ ] Custom rotation hooks
- [ ] Web UI maybe (low priority)

## Notes

Vault integration was harder than expected - their API docs for dynamic secrets are confusing. AWS SDK is straightforward though.

Audit logs in local JSON files, should move to DB for prod but works for now.

PDF generation uses puppeteer which adds ~200MB. JSON reports work fine if you don't need PDFs.

Had some issues with timezones in the scheduler - fixed but might need more testing.

## License

MIT