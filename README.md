# FieldKit Nepal

I've attached FIELDKIT_v2.zip, the newest version of FIELDKIT, an offline-first household survey app for field teams in rural Nepal. Use it as the reference and keep what you have already built.

First, open the zip and list what differs from the current project. Then do these in order:

1. Fix every "404 Not Found". Click through every menu link and button and make sure each one works.
2. Add sample data, clearly marked as sample, with a button to remove it. Never sync it to the cloud.
3. Under Community Needs, add "Report a problem": village, category, description. Let me mark problems solved or delete them.
4. Make surveys and problems work offline: save in IndexedDB, keep them after refresh, sync when the internet returns.
5. Use Lovable Cloud for sign-in and database, with the migrations in supabase/migrations. Keep row level security.

Design: clean and human-made. Forest green #173B32, emerald #16A37B, thin borders, simple charts, very little text. No gradients, emojis or heavy animation. It must work well on a phone.

After each step, test it and tell me what works and what doesn't. If you are running low on credits, finish the current step and stop with a short list of what's left.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f83a07a2-fa9d-42d0-8912-3fc088613094).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
