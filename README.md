# mimétés

*mimétés* (μιμηταί, "imitators"): "Be imitators of me, as I am of Christ" (1 Corinthians 11:1).

A free, open-source Bible study app for churches and small groups:

- **Berean Standard Bible and King James Version**: one at a time, or side by side on a computer
- **Tyndale Open Study Notes**, cross-references and Tyndale's articles for each chapter
- **Greek and Hebrew**: tap any word to see the original word, its meaning, grammar and lexicon entry. You can also read the whole verse word by word, or trace a Greek or Hebrew word through the chapter.
- **Highlights** for verses and single words, in five colors
- **Search** by words, phrases, Strong's numbers or a typed passage
- **Bible study groups** (join with just your name and a group code):
  - notes on any verse, private or shared with your group
  - replies and reactions (🙏 ❤️ 💡 👍 ❓)
  - shared highlights
  - live cursors that show where everyone is reading, and **Follow** to move with the leader

Everyone shows up as their first name and last initial, like "Jesse M."

It's a plain website, with no app store and no build step. It runs on **GitHub Pages** (free). Group sharing runs on **Supabase** (a free database with sign-in).

---

## 1. Put it on GitHub Pages (5 minutes; works from a phone or a computer)

Everything is in **one folder with no subfolders**, 94 files in all. That's under GitHub's limit of 100 files per upload, and phones can upload it too.

1. Unzip `mimetes.zip`. On iPhone, tap it in the **Files** app and it unzips into a `mimetes` folder.
2. On GitHub, open your repository and click **Add file → Upload files**.
3. Add **all the files** from the `mimetes` folder at once:
   - **iPhone:** tap **choose your files**, open the `mimetes` folder, tap **Select** (top right), then **Select All**, then **Open**.
   - **Computer:** open the folder, press Ctrl+A (⌘A on Mac), and drag the files onto the page.
4. Wait until the list of files finishes uploading, then click **Commit changes**.
5. In **Settings → Pages**, under **Source**, choose **Deploy from a branch**, then **main** and **/ (root)**, and **Save**.
6. Wait a minute or two. Your app is live at `https://<your-username>.github.io/<repository-name>/`.

**Check it worked:** the app should open on Genesis 1 with the text showing. If it says a file is missing, upload the files again and make sure all 94 are selected.

At this point everything works except group sharing. Notes are saved on each person's own device.

## 2. Turn on group sharing (10 minutes)

