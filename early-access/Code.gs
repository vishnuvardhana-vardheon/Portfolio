/**
 * Ludo early access — signup automation (Google Apps Script)
 *
 * What it does on every signup from the links page:
 *   1. Saves name, Gmail, WhatsApp number to the "Testers" sheet (no duplicates)
 *   2. Emails the tester their invite: join group -> opt in -> install
 *   3. (Optional) Sends a WhatsApp template message via Meta's WhatsApp Cloud API
 *
 * Testers get access automatically because Play Console's closed testing track
 * uses a Google Group as its tester list. Anyone who joins the group is a tester.
 *
 * Setup: see SETUP.md in this folder.
 */

const SETTINGS = {
  SHEET_NAME: 'Testers',
  APP_NAME:   'Ludo Masti',
  FROM_NAME:  'Vishnu · Vardheon',

  // Your tester Google Group (set "Who can join" to "Anyone on the web can ask/join").
  GROUP_URL:  'https://groups.google.com/g/vardheon-ludo-testers',
  OPT_IN_URL: 'https://play.google.com/apps/testing/com.vishnu.ludo',
  STORE_URL:  'https://play.google.com/store/apps/details?id=com.vishnu.ludo',
  WHATSAPP_CHAT: 'https://wa.me/919108992322',

  // Optional: Meta WhatsApp Cloud API (paid, needs an approved template).
  // Put the secrets in Project Settings -> Script Properties, NOT in this file:
  //   WA_TOKEN            permanent access token
  //   WA_PHONE_NUMBER_ID  your WhatsApp Business phone number ID
  WA_ENABLED:   false,
  WA_TEMPLATE:  'ludo_early_access', // template with one body variable {{1}} = name
  WA_LANG:      'en',
  WA_API_VERSION: 'v21.0'
};

const HEADERS = ['Timestamp', 'Name', 'Email', 'WhatsApp', 'Source', 'Email sent', 'WhatsApp sent', 'Notes', 'Ref'];

/** Health check: open the Web App URL in a browser to confirm it's live. */
function doGet() {
  return json_({ ok: true, service: 'ludo-early-access' });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const p = (e && e.parameter) || {};
    const name  = String(p.name  || '').trim().slice(0, 80);
    const email = String(p.email || '').trim().toLowerCase().slice(0, 120);
    const phone = String(p.phone || '').replace(/[^\d]/g, '').slice(0, 15);
    const source = String(p.source || 'web').slice(0, 40);

    if (p.website) return json_({ ok: true });                       // honeypot: silently drop bots
    if (!name) return json_({ ok: false, error: 'Please enter your name.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json_({ ok: false, error: 'Please enter a valid email.' });
    if (phone.length < 7) return json_({ ok: false, error: 'Please enter a valid WhatsApp number.' });

    const sheet = getSheet_();
    const existingRow = findRowByEmail_(sheet, email);
    if (existingRow) {
      // Already signed up: re-send the email so they don't get stuck.
      sendInviteEmail_(name, email);
      sheet.getRange(existingRow, 8).setValue('Re-sent ' + new Date().toISOString());
      return json_({ ok: true, duplicate: true, ref: refFor_(existingRow) });
    }

    sheet.appendRow([new Date(), name, email, "'" + phone, source, 'pending', SETTINGS.WA_ENABLED ? 'pending' : 'off', '']);
    const row = sheet.getLastRow();
    sheet.getRange(row, 9).setValue(refFor_(row));

    let emailStatus = 'yes';
    try { sendInviteEmail_(name, email); }
    catch (err) { emailStatus = 'failed: ' + err.message; }
    sheet.getRange(row, 6).setValue(emailStatus);

    if (SETTINGS.WA_ENABLED) {
      let waStatus = 'yes';
      try { sendWhatsApp_(name, phone); }
      catch (err) { waStatus = 'failed: ' + err.message; }
      sheet.getRange(row, 7).setValue(waStatus);
    }

    return json_({ ok: true, ref: refFor_(row) });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'Something went wrong. Please try again.' });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/* ---------------- helpers ---------------- */

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SETTINGS.SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SETTINGS.SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function findRowByEmail_(sheet, email) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const emails = sheet.getRange(2, 3, last - 1, 1).getValues();
  for (let i = 0; i < emails.length; i++) {
    if (String(emails[i][0]).toLowerCase() === email) return i + 2;
  }
  return 0;
}

