# Chatrospectiva

**Your 2026 with ChatGPT, Claude or Gemini, as a video with music for your stories.** Free, no sign-up, nothing to install.

[**Open the web app**](https://crystalhawkxxx.github.io/chatrospectiva/) · [Leer en español](README.md)

<img src="docs/ejemplo.gif" width="270" alt="Sample video made with invented data">

> The interface, the prompt and the video are in Spanish for now.

## How it works

1. Open the site on your phone or computer and pick your AI.
2. Tap **Copiar prompt** and paste it into a new chat with your AI.
3. Copy the reply, paste it into the site and tap **Crear mi vídeo**.
4. Check the text, remove anything private, then tap **Descargar historia** (download) or **Compartir** (share).

Your AI needs memory or chat history turned on.

## Can I trust the data?

- **Prompt mode** (ChatGPT, Claude, Gemini, Copilot) shows topics, a word and a moment of the year, a profile and a challenge. It is what the AI remembers and it can be wrong. It never asks for numbers, because an AI cannot count your chats and would make them up.
- **Claude export mode** reads the ZIP from your claude.ai data export and calculates messages, active days, streaks and more from your messages.

## Privacy

Everything runs in your browser: no server, accounts, cookies or analytics. The published site blocks connections to other sites with a Content Security Policy. The AI you paste the prompt into does read it, under its own terms. Check the video before you post it.

## Development

Requires Node 22.12 or later.

```
npm install
npm run dev
npm test
```

## License

[MIT](LICENSE). Uses React and Three.js (MIT), Mediabunny (MPL-2.0) and the Bricolage Grotesque typeface (OFL-1.1).

Independent, unofficial project. Not affiliated with OpenAI, Anthropic, Google, Microsoft, Meta or Spotify. Trademarks belong to their owners.
