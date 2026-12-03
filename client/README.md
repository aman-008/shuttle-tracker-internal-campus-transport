# Shuttle Tracker frontend

The frontend is a React application built with Vite and TypeScript. It uses React Router, Tailwind CSS, Axios, Zustand, Lucide, Leaflet, and Recharts.

## Development

Run from the repository root with `npm run dev`. Vite is available at `http://localhost:5173`; requests under `/api` are proxied to the Express API at `http://localhost:3001` by default.

The API owns authentication, authorization, validation, and persistence. The browser uses its HttpOnly session cookie; the Zustand store keeps only the current user in memory and does not persist session credentials.

## Production

Build and start from the repository root with `npm run build` and `npm start`. Express serves the Vite output from `client/dist` and continues to handle `/api` requests. On Render, Express uses the platform-provided `PORT`; `API_PORT` remains the local/default fallback.
