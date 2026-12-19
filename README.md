# Recall Vault Daily Review for Joplin

> **Free Readwise & Anki SM-2 alternative for Joplin** — Turn highlights, Kindle clippings, and Markdown notes into daily spaced-repetition review cards with zero cloud lock-in.
> **[Try the 5-second free browser demo (no signup)](https://qordjr2037-ctrl.github.io/workflow-playbooks/recall-vault/?src=gh-joplin)** · **[Automated Team / Pro Vault Sync](https://4eok.185.8.106.224.sslip.io/h/M118?utm_source=gh-joplin)**


Reread what you highlighted, a few passages a day, before you forget it.

The plugin collects the passages you marked in your notes and brings them back as short review cards in a side panel. Each card links back to the note it came from. Press **Got it** and the card comes back after 1, 3, 8 days and longer; press **Again** and it returns tomorrow.

## What becomes a card

- Any `==highlighted==` passage in any note (can be turned off).
- Block quotes in notes inside one notebook you choose (default `Highlights`). Drop a Markdown export from a read-later app or the Recall Vault browser clipper there and every quote becomes a card. Callouts (`> [!note]`) are skipped.

Passages shorter than 12 characters are ignored (adjustable).

## Use

Highlight text with `==double equals==` (Joplin renders it as marked text).

1. Click the layers button in the note toolbar, or choose **Tools > Daily review (Recall Vault)**.
2. Read the card. Press **Got it**, **Again** or **Skip today**.
3. Click the note title under a card to open the source note.

Run **Tools > Rescan notes for highlights** after adding many notes. Cards per day defaults to 20.

## Privacy

Everything stays in your vault. The plugin makes no network requests, has no account and collects no data. Review state is saved in the plugin's own settings. A card is matched to its text, so editing a highlight starts that card over.

## Related, optional

The free **Recall Vault** browser extension saves highlights from web pages and exports them as Markdown for the quote notebook above (Firefox add-on under review).
Recall Vault Pro is a separate paid web service that turns a set of highlights into a topic map, question cards and a one-page summary: https://4eok.185.8.106.224.sslip.io/h/M118?utm_source=joplin. This plugin works fully without it and never shows ads.

## Install

In Joplin desktop open **Tools > Options > Plugins**, search for "Recall Vault" and press Install. To install by hand, download `publish/com.deskworksai.RecallVaultDailyReview.jpl` from this repository and use **Install from file**.

## License

MIT
