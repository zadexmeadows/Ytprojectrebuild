# Web app

Next.js App Router console using a session-cookie API client, TanStack Query cache and authenticated Server-Sent Events.

Routes include login, dashboard, streams and detail, live chat, users and profile, sessions, message search, exports, reports, notifications, settings, audit logs and system health.

Mutations fetch CSRF tokens as needed and include session credentials. Realtime events invalidate related query groups. Dates use the configured timezone when available and otherwise default to Asia/Karachi. Firebase notifications are optional; private credentials are never read by the client.

Vitest is configured for future tests under tests/.
