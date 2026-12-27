# Chatrospectiva

**Your 2026 with ChatGPT, Claude or Gemini, as a video with music for your stories.** Free, no sign-up, nothing to install.

[**Open the web app**](https://crystalhawkxxx.github.io/chatrospectiva/) · [Prompt for Claude](PROMPT.md) · [Leer en español](README.md)

<img src="docs/ejemplo.gif" width="270" alt="Sample video made with the web app and invented data">

> The prompt, the web app and the video are in Spanish for now.

## How it works

**ChatGPT, Gemini or Copilot:** open the web app, copy its prompt, paste it into your AI, then paste the reply back. Your browser makes the video. The AI only writes text, so it does not use up its tool limits.

**Claude:** paste [this longer prompt](PROMPT.md) into a new chat and download the video from the chat. It includes a short Python program that the AI fills in and runs. It also works as a ChatGPT prompt, but a real test on a free account hit the data analysis limit before the video was finished.

## Can I trust the data?

- **Prompt mode** (ChatGPT, Claude, Gemini, Copilot) shows topics, a word and a moment of the year, a profile and a challenge. It is what the AI remembers and it can be wrong. It never asks for numbers, because an AI cannot count your chats and would make them up.
- **Export mode** reads the ZIP from your ChatGPT or Claude data export and calculates messages, active days, streaks and more. It can also show your longest chat, time spent thinking, web use and how often it told you that you were right, plus images, voice messages and emojis for ChatGPT. Claude videos get their own clay look. Free accounts can export too. ChatGPT can take up to 7 days to send it.

## Privacy

Everything runs in your browser: no server, accounts, cookies or analytics. The published site blocks connections to other sites with a Content Security Policy. The AI you paste the prompt into does read it, under its own terms. Check the video before you post it.

Found a security problem? Report it privately as described in [SECURITY.md](SECURITY.md). Issues are public, so never paste your conversations there.

## Development

Requires Node 22.12 or later.

```
npm install
npm run dev
npm test
```

## License

[MIT](LICENSE). Uses React and Three.js (MIT), Mediabunny (MPL-2.0) and the Bricolage Grotesque and Source Serif 4 typefaces (OFL-1.1).

Independent, unofficial project. Not affiliated with OpenAI, Anthropic, Google, Microsoft, Meta or Spotify. Trademarks belong to their owners.
