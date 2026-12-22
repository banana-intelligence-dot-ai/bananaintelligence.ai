# bananaintelligence.ai

**The website for [Banana Intelligence](https://bananaintelligence.ai), Nate Peace's app studio.** It shows each app, what it does, and where to get it.

[<img src="og-2026-11b.png" alt="A card reading We build small apps that make your day easier, beside screens from DayStart, Plain Ballot, and other apps." width="720">](https://bananaintelligence.ai)

It's plain HTML with no framework, and it runs without a build. The code is here for anyone who wants to see how the site is made.

## Run it on your computer

You need Python 3 and Git:

```sh
git clone https://github.com/banana-intelligence-dot-ai/bananaintelligence.ai
cd bananaintelligence.ai
python3 -m http.server
```

Open http://localhost:8000.

## Where things are

- `index.html`: the home page, with its styles and scripts inside
- `what-we-make/`, `how-we-build/`, and `releases/`: the other pages
- `data/apps.json`: each app's status and one-line description. After you change it, run `node tools/status.mjs` (needs [Node.js](https://nodejs.org)) to copy the new text into the pages.
- `agents.md` and `llms.txt`: a summary of the studio and its apps for AI agents

Looking for the apps' code? See [our other public repos](https://github.com/banana-intelligence-dot-ai).

Something wrong on the site? [Open an issue](https://github.com/banana-intelligence-dot-ai/bananaintelligence.ai/issues).

## License

MIT. See [LICENSE](LICENSE).
