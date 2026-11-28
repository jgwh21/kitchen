# Kitchen

Know what's in your fridge, freezer and cupboards, how much is left and when it expires, so
less food gets thrown away. It's a web app you install to the Home Screen of an iPhone or
Android phone. It's hosted free on GitHub Pages and there's no account or subscription.

## What it does

- **Add item** opens the camera. Photograph the label and **Claude reads it** for you: name,
  brand, type, pack size, use-by / best-before date and storage notes. Anything it fills in is
  tinted blue so you can check it before saving. What you type yourself is never overwritten.
  **Type it in** adds an item without a photo.
- Each item has a **type** (Dairy & eggs, Frozen, Fresh produce…), a **location** (Fridge –
  door, Freezer – drawer 2…), quantity, **how much is left** (Full, ¾, ½, ¼, nearly gone),
  expiry date, date opened and notes. Both lists can be changed in Settings. New items start
  in the location you used last.
- The list **sorts** by name (A–Z), expiry date, location, type, amount left or recently
  added, with headings when sorted by location, type or expiry. Search and filter by location
  or type.
- A banner shows what's **expired or due soon** (3 days by default, changeable). Tap it to see them.
- When something's finished, open it and tap **Used it up** or **Threw it away** (with Undo).
  Settings shows the running count, so you can see the waste going down.

## Ask: your kitchen assistant

Tap **Ask** at the top to chat with Claude about the kitchen you're looking at. For example:
- "What wine do I have, which vintages, and what's drinking well?"
- "I want to make burger sliders today. What do I have and what am I missing?"
- "What can I cook tonight with what's in the fridge?"
- "What's expiring soon, and how can I use it up?"

Claude sees the current item list (names, brands, types, locations, amounts left, expiry
dates, notes; no photos) and answers from it, using things that expire soonest first. Ask
follow-up questions in the same chat. It uses the same API key and model as label reading:
a question costs a fraction of a penny with Haiku.

- **Web search.** Claude searches the web when an answer depends on things that change or
  that it may not know well: vintage ratings and drinking windows, food recalls, a specific
  recipe, or anything you ask it to look up. Pages it used are listed under the answer as
  *Sources*. Each search costs about 1p with Haiku or 2–3p with Sonnet on top of the
  question: Anthropic charges $10 per 1,000 searches, and the results Claude reads are billed
  as input tokens. Claude does at most 3 searches per question, a starting limit to review
  against real use (Anthropic Console → Usage). Turn it off in *Settings → Let Ask
  search the web*. If web search is switched off for your API account (Anthropic Console →
  Settings), Ask still answers and says it couldn't search.
- **Saved chats.** Every chat is kept on the phone. The clock button at the top lists past
  chats: tap one to read it or carry on, tap the bin twice to delete it, or *Delete all
  chats*. The pencil button starts a new chat. Chats aren't included in backups or shared files.
- **Voice.** Tap the microphone, speak, and your words appear in the box; check them and tap
  Send. It uses the phone's own speech recognition. If the microphone button doesn't show or
  doesn't work (some iPhone Home Screen apps don't allow it), use the microphone key on the
  keyboard instead, which works everywhere.

Tip for wine: when adding a bottle, keep the vintage in the name (e.g. "Rioja Reserva 2018")
and region / grape in the notes. Label reading now does this for you.

## Sharing with friends

*Settings → Share my kitchen with a friend* sends a small file (about 10 KB plus a few KB per
item) through the share sheet: WhatsApp, Messages, email, AirDrop. Your friend saves it,
then in their Kitchen app taps *Open a kitchen file*. They see **"JG's Kitchen Inventory"**
read-only, with photos, and switch between kitchens by tapping the title. It's a snapshot:
share again to send an update, and it replaces the old one.

Also in Settings:
- **Send the list as a message**: a plain-text list grouped by location.
- **Export a spreadsheet (CSV)**: opens in Excel, Numbers or Google Sheets.

Set your name in Settings first; the kitchen is called "*name*'s Kitchen Inventory" unless you rename it.

## Reading labels with Claude (optional)

1. Create an account at **console.anthropic.com**, add some credit (the minimum is plenty),
   and set a **monthly spend limit** under *Settings → Limits*.
2. *API keys → Create key*, copy it, and paste it in the app's *Settings → Claude API key*.

Each photo costs about 0.03p with Claude Haiku 5.5 (the default), or about 0.5p with
Claude Sonnet 5.5 (choose under *Model*). If Claude can't read something, that field is left
blank for you to fill in. Only the label photo is sent, straight from the
phone to Anthropic. The key stays on that phone and is never put in shared or backup files.
Without a key, everything else works and you type the details in.

## Backups and a new phone

Everything is stored on the phone. **Deleting the app from the Home Screen deletes its data**,
so now and then use *Settings → Save a full backup* (to Files / iCloud Drive / Google Drive).
To restore, tap *Settings → Restore from a backup…*, pick the file and choose *Restore: replace
this phone's kitchen*. Everything on that phone (items, photos, lists, kitchen name) is
replaced by the backup. Use this on a new phone, after deleting the app, or to give someone
a full copy they can edit. For your own backup there's also *Only add missing or newer items*,
which keeps what's on the phone and only adds back what's missing.

Shared files (*Share my kitchen*) are different: they're for looking only, can't be edited,
and can't replace anyone's kitchen.

## Putting it online (one-time)

1. Create a **public** repository called `kitchen` at github.com/new (no README).
2. On the PC, in this project folder: `python publish.py`. It checks the version stamps, pushes
   the app, then waits until https://jgwh21.github.io/kitchen/ serves every file.
3. The first time only: on GitHub, *Settings → Pages → Deploy from a branch → main / (root)*,
   then run `python publish.py --check`.

## Installing

- **iPhone**: open https://jgwh21.github.io/kitchen/ in **Safari** → *Share → Add to Home Screen*.
  Use it from the Home Screen icon, which keeps its own storage.
- **Android**: open the address in **Chrome** → *⋮ → Add to Home screen / Install app*.

The version number shows under the title, with update progress next to it
("Downloading update, keep the app open…" → "Up to date").

## Updating the app

Commit the change, then `python build-upload.py --bump` (raises the version everywhere),
commit again, and `python publish.py`. Phones pick it up next time the app is opened online;
GitHub Pages can take a few minutes. Your items are untouched.

## Testing locally on the PC

```bash
python -m http.server 8766 --bind 127.0.0.1 --directory kitchen
```

Then open http://localhost:8766. Data made there is separate from the phone's.

## Known limits

- No expiry **notifications** yet: iPhone web apps only get those through a push server.
  The banner shows when you open the app.
- Sharing is a snapshot file, not live sync. Two people editing one kitchen live would need a
  small online database.
- iOS doesn't let web apps open files from the share sheet directly, so a friend saves the
  file first and opens it from inside the app.

## Files

- `index.html`, `styles.css`: the interface
- `js/app.js`: screens, list, editor, settings, updates
- `js/ai.js`: reading a label photo with Claude
- `js/share.js`: kitchen files (share/backup), CSV and text export
- `js/images.js`: shrinking photos and making thumbnails
- `js/db.js`: on-device storage (IndexedDB)
- `sw.js`, `manifest.webmanifest`, `icons/`: offline support and installability
