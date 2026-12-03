# Shuttle Tracker

Shuttle Tracker is a college-project demonstration of an internal campus transport workspace for Lovely Professional University. It provides separate student and administrator interfaces backed by MongoDB.

> **Demonstration notice:** Vehicle movement is simulated by the server. This project does not collect real GPS locations or provide real-time vehicle tracking.

## Architecture

- **Frontend:** React 19, Vite, TypeScript, React Router, Axios, Zustand, Leaflet
- **Backend:** Express 5, Mongoose, bcryptjs
- **Database:** MongoDB
- **Authentication:** HttpOnly, SameSite session cookies stored as hashed tokens in MongoDB
- **Styling:** Responsive CSS dashboard
- **Deployment:** One Render web service; Express serves the Vite build and `/api/*`

The frontend polls the API for student data and refreshes live-map data every 15 seconds. The backend calculates sample vehicle positions along configured route stops every 15 seconds. Vite proxies `/api/*` to Express during local development; in production both are served from the same origin.

## Features

- Student registration and sign-in
- Role-protected student and administrator workspaces
- Campus dashboard, routes, stops and timetable
- Saved favourite routes and stops
- Crowd and delay reporting
- Published campus notifications
- Admin fleet, route, stop, schedule and account management
- Report review, analytics and campus settings
- Responsive desktop and mobile navigation
- Loading, retry, empty and form error states

## Demo accounts

The demo student account is seeded automatically:

| Role | Email | Password |
|---|---|---|
| Student | `student@campus.demo` | Configure through the `DEMO_STUDENT_PASSWORD` secret |
| Administrator | Configure through `ADMIN_EMAIL` | Configure through `ADMIN_PASSWORD` |

Do not publish real administrator or database passwords. Demo credentials are demonstration values only.

## Local setup

Requirements: Node.js 24 and a reachable MongoDB database.

1. Install dependencies:

   ```sh
   npm ci
   npm ci --prefix client
   ```

2. If `server/.env` does not already exist, create it without overwriting an existing file:

   ```sh
   cp -n server/.env.example server/.env
   ```

3. Set these values in `server/.env`:

   ```text
   MONGODB_URI=<your MongoDB connection string>
   ADMIN_EMAIL=<demo administrator email>
   ADMIN_PASSWORD=<demo administrator password>
   DEMO_STUDENT_EMAIL=student@campus.demo
   DEMO_STUDENT_PASSWORD=<demo student password>
   ```

Use a MongoDB database user with read/write access and a unique administrator password of at least 12 characters.

Use a local or staging database for development. The existing API runs seed/bootstrap upserts on startup; do not start it against production for local checks.

4. Start the application:

   ```sh
   npm run dev
   ```

5. Open `http://localhost:5173`.

Vite uses port `5173`; the Express API uses port `3001` by default. Vite's development proxy keeps browser API requests under the same origin.

## Validation

```sh
npm run build
npm run lint
node --test server/*.test.js
```

## Deployment

Configure `MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optional demo account variables as secret environment values. Render builds the Vite frontend and Express serves it alongside the API. Add the deployment IP to MongoDB Atlas Network Access.

Never place MongoDB credentials or administrator passwords in frontend environment variables or browser storage. Production session cookies require HTTPS.

## Demonstration checklist

- [ ] Start both frontend and backend.
- [ ] Sign in with the administrator account.
- [ ] Verify Overview, shuttles, routes, stops, schedules, users, reports, analytics and settings.
- [ ] Create, edit and delete one demonstration route or stop, then restore the sample data if needed.
- [ ] Sign out and sign in with `student@campus.demo`.
- [ ] Verify the dashboard, live map, routes, stops, timetable, favourites and notifications.
- [ ] Save one favourite stop and one favourite route.
- [ ] Submit a crowd or delay report and resolve it as the administrator.
- [ ] Open the live map and explain that shuttle icons move through a server-side simulation.
