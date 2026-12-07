# Fellowscript

*Fellowscript*: Scripture, studied together. "They devoted themselves to the apostles' teaching and to the fellowship" (Acts 2:42). (Formerly called mimétés.)

A free, open-source Bible study app for churches and small groups:

- **Berean Standard Bible and King James Version**: one at a time, or side by side on a computer
- **Tyndale Open Study Notes**, cross-references and Tyndale's articles for each chapter
- **Greek and Hebrew**: tap any word to see the original word, its meaning, grammar and lexicon entry. You can also read the whole verse word by word, or trace a Greek or Hebrew word through the chapter.
- **Other languages**: read any of 1,000+ openly available translations from the Free Use Bible API, alone or side by side with the BSB (Thai, Spanish, Polish, Japanese and more)
- **Highlights** for verses and single words, in five colors
- **Several verses at once**: select a range (press and hold on a phone, Shift-click on a computer) to highlight, note, comment, copy or share them together
- **Place names**: places in the text (Nazareth, Galilee, Jerusalem…) are lightly underlined; tap one for a photo, a small map and a link to open it in [Every Place](https://keyportbiblechurch.github.io/Every-Place-/). Locations: OpenBible.info (CC BY 4.0). Photos: Wikimedia Commons contributors. Map tiles: © OpenStreetMap contributors. To point at a different Every Place address, add `everyPlaceUrl: "https://…/"` to config.js.
- **Share a verse** to Messages, email or social media, with a link straight to it
- **Scripture fonts**: Friendly, Classic, Book, Traditional, or Easy to read (Atkinson Hyperlegible, made for low vision)
- **Markup**: underline, wavy underline, circle, box or strike through a word; mark a verse as a key truth, promise, question, gospel or prayer; add #tags and links to other verses
- **Your own layout**: choose which windows sit beside the Bible (verse study, group notes, Tyndale notes, Greek and Hebrew, a second translation), put them in any order, collapse them, and save layouts by name
- **Search** by words, phrases, Strong's numbers or a typed passage
- **Bible study groups**:
  - notes on any verse, private or shared with your group
  - replies and reactions (🙏 ❤️ 💡 👍 ❓)
  - shared highlights
  - shared markup and tags
  - live cursors that show where everyone is reading, and **Follow** to move with the leader
  - **Teach with my layout**: a leader's windows and verse show on everyone's screen, and anyone can switch back with **My view**
  - **Lessons**: leaders prepare a lesson as steps tied to verses (teaching points, questions, cross-references, pictures, prayer and application) with private notes only they see, then teach it step by step. Everyone's Bible moves with the lesson; questions can collect answers (with or without names); a dark **Presenter view** for a TV shows the verse, the step and the group code; afterwards there's a recap with everyone's answers and a printable handout
  - **Home**: what's happening now, tonight's question, where you left off and your group's latest notes
  - **Resizable windows** on a computer: drag to resize the side panel and each window, reorder or collapse them, and save sizes with your layout
  - **Video on phones**: a floating bubble, full screen with today's verse, a strip on top, or audio only to save data
  - **Save my account with Google** (optional): guests can keep their name, groups and notes on any device

Everyone shows up as their first name and last initial, like "Jesse M."

It's a plain website, with no app store and no build step. It runs on **GitHub Pages** (free). Group sharing runs on **Supabase** (a free database with sign-in).

---

## 1. Put it on GitHub Pages (5 minutes, on a computer)

1. Unzip `mimetes.zip` on your computer. You'll get a folder called `mimetes` with fewer than 100 files, which is GitHub's limit for one upload.
2. On GitHub, open your repository. If it already has files from an earlier upload, delete the old `data` folder first, or start a fresh repository.
3. Click **Add file → Upload files**. Open the `mimetes` folder, select **everything inside it** (including the `data`, `vendor` and `supabase` folders), drag it onto the page and click **Commit changes**.
   - Phones can't upload folders, so use a computer for this step.
4. Open **Settings → Pages**. Under **Build and deployment → Source**, choose **Deploy from a branch**, then branch **main** and folder **/ (root)**, and **Save**.
5. Wait a minute or two. Your app is live at `https://<your-username>.github.io/<repository-name>/`.

**Check it worked:** the app should open on Genesis 1 with the text showing. If it says a file is missing, the `data` folder didn't fully upload; drag it in again.

At this point everything works except group sharing. Notes are saved on each person's own device.

> Files whose names start with a dot (`.github`, `.nojekyll`) are hidden on Mac and Windows and often don't upload. That's fine. The only thing that needs one is the nightly backup, and "Turn on nightly backups" below shows how to add it by hand.

## 2. Turn on group sharing (10 minutes)

### Create the database
1. Go to [supabase.com](https://supabase.com), sign up and click **New project**. The Free plan is fine to start. Save the database password somewhere safe.
2. When it's ready, open **SQL Editor → New query**. Paste in the whole of [`schema.sql`](schema.sql), then click **Run**.
3. Open **Project Settings → API** (or the **Connect** button) and copy two things:
   - **Project URL**
   - the **anon / public** key. This key is meant to be public; the security rules in `schema.sql` protect the data.
4. In your GitHub repository, edit `config.js` and paste both in:
   ```js
   window.MIMETES_CONFIG = {
     supabaseUrl: "https://abcdefgh.supabase.co",
     supabaseAnonKey: "eyJhbGciOi..."
   };
   ```
   Commit the change. The site republishes in about a minute.

### Set up sign-in emails
People sign in with a link or 6-digit code sent to their email, so there are no passwords to forget. They stay signed in on that device afterwards.

1. In Supabase, open **Authentication → URL Configuration**:
   - Set **Site URL** to `https://<your-username>.github.io/mimetes/`
   - Add the same address under **Redirect URLs**.
2. **Add an email sender (required).** Supabase's built-in email only sends to members of your Supabase team, about 2 emails an hour, so it can't send sign-in links to your group. Connect a free email service under **Authentication → Emails → SMTP Settings**. Two options:
   - **Brevo**: free account; follow Brevo's "Supabase SMTP" guide. Or any similar service: Resend, SendGrid, Mailgun…
   - **A church Gmail account**: turn on 2-step verification, create an **App password**, then use:
     - host `smtp.gmail.com`
     - port `465`
     - user: the Gmail address
     - password: the app password
3. Then raise **Authentication → Rate Limits → emails per hour** to something like 60.
4. Under **Authentication → Emails → Templates → Magic Link**, add the code to the email so people can type it if the link opens in a different browser. Use this body:
   ```html
   <h2>Sign in to Fellowscript</h2>
   <p><a href="{{ .ConfirmationURL }}">Tap here to sign in</a></p>
   <p>Or type this code in the app: <b>{{ .Token }}</b></p>
   ```

### Start your group
Open the app, tap a verse, then open the **Notes** tab:
1. Sign in with your email.
2. Enter your first name and last initial.
3. Tap **Start or join a group**, name it (for example "Wednesday Bible Study"), and share the invite code it gives you, like `WED-7KQ2`.

Whoever starts a group is its **leader**. Leaders can:
- make others leaders
- hide a note or reply
- see and restore deleted notes
- download the group's notes
- delete the group (Group › Delete this group). Everyone's notes and replies are kept as their own private notes.
- turn on **Teach with my layout** (Layout button) so the group sees the same windows and verse
- prepare and teach **lessons** (the Lessons button, or Group › Prepare or teach a lesson)

**Updating from an earlier version?** Run the whole of `schema.sql` again in the SQL Editor (it's safe to re-run). That adds the tables for shared markup and lessons, and lets a note cover several verses. Until you do, markup still works but stays on each person's device, and Lessons asks you to run the update.

### Optional: "Save my account with Google"
People join with just a name, and stay signed in on that one device. Turning on Google lets them save their account and get back in on any phone or computer. A personal Gmail account is fine for setting this up. It takes about 15 minutes, on a computer.

**In Google Cloud** (console.cloud.google.com, signed in with any Google account):
1. Create a project, for example "Fellowscript".
2. **APIs & Services › OAuth consent screen** (also called **Google Auth Platform**): choose **External**. App name "Fellowscript", your email for support and developer contact. Under **Branding › Authorized domains**, add `fellowscript.org` (your domain). No logo is needed; adding one makes Google review the app.
3. **Clients › Create client › Web application**.
   - Authorized JavaScript origins: `https://fellowscript.org`
   - Authorized redirect URIs: the **Callback URL** shown in Supabase under **Authentication › Sign In / Providers › Google** (it looks like `https://abcd1234.supabase.co/auth/v1/callback`).
   Google shows a **Client ID** and a **Client secret**.
4. **Audience**: tap **Publish app**. Until you do, only the test users you list can sign in.

**In Supabase:**
1. **Authentication › Sign In / Providers › Google**: switch it on, paste the Client ID and Client secret, and save. The secret goes only here. Never put it in `config.js` or anywhere in the website.
2. On the same page (**Sign In / Providers**, under the user settings), switch on **Allow manual linking**. That's what lets a guest attach Google to the account they already have.
3. **Authentication › URL Configuration**: Site URL `https://fellowscript.org`, and add `https://fellowscript.org/**` under Redirect URLs.

That's all. The app checks for Google by itself: the buttons appear in **Group › Account** and on the join screen as soon as it's switched on. To hide them again, add `googleSignIn: false` to `config.js`.

## 3. How your Bible study notes are kept safe

Notes are kept safe in several layers:

| Protection | What it covers |
|---|---|
| **Nothing is ever erased by the app** | "Delete" only hides a note. The author or a leader can bring it back from **Group → Recently deleted**. The database won't allow a note to be truly erased. |
| **Every edit is saved** | When someone edits a note or reply, the previous wording is kept in a history table. |
| **Locked fields** | No one can change who wrote a note, which group it's in, or which verse it's on. Leaders can hide others' notes but never rewrite them. |
| **Offline safety** | If someone's connection drops, their note waits on their device and sends itself when they're back online. |
| **Nightly encrypted backups** | A GitHub Action copies the whole database every night, encrypts it with your passphrase, and keeps 90 days of copies. This also stops a free Supabase project from going to sleep. |
| **Download anytime** | Leaders can download the group's notes as readable text or as a full `.json` file from **Group → Keep a copy**. |
| **Private by default** | Notes are "Only me" unless shared with a group. Only group members can read a group's notes, replies, highlights or live cursors. |

### Turn on nightly backups
0. Check that your repository has `.github/workflows/backup.yml` (it does if you copied this repository). If it doesn't, click **Add file → Create new file**, type `.github/workflows/backup.yml` as the name, and paste in the contents of that file. A copy anywhere else, such as the top folder, never runs.
1. In Supabase, click **Connect** and copy the **Session pooler** connection string. Use this one, not "Direct connection", because GitHub's servers can't reach the direct one. Put your database password into it.
2. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `SUPABASE_DB_URL`: the connection string from step 1
   - `BACKUP_PASSPHRASE`: a long passphrase. **Write it down somewhere safe**; you'll need it to restore.
3. Open **Actions → Nightly backup → Run workflow** once to check it works. After that it runs by itself every night.

To restore, download a backup from **Actions → Nightly backup → (a run) → Artifacts**. Then run [`restore.sh`](restore.sh) against a new, empty Supabase project. Someone comfortable with a terminal can do this in a few minutes.

### Free plan vs. Pro
The free Supabase plan pauses a project after a week with no activity, and it has no built-in daily backups. The nightly backup above covers both: it keeps the project awake and gives you 90 days of your own copies.

If your church comes to depend on it, Supabase Pro adds daily backups, kept for 7 days, and never pauses. It costs about $25 a month, and your backups keep running either way.

## Sources and licenses

- Code: MIT license (see `LICENSE`)
- Berean Standard Bible: public domain
- King James Version: public domain
- BSB section headings, paragraphs and poetry lines (`layout-BSB.txt`): taken from the [Free Use Bible API](https://bible.helloao.org) copy of the BSB (public domain) by `tools/build-layout.js`
- Tyndale Open Study Notes: © Tyndale House Publishers, CC BY-SA 4.0
- Greek and Hebrew text, glosses, grammar and lexicons (Abbott-Smith, Brown-Driver-Briggs): STEPBible.org (Tyndale House, Cambridge), CC BY 4.0
- English to Greek/Hebrew word alignment: Clear Bible, CC BY 4.0
- Sign-in and database: [supabase-js](https://github.com/supabase/supabase-js), MIT, included as `supabase.js`

## For developers

- `index.html`: the page, its styles and its Content Security Policy (no build step)
- `app.js`: the reading app
- `cloud.js`: sign-in, groups, notes, replies, reactions, shared highlights and live cursors
- `config.js`: your Supabase URL and anon key
- `data/text/`: BSB and KJV, a few books per file
- `layout-BSB.txt`: where the BSB's section headings, paragraphs and poetry lines go, chapter by chapter (the reader still works if it's missing)
- `tools/build-layout.js`: rebuilds `layout-BSB.txt` from the Free Use Bible API's chapter files
- `data/study/`: Tyndale notes, cross-references and Greek/Hebrew, one file per book
- other files in `data/`: lexicons, grammar, and the whole Bible for search
- `schema.sql`: tables, security rules, history and realtime setup (safe to re-run)

Live cursors use a private Supabase Realtime channel per group (`group:<id>`). Its access rules are at the end of `schema.sql`.

## Safety settings (recommended before sharing beyond your church)

Run the latest `schema.sql` in Supabase first (SQL Editor › paste › Run). It adds: a limit on wrong invite codes (10 an hour), longer codes for new groups, **New invite code** and **Remove** for leaders, **Report** for members, and **Delete my account**.

### Private video rooms (free)
Daily's "knocking" needs an owner token, so instead each member gets a short-lived pass from a small Supabase function:
1. Supabase › **Edge Functions** › **Deploy a new function** › **Via Editor**. Name it `daily-token`, paste `daily-token.ts`, tap **Deploy**. Leave "Verify JWT" on.
2. Daily › **Developers** › copy your **API key**. Supabase › **Edge Functions › Secrets** › add `DAILY_API_KEY` = that key. The key goes only here, never in `config.js`.
3. Daily › your room › set **Privacy** to **Private**.
4. In Fellowscript, Group › Video call should say **Private room: On**. Leaders who use their own Daily account can paste their own key there instead; nobody can read it back.

### Stop bots from creating accounts (free, optional)
1. Cloudflare › **Turnstile** › **Add widget**. Domain `fellowscript.org`, mode **Managed**. Copy the **Site key** and the **Secret key**.
2. Add one line to your `config.js` (the site key is public): `turnstileSiteKey: "0x4AAAA...",`
3. Supabase › **Authentication › Attack Protection** › turn on **CAPTCHA protection**, choose **Turnstile**, paste the **Secret key**.
Do step 2 before step 3, or joining will fail until the site key is in `config.js`.

## Privacy, consent and children (required)

Fellowscript stores what people write about Scripture, which can show their religious beliefs. Many countries, including all of the EU and the UK, treat that as specially protected information, and many have rules for children. So the app now:

- asks everyone their **birth month and year** (only "old enough or not" is kept) and to **agree to the privacy notice** before anything is saved to their account;
- for anyone **under 16**, keeps their notes on their own device, and keeps them out of video calls, until a **parent or guardian gives permission**. The parent fills in the [permission form](parent-permission.html) and gives it to the group leader. The leader keeps it with the church's records and taps **needs a parent's permission › Record permission** beside the child's name in **Group › Members**. The same window lets a leader delete a child's account when a parent asks;
- keeps young people from starting groups or becoming leaders;
- asks existing members to agree the next time they open the app. Until they do, they can read but not save or share.

**To turn this on:** run the latest `schema.sql` in Supabase (SQL Editor › paste › Run) right after you update the website, and redeploy the `daily-token` Edge Function if you use it.

**Your part, as the person who runs Fellowscript:**
1. **Accept the data processing agreements** (DPAs) of the services that hold your members' information: Supabase (Dashboard › Organization › Legal documents) and, if you use video, Daily. Check which region your Supabase project is in (Project Settings › General); an EU region is simplest if most of your members are in Europe.
2. **Give a contact address** in `privacy.html` (section "Who is responsible") if people should be able to reach you other than through **Send feedback**.
3. **Turn on Cloudflare Turnstile** (below). Joining needs no email, so Turnstile is what stops someone creating many accounts to guess invite codes.
4. **Agree a child-safety practice with your church**: who collects parent forms, where they're kept, and that adults don't message children privately.
5. The age where a parent's permission is needed is 16 everywhere (the highest any EU country sets). To change it, edit `consent_age()` in `schema.sql` and run it again. It applies to people who join afterwards.

When you change `privacy.html` in a way people should agree to again, change `PRIVACY_NOTICE` near the top of `cloud.js` to that day's date (for example `"2027-03-01"`).

### Content Security Policy
`index.html` starts with a Content Security Policy that lists the only sites the app may load code or data from. It means that even if a bug let someone put code into a note, the browser wouldn't run it. If you point `supabaseUrl` or `everyPlaceUrl` in `config.js` at a different kind of address, add it to `connect-src` in that line.

### Privacy page
`privacy.html` explains what's stored and how to delete it. It's linked from Settings, Group › Account and the About page.