function sendInviteEmail_(name, email) {
  const first = name.split(' ')[0];
  const s = SETTINGS;
  const btn = (href, label, primary) =>
    `<a href="${href}" style="display:block;text-align:center;text-decoration:none;padding:13px 16px;border-radius:10px;font-weight:600;font-size:15px;margin:8px 0;${primary ? 'background:#d9b878;color:#16120b;' : 'background:#f2f0eb;color:#16120b;border:1px solid #e3ded3;'}">${label}</a>`;

  const html = `
  <div style="background:#f6f4ef;padding:28px 12px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #ece8de;">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#b8955a;font-weight:700;">Vardheon · Early access</div>
      <h1 style="font-family:Georgia,serif;font-weight:500;font-size:26px;margin:10px 0 6px;color:#16120b;">You're in, ${escape_(first)}!</h1>
      <p style="color:#5c584f;font-size:15px;line-height:1.6;margin:0 0 18px;">Thanks for joining the ${s.APP_NAME} closed test. Do these 3 steps <b>in order</b>, using this same Gmail (${escape_(email)}):</p>
      <p style="margin:0;color:#16120b;font-size:14px;font-weight:600;">1. Join the tester group</p>
      ${btn(s.GROUP_URL, 'Join tester group', true)}
      <p style="margin:14px 0 0;color:#16120b;font-size:14px;font-weight:600;">2. Accept the tester invite</p>
      ${btn(s.OPT_IN_URL, 'Become a tester', false)}
      <p style="margin:14px 0 0;color:#16120b;font-size:14px;font-weight:600;">3. Install from Google Play</p>
      ${btn(s.STORE_URL, 'Install ' + s.APP_NAME, false)}
      <p style="color:#8a857a;font-size:13px;line-height:1.6;margin:20px 0 0;">If the Play Store says the app isn't available, wait a few minutes after step 2 and try again. Make sure your phone's Play Store is signed in with ${escape_(email)}.</p>
      <p style="color:#8a857a;font-size:13px;line-height:1.6;margin:10px 0 0;">Questions or feedback? <a href="${s.WHATSAPP_CHAT}" style="color:#b8955a;">Message me on WhatsApp</a>.</p>
      <p style="color:#16120b;font-size:14px;margin:20px 0 0;">Vishnu<br><span style="color:#8a857a;">Founder, Vardheon</span></p>
    </div>
  </div>`;

  const text =
    `You're in, ${first}!\n\nDo these 3 steps in order with ${email}:\n` +
    `1. Join the tester group: ${s.GROUP_URL}\n2. Become a tester: ${s.OPT_IN_URL}\n3. Install: ${s.STORE_URL}\n\n` +
    `Questions? ${s.WHATSAPP_CHAT}\n\nVishnu, Founder, Vardheon`;

  MailApp.sendEmail({ to: email, subject: `Your ${s.APP_NAME} early access invite`, body: text, htmlBody: html, name: s.FROM_NAME });
}

function sendWhatsApp_(name, phone) {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('WA_TOKEN');
  const phoneId = props.getProperty('WA_PHONE_NUMBER_ID');
  if (!token || !phoneId) throw new Error('WA_TOKEN / WA_PHONE_NUMBER_ID not set');

  const url = `https://graph.facebook.com/${SETTINGS.WA_API_VERSION}/${phoneId}/messages`;
  const payload = {
    messaging_product: 'whatsapp',
    to: phone,
    type: 'template',
    template: {
      name: SETTINGS.WA_TEMPLATE,
      language: { code: SETTINGS.WA_LANG },
      components: [{ type: 'body', parameters: [{ type: 'text', text: name.split(' ')[0] }] }]
    }
  };
  const res = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify(payload), muteHttpExceptions: true
  });
  if (res.getResponseCode() >= 300) throw new Error(res.getContentText().slice(0, 200));
}

/** Short reference shown to the tester and stored in the sheet, e.g. LM-0007. */
function refFor_(row) {
  return 'LM-' + String(row - 1).padStart(4, '0');
}

function escape_(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Run this once from the editor to test email sending (sends to you). */
function testEmail() {
  sendInviteEmail_('Test User', Session.getActiveUser().getEmail());
}
