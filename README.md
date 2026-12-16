# SplitGrid

Expo mobile app for shared expenses, friends and group activity with real-time updates and analytics.

## How updates reach the dashboard

Open a project from the Projects tab, then use Activity to review changes. The app remembers the last menu you visited. A signed-in session connects to the socket service for group updates, expense comments, friend changes and notifications.

```mermaid
flowchart LR
  A[Expo Router screens] --> B[TanStack Query]
  B --> C[Axios]
  C --> D[SplitGrid API]
  D -->|Events| E[Socket listeners]
  E -->|Refresh data| B
```

## Run locally

Install Node.js, npm and an Expo SDK 54 compatible client. The mobile app needs a running SplitGrid backend for sign-in and shared data.

```sh
git clone https://github.com/nitinpatel2032/splitgrid-mobile.git
cd splitgrid-mobile
npm install
npm run start:lan
```

The API defaults to `http://localhost:5000/api/v1`. On a phone, set `EXPO_PUBLIC_API_URL` in `.env.local` to a reachable API base URL including `/api/v1`, then restart Expo. Production builds require HTTPS. Keep credentials out of public environment variables.

Use `npm run web` for the browser or `npm start` for a tunnel to the Expo development server. The backend must still be reachable separately.

## Code map

- [Startup routing](src/app/index.tsx) checks authentication and restores navigation.
- [Root layout](src/app/_layout.tsx) connects the query client, theme and socket listeners.
- [Live updates](src/hooks/useWebSockets.ts) handles events for the current session.
- [HTTP client](src/services/api.ts) configures requests to the backend.
