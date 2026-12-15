# Spoiler Shield

A Microsoft Edge (Chromium, Manifest V3) extension that hides spoilers for any topic from your social media feeds for a limited time. Built for avoiding *Avengers: Doomsday* spoilers, but it works for any film, show or game.

It has two layers:

1. **Keyword shield** (always on, works offline): blurs posts that match your keyword list.
2. **AI judge** (optional): checks movie-related posts that don't match a keyword, and learns new keywords as it goes.

When the timer ends, the shield switches itself off.

## Supported sites

X (Twitter), Reddit, Facebook, Instagram, YouTube, TikTok and Threads, on desktop browsers.

Mobile apps are not supported, because apps don't let extensions change what's in your feed. Use each app's built-in mute or hidden-words tools there.

## Install (Edge)

1. Unzip the project so you have a folder containing `manifest.json`.
2. Open `edge://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the folder.
5. Pin the extension from the puzzle-piece menu.

Keep the folder in a permanent location. If you move or delete it, Edge removes the extension.

## Quick start

1. Click the extension icon.
2. Enter a **Topic to protect** (for example `Avengers: Doomsday`).
3. Set the **Hours** (default 48).
4. Review the keyword list (one per line) and click **Save**.
5. Click **Start**.
6. Reload any tabs that were already open. The shield only works on pages loaded after it starts.

Posts that match are blurred and covered with a "Hidden by Doomsday Shield" label and a **Show anyway** button.

## Popup controls

| Control | What it does |
|---|---|
| Start | Starts the shield for the chosen number of hours |
| +24h | Adds 24 hours to the timer |
| Reveal / stop | Turns the shield off and clears the AI cache |
| Topic to protect | Used by the AI judge and to detect related posts |
| Use AI judge | Turns the optional AI layer on or off |
| Provider / Model / Key | Chooses and configures the AI judge |
| Keywords | The list the keyword shield matches against |
| Clear keywords | Empties the list and the AI cache |

## AI judge (optional)

The AI judge is off by default. With it off, nothing is sent to any server.

With it on, posts that look related to the topic but don't match a keyword are blurred, sent to the model, and revealed again if judged safe. Results are cached. When the judge flags a spoiler it can also add up to three new keywords to your list.

### Providers

| Provider | Cost | Setup |
|---|---|---|
| Google Gemini | Free tier available, with rate limits | Create a key at `aistudio.google.com/apikey`, choose a model marked free on Google's pricing page, then enter the model ID and key |
| Ollama (local) | Free, runs on your PC | Install Ollama, run `ollama pull llama3.2`, set the environment variable `OLLAMA_ORIGINS` to `chrome-extension://*`, restart Ollama, then enter the model name. No key needed |
| Anthropic | Paid, billed by usage | Create a key at `console.anthropic.com`. The default model is `claude-haiku-5-5` |

Free tiers can change. Check the provider's current pricing and limits. Google may use free-tier prompts to improve its products, so don't rely on that tier for sensitive data. The extension only sends the text of public posts it is checking.

### Safe default

If the AI judge cannot answer (no key, no model, no internet, rate limit reached, Ollama not running), movie-related posts without a keyword match **stay blurred**. This can make your feed look over-blurred, but spoilers don't leak. To avoid it, finish the AI setup or untick **Use AI judge**.

On a network that only allows certain apps or sites, the keyword shield still works, because it runs inside the browser. Only the AI judge needs internet access.

## How it works

- `content.js` scans each page for posts, comments and video cards, and re-scans as new content loads.
- It reads the visible text plus image alt text and aria labels, and compares it to your keywords.
- Matching posts are covered with an overlay and blurred.
- `background.js` handles the AI calls, the cache, keyword expansion and the expiry timer.
- Settings are stored in the extension's local storage (`chrome.storage.local`).

## Limitations

- It reads text only. Thumbnails and images with no matching text can get through.
- It can't read what's said inside a video.
- Social sites change their page structure often, so a feed may stop being detected until the selectors are updated.
- The default keyword list is aggressive (it includes "avengers" and "rdj"), so expect some false hides.
- The API key is stored in the extension's local storage in plain form. Don't share the extension with a key saved in it.

## Using it for a new topic

1. Enter the new **Topic to protect**.
2. Click **Clear keywords** and add keywords for the new topic.
3. Set the hours, click **Save**, then **Start**.

## Troubleshooting

- **Nothing is blurred:** check that the popup says Active, then reload the tab.
- **Too much is blurred:** remove broad keywords, or turn the AI judge off or finish its setup.
- **To see errors:** open `edge://extensions`, click **Errors** on the extension, or open its service worker console.
- **After editing any file:** click the reload icon on the extension card, then refresh your tabs.
- **One site stops working:** its page structure probably changed. The selectors are at the top of `content.js`.

## Project files

| File | Purpose |
|---|---|
| `manifest.json` | Extension configuration, permissions and supported sites |
| `content.js` | Finds and hides matching posts on the page |
| `shield.css` | Styling for the blur and overlay |
| `background.js` | AI judge, cache, keyword expansion, timer |
| `popup.html` / `popup.js` | The settings and control panel |
