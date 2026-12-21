# Deployment notes

Arena is not deployed by this project task. The app needs a configured MongoDB database and session secret before a deployment can serve authenticated publishing and account features.

## Environment variable names

- `MONGODB_URI`
- `MONGODB_DB` (optional)
- `ARENA_SESSION_SECRET`

Set values in the hosting provider's environment settings. Keep credentials out of source control and logs.

## Local checks

```powershell
npm run lint
npm run build
npm test
```

The local development server starts with `npm run dev`; open `http://localhost:3000/en` for the English feed or `/ta` for Tamil.