### Create the database
1. Go to [supabase.com](https://supabase.com), sign up and click **New project**. The Free plan is fine to start. Save the database password somewhere safe.
2. When it's ready, open **SQL Editor → New query**. Paste in the whole of `schema.sql`, then click **Run**.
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

### Turn on joining by name (1 minute)
In Supabase, open **Authentication → Sign In / Providers**, switch on **Allow anonymous sign-ins**, and click **Save**.

People then join by typing their first name, last initial and your group code. There's no email or password.
- Each person stays signed in on their own phone or computer.
- On a new device they join again as a new person. Their earlier notes stay with the group, but they can't edit them from the new device.
- Anyone with the group code can join, so share it only with your group.

*Optional, later:* to also offer "Sign in with email," set up an email sender in **Authentication → Emails → SMTP Settings** (Brevo, Gmail, etc.), then set `emailSignIn: true` in `config.js`.

### Start your group
Open the app, tap a verse, then open the **Notes** tab:
1. Enter your first name and last initial, leave the code blank, and tap **Join**.
2. Tap **Start or join a group**, name it (for example "Wednesday Bible Study"), and share the invite code it gives you, like `WED-7KQ2`.

**Invite links:** in the group window, tap **Copy invite** and text it. The link opens mimétés with your group code already filled in, so people just type their name and tap **Join**.

**This week's passage:** leaders set it in the group window, for example "John 3:1-21" with a note like "Read before Wednesday". Everyone sees it in a teal bar at the top, and their app opens to it the next time they visit. When you change it, members see the update right away.

**Feedback:** testers tap **⋯ → Send feedback**. Read what they send in Supabase under **Table Editor → feedback**.

Whoever starts a group is its **leader**. Leaders can:
- make others leaders
- hide a note or reply
- see and restore deleted notes
- download the group's notes

## Video calls (optional, 5 minutes)

mimétés can hold your group's video call inside the app, next to the Bible text. When a leader is in the call, anyone who joins **follows the leader through the passage**: as you move to John 4 or tap verse 16, their screens move with you. Calls run on [Daily](https://www.daily.co), whose free plan includes 10,000 participant-minutes a month. For example, 10 people for 90 minutes every week is about 3,600 a month.

1. Sign up at daily.co (free).
2. In the Daily dashboard, open **Rooms → Create room**. Give it a name that's hard to guess, like `wednesday-study-7kq2`, set it to **Public**, and create it. Copy the room link, for example `https://yourchurch.daily.co/wednesday-study-7kq2`.
3. In mimétés, open your group (**Notes → Group**). Under **Video call**, paste the link and tap **Save**.

Everyone in the group now has a **Video call** button in the teal bar at the top. It reads **Join call · 3** when people are already in. On a phone, the call sits above the Bible text and can be shrunk to a slim bar; on a computer, it floats in the corner and can be enlarged.

Only group members can see the room link, but anyone who has it can join, so share it only with your group. If it ever leaks, create a new room in Daily and paste the new link.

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
0. Add the backup job: in GitHub click **Add file → Create new file**, type `.github/workflows/backup.yml` as the name, paste in the contents of `backup-workflow.yml`, and click **Commit changes**.
1. In Supabase, click **Connect** and copy the **Session pooler** connection string. Use this one, not "Direct connection", because GitHub's servers can't reach the direct one. Put your database password into it.
2. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `SUPABASE_DB_URL`: the connection string from step 1
   - `BACKUP_PASSPHRASE`: a long passphrase. **Write it down somewhere safe**; you'll need it to restore.
3. Open **Actions → Nightly backup → Run workflow** once to check it works. After that it runs by itself every night.

To restore, download a backup from **Actions → Nightly backup → (a run) → Artifacts**. Then run `restore.sh` against a new, empty Supabase project. Someone comfortable with a terminal can do this in a few minutes.

### Free plan vs. Pro
The free Supabase plan pauses a project after a week with no activity, and it has no built-in daily backups. The nightly backup above covers both: it keeps the project awake and gives you 90 days of your own copies.

If your church comes to depend on it, Supabase Pro adds daily backups, kept for 7 days, and never pauses. It costs about $25 a month, and your backups keep running either way.

## Sources and licenses

- Code: MIT license (see `LICENSE`)
- Berean Standard Bible: public domain
- King James Version: public domain
- Tyndale Open Study Notes: © Tyndale House Publishers, CC BY-SA 4.0
- Greek and Hebrew text, glosses, grammar and lexicons (Abbott-Smith, Brown-Driver-Briggs): STEPBible.org (Tyndale House, Cambridge), CC BY 4.0
- English to Greek/Hebrew word alignment: Clear Bible, CC BY 4.0
- Sign-in and database: [supabase-js](https://github.com/supabase/supabase-js), MIT, included as `supabase.js`

## For developers

- `index.html`: the whole reading app (no build step)
- `cloud.js`: sign-in, groups, notes, replies, reactions, shared highlights and live cursors
- `config.js`: your Supabase URL and anon key
- `supabase.js`: supabase-js, bundled so the app doesn't depend on a CDN
- `text-1.txt` … `text-13.txt`: BSB and KJV, a few books per file
- `study-GEN.txt` … `study-REV.txt`: Tyndale notes, cross-references and Greek/Hebrew, one file per book
- `lex-G.txt`, `lex-H.txt`, `morph.txt`, `conc.txt`: lexicons, grammar codes and Strong's concordance
- `bible-BSB.txt`, `bible-KJV.txt`: whole Bibles, used for search
- `schema.sql`: tables, security rules, history, passage, feedback and realtime setup (safe to re-run; run it again after each update)
- `restore.sh`, `backup-workflow.yml`: backups

The data files are gzip-compressed JSON, base64-encoded. Live cursors use a private Supabase Realtime channel per group (`group:<id>`); its access rules are at the end of `schema.sql`.
