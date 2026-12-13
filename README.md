# Mission 480+ (MERN)

## Deploy
1. MongoDB Atlas: create a free cluster and a database user. Under Network Access allow 0.0.0.0/0. Copy the connection string and put `/mission` before the `?`.
2. Push this folder to a PRIVATE GitHub repo (it contains your brother's photo).
3. Render: New > Blueprint, pick the repo, then enter MONGODB_URI, STUDENT_PASSWORD and GUARDIAN_PASSWORD. Use long passwords.
4. Open the Render link. Log in as `student` or `guardian`.

## Run locally
Put the three variables in `.env`, run `npm install`, then `npm run api` and `npm run web` in two terminals.
