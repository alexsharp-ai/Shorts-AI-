Backend Environment Setup
=========================

1. Duplicate `.env.example` to `.env` inside `backend/` or set variables in the project root `.env`.
2. Set `OPENAI_API_KEY` to your OpenAI key.
3. (Optional) Set `OPENAI_MODEL` (defaults to `gpt-4o-mini`).

Run Dev Server
--------------

```
npm run dev
```

Script Generation Endpoint
--------------------------

POST /scripts
Body: `{ "projectId": string, "idea": string, "tone": string }`
Returns: `{ script: string }`

If no key is present a deterministic demo script is returned.
