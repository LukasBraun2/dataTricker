# dataTricker

**dataTricker is a browser extension that hides your real interests under fake browsing.**

Ad networks, search engines and shops build a profile of you from what you search, click and watch. dataTricker mixes made-up activity into your real browser profile so that profile is less accurate. In one muted background tab it searches, opens a result, scrolls, follows a link or two, and leaves, a few times an hour.

It works like [chaff](https://en.wikipedia.org/wiki/Chaff_(countermeasure)), the strips of foil aircraft release to confuse radar.

**[Add to Firefox](https://addons.mozilla.org/en-US/firefox/addon/datatricker/)**

Works in **Chrome, Edge and Firefox** (Manifest V3). No servers, no accounts, no tracking: everything runs and stays in your browser.

---

## What it's for

- **Blurring your ad profile.** Your real interests get mixed with steady fake hobbies, so ad targeting and "people like you" guesses get less precise.
- **Looking price-sensitive.** About half the decoy sessions act like a bargain hunter, which may get you shown more discounts and coupons.
- **Sending an opt-out signal.** Every request carries [Global Privacy Control](https://globalprivacycontrol.org/) (`Sec-GPC: 1`). In some places, such as California, many companies are legally required to honor it.
- **Optional background learning.** A muted tab can play positive educational YouTube videos all day, which pulls your YouTube recommendations toward science, history and nature.

## Features

- **Decoy interests.** dataTricker picks three made-up hobbies (gardener, birder, baker, astronomer, retro gamer and so on) and keeps each one for 4 to 14 days. A steady false interest is harder to filter out than random noise.
- **Bargain hunter.** By default about 50% of sessions search for coupons, clearance and refurbished goods, sorted lowest price first.
- **Human-like timing.** Sessions are spread across your active hours at random intervals, not on a fixed timer.
- **Long, positive videos.** When YouTube decoys are on, searches can lean toward uplifting videos over 20 minutes, and a decoy that lands on a video stays 5 to 20 minutes.
- **Background learning tab** (off by default). Keeps one muted tab playing educational YouTube videos one after another during active hours.
- **Keeps your history clean.** Decoy pages are removed from your browser history, unless you had already visited them yourself.
- **Activity log.** The popup shows every decoy search and page, and the hobbies dataTricker is currently pretending to have.

### What it won't do

- **Click ads.** That costs advertisers money and can count as click fraud.
- **Act on your accounts.** It never adds to cart, buys, bids, posts, logs in, follows, likes or fills in forms. Links that look like they might do any of that are skipped.
- **Get around bot checks.** If a site shows a CAPTCHA, dataTricker leaves that site alone for 24 hours.
- **Fake sensitive interests** such as health, politics, religion or debt, because a false signal there could hurt you.
- **Run in private/incognito windows.**

---

## Getting it running

**On Firefox, the easiest way is to install it from Mozilla: [Add to Firefox](https://addons.mozilla.org/en-US/firefox/addon/datatricker/).** Then skip to [Turn it on](#3-turn-it-on).

For other browsers, or to run it from source, follow the steps below. You don't need to build anything. The extension is plain JavaScript and loads straight from the `extension` folder.

### 1. Get the code

Either clone the repository:

```bash
git clone https://github.com/LukasBraun2/dataTricker.git
```

or, on the GitHub page, click **Code → Download ZIP** and unzip it somewhere you'll keep it. The browser loads the extension from that folder, so don't delete or move it afterwards.

### 2. Load it into your browser

#### Chrome, Edge, Brave and other Chromium browsers

1. Go to `chrome://extensions` (Edge: `edge://extensions`).
2. Turn on **Developer mode** (top right in Chrome, left sidebar in Edge).
3. Click **Load unpacked** and select the `extension` folder inside the project (the one that contains `manifest.json`).
4. Optional: click the puzzle-piece icon in the toolbar and pin **dataTricker** so it's easy to reach.

Chrome may show a "Disable developer mode extensions" notice when it starts. Click away from it to keep dataTricker running.

#### Firefox (temporary, for trying it out)

1. Go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and select `extension/manifest.json`.

Firefox removes temporary add-ons when it closes. Firefox 140 or newer is required.

#### Firefox (permanent)

Most people should just use [Add to Firefox](https://addons.mozilla.org/en-US/firefox/addon/datatricker/). The steps below are only for signing your own modified build.

Release versions of Firefox only keep add-ons signed by Mozilla. Signing is free, and the add-on doesn't have to be listed publicly.

1. Create a developer account at <https://addons.mozilla.org/developers/>.
2. Choose **Submit a New Add-on**, pick **On your own** as the distribution, and upload `dataTricker.zip`.
3. Download the signed `.xpi` file and open it in Firefox (or drag it onto a Firefox window).

If Mozilla says the add-on ID is already taken, change `browser_specific_settings.gecko.id` in `extension/manifest.json` to something unique (for example `datatricker@yourname.example`), rebuild the zip (see [Packaging](#packaging)) and upload again.

### 3. Turn it on

1. Click the dataTricker icon in the toolbar.
2. If you see **Allow access to websites (required)**, click it and accept. dataTricker needs this to read search results and follow links in its own tab.
3. Tick **Running**.

Nothing happens until you do this; dataTricker is off when first installed. To see it work straight away, click **Run a session now** and watch the new muted tab. The log at the bottom of the popup shows what it did.

dataTricker only runs while your browser is open.

---

## Settings

All settings are in the popup and are saved as soon as you change them.

| Setting | Default | What it does |
| --- | --- | --- |
| Running | off | Starts and stops dataTricker. |
| Decoy sessions per day | 20 | How many decoy sessions to run per day (1–60). Each one is a search plus 1–3 clicks. |
| Bargain-hunter share (%) | 50 | Share of sessions that hunt for deals instead of following a fake hobby. |
| Active hours (24h) | 8 to 23 | When dataTricker may run. Can wrap past midnight (e.g. 22 to 2). Setting both to the same hour means all day. |
| Amazon and eBay region | .com | Which Amazon and eBay store to use (.com, .co.uk, .de, .ca, .com.au, .fr, .it, .es). |
| Keep decoys out of my browser history | on | Deletes decoy pages from your browser's history. Pages you had already visited yourself are left alone. |
| Feed decoys to | Google, Bing, Amazon, eBay | Which sites get decoy searches. YouTube and Walmart (US only) are off by default. |
| Long videos | on | YouTube searches favor videos over 20 minutes. |
| Positive, uplifting videos | on | Adds words like "wholesome" or "relaxing" to YouTube decoy searches. |
| Keep a muted tab playing educational videos | off | Opens the background learning tab described above. |

**Tip:** if you click on the decoy tab, dataTricker treats it as yours and stops using it. If you close the video tab, videos pause for 30 minutes.

## Customizing

The fake hobbies, search phrases, shopping items, sites and video topics are all in [`extension/data.js`](extension/data.js):

- `PERSONAS`: the fake hobbies. Each has `topics` (things to read about), `products` (things to shop for) and `sites` (sites to visit directly). Add your own or remove ones that are too close to your real interests.
- `FRUGAL`: products and search templates for the bargain hunter.
- `EDU_VIDEOS`: topics for the background learning tab.
- `UPLIFTING`: words added to YouTube searches when "positive videos" is on.
- `DEFAULTS`: the default settings.

After editing, reload the extension: click the reload icon on dataTricker's card in `chrome://extensions`, or **Reload** in Firefox's `about:debugging` page.

Please keep sensitive topics (health, politics, religion, sexuality, money trouble) out of your personas. They can be used against you.

---

## Limits and risks

Please read these before turning it on.

- **It blurs your profile; it doesn't erase it.** Purchases, location, logins, card data and data brokers are unaffected, and a company that looks hard enough may be able to filter the decoys out.
- **It can't promise lower prices.** Most prices are the same for everyone, and where they are personalized the rules are secret. Looking price-sensitive may earn you coupons, or do nothing.
- **It may break site terms of service.** Automated searches can go against the terms of Google, Amazon and others. Expect an occasional CAPTCHA. Account restrictions are possible, so untick any site whose account you can't afford to risk.
- **Your recommendations will get worse** on the sites you tick. That is the point.
- **Videos may not start** in a tab you have never looked at, because Chrome and Firefox hold playback there. If the log says so, click the muted video tab once, then switch back.
- **The background video tab changes your YouTube recommendations** toward educational content.
- **History cleaning is local.** "Keep decoys out of my history" cleans this browser only, not Google's or Amazon's own records of your activity.
- **It uses some bandwidth and CPU**, mostly when the background video tab is on.

## Permissions

| Permission | Why |
| --- | --- |
| Access to all websites | To read links on search result pages and follow them in dataTricker's own tab. |
| `scripting` | To scroll and read links in the decoy tab. It never touches your other tabs. |
| `history` | To remove decoy pages from your history. |
| `storage` | To save your settings, the current fake hobbies and the activity log. |
| `alarms` | To schedule the next session. |
| `declarativeNetRequest` | To add the Global Privacy Control header to requests. |

No data leaves your browser except the decoy browsing itself.

---

## Development

### Requirements

- [Node.js](https://nodejs.org/) 22 or newer, only for running tests. There are no dependencies to install.

### Running the tests

```bash
npm test
```

The tests cover the pure logic in `extension/lib.js`: settings validation, scheduling, persona rotation, session planning, link safety and video progress.

### Project layout

```
dataTricker/
├── extension/          The extension itself (load this folder)
│   ├── manifest.json   Extension manifest (Manifest V3, Chrome + Firefox)
│   ├── background.js   Service worker: runs sessions and the video tab
│   ├── lib.js          Pure logic (planning, link safety, timing), unit tested
│   ├── data.js         Personas, search terms, sites, defaults
│   ├── popup.html/.js  The toolbar popup
│   └── gpc.json        Rule that adds the Sec-GPC header
├── test/lib.test.js    Unit tests
├── dataTricker.zip     Packaged extension for Firefox signing
└── package.json
```

### Packaging

`dataTricker.zip` must contain the files of the `extension` folder at its top level, not the folder itself. After changing anything, rebuild it from inside the folder:

```bash
cd extension
zip -r ../dataTricker.zip .
```

On Windows PowerShell:

```powershell
Compress-Archive -Path extension\* -DestinationPath dataTricker.zip -Force
```
