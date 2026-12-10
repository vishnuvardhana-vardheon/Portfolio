# Ludo early access: setup (about 15 minutes, one time)

How it works once set up:

```
Tester fills the form on your links page
  → Apps Script saves them to a Google Sheet
  → Apps Script emails them: 1) join tester group  2) become a tester  3) install
  → Joining the Google Group makes them a closed tester automatically
  → (free) WhatsApp button → your WhatsApp Business auto-reply sends the link
```

You never type tester emails into Play Console again.

---

## 1. Create the tester Google Group

1. Go to https://groups.google.com → **Create group**.
2. Name: `Vardheon Ludo Testers`. Group email: `vardheon-ludo-testers` (or any free name).
3. Privacy settings:
   - **Who can search for group:** Anyone on the web
   - **Who can join group:** Anyone can join
   - **Who can view conversations / post:** Group owners (so testers don't spam each other)
4. Create, then copy the group link, e.g. `https://groups.google.com/g/vardheon-ludo-testers`.

## 2. Point Play Console closed testing at the group

1. Play Console → your app → **Test and release → Testing → Closed testing** → open your track.
2. **Testers** tab → choose **Google Groups** → add `vardheon-ludo-testers@googlegroups.com` → **Save**.
3. Make sure a release is rolled out to this track and **India** (plus any other countries) is selected under **Countries/regions**.
4. Copy the **"Join on the web"** link shown on the Testers tab. It should be
   `https://play.google.com/apps/testing/com.vishnu.ludo`. If it's different, use the one Play Console shows.

## 3. Create the Sheet and Apps Script

1. Open https://sheets.new and name it `Ludo Testers`. **Keep this sheet private.** It holds people's emails and phone numbers.
2. **Extensions → Apps Script**. Delete the sample code and paste all of `Code.gs` from this folder.
3. At the top, set `GROUP_URL` to your group link from step 1 (and `OPT_IN_URL` if Play Console showed a different one). Click **Save**.
4. In the function dropdown pick **testEmail** → **Run**. Google asks for permission:
   - Choose your account → you'll see "Google hasn't verified this app". That's normal for your own script → **Advanced → Go to (project name) → Allow**.
   - Check your inbox: you should get the invite email.
5. **Deploy → New deployment** → gear icon → **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - **Deploy**, then copy the **Web app URL** (ends in `/exec`).
6. Open that URL in a browser. You should see `{"ok":true,...}`.

> When you change `Code.gs` later: **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. The URL stays the same.

## 4. Connect the page

In `index.html` (in this repo), find `CONFIG` → `app` and fill in:

```js
endpoint: "https://script.google.com/macros/s/XXXX/exec",
groupUrl: "https://groups.google.com/g/vardheon-ludo-testers",
```

Commit. GitHub Pages updates in about a minute. Or send both links to Claude to push for you.

Until `endpoint` is filled in, the form still works: it shows the steps and opens WhatsApp with the tester's details, so you can add them by hand.

## 5. WhatsApp: free auto-reply

The page's **"Also send it to my WhatsApp"** button opens a chat with you, pre-filled with the tester's Gmail. Make WhatsApp answer automatically:

1. Use the **WhatsApp Business** app on 9108992322 (free; you can move your existing number and keep chats).
2. **Settings → Business tools → Greeting message** → turn on → message:
   > Thanks for joining Ludo early access! Do these 3 steps with your Gmail:
   > 1) Join: https://groups.google.com/g/vardheon-ludo-testers
   > 2) Accept: https://play.google.com/apps/testing/com.vishnu.ludo
   > 3) Install: https://play.google.com/store/apps/details?id=com.vishnu.ludo
3. Recipients: **Everyone**. (A greeting message goes to new chats, and to people who haven't messaged you in 14 days.)

## 6. Optional: fully automatic WhatsApp (paid)

Sending WhatsApp messages from code needs Meta's **WhatsApp Cloud API**: a Meta Business account, a number registered to the API (it can't also be used in the normal WhatsApp app), an approved **message template**, and per-message charges.

If you set that up later:
1. Create a template named `ludo_early_access` with one body variable `{{1}}` (first name) and the 3 links.
2. Apps Script → **Project Settings → Script Properties**: add `WA_TOKEN` and `WA_PHONE_NUMBER_ID`.
3. In `Code.gs` set `WA_ENABLED: true`, then deploy a new version.

## Limits to know

- A personal Gmail account can send about **100 emails a day** through Apps Script. That's plenty for a closed test. If someone signs up twice, they just get the email again.
- Testers must use the **same Gmail** for the group, the opt-in and the Play Store.
- After a tester opts in, Google Play can take a few minutes to show the app to them.
