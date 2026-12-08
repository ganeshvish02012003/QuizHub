# QuizHub

QuizHub is a React and Express learning app with topic-wise theory lessons,
rich text formatting, HTTPS-linked inline diagrams, optional YouTube class
videos, timed multiple-choice quizzes, server-scored attempts, answer review,
search, categories, and creators for both quizzes and theory. Quizzes, theory
lessons, and attempt scores are stored in MongoDB. Starter quizzes are added
automatically when the database has no quizzes.

## Run locally

1. Configure `backend/.env` with `MONGO_URI`, `JWT_SECRET`, `PORT`, and
   `FRONTEND_URL`. `MONGO_DNS_SERVERS` is optional and can override the
   machine's DNS servers for MongoDB SRV lookups.
2. Start the API:

   ```sh
   cd backend
   npm install
   npm run dev
   ```

3. In another terminal, start the frontend:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

Vite proxies `/api` requests to `http://localhost:8080` when `VITE_API_URL` is
not set. To use a deployed API locally, copy `.env.example` to `.env`.

For a Render Static Site, set the `VITE_API_URL` environment variable to the
backend service URL. Set the backend service's `FRONTEND_URL` to the Static
Site origin (the `https://` URL without a trailing slash) so the API's CORS
policy allows the frontend. Keep the backend's `JWT_SECRET` stable across
deploys; production authentication cookies are secure, cross-site, and
partitioned for browsers that restrict third-party cookies.
