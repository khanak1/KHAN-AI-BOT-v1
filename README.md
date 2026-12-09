

# ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭

**Next-Generation WhatsApp Multi-Device Automation, Media Studio & Islamic Pro Bot**  
Built & Maintained by **Afzaal Khan (`ᴹᴿ᭄ᴋʜᴀɴ`)**

[Stars](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2Fkhanak1%2FKHAN-AI-BOT-v1%2Fstargazers)
[Forks](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2Fkhanak1%2FKHAN-AI-BOT-v1%2Fnetwork%2Fmembers)
[Repo Size](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2Fkhanak1%2FKHAN-AI-BOT-v1)
[Node.js](https://www.google.com/search?q=https%3A%2F%2Fnodejs.org)

[Join WhatsApp Channel](https://www.google.com/search?q=https%3A%2F%2Fwhatsapp.com%2Fchannel%2F0029VaHJSUeC6Zvq89X23w2k)
[Contact Owner](https://www.google.com/search?q=https%3A%2F%2Fwa.me%2F923556159234)

---

## 🔐 Step 1: Generate Your Session ID

Choose either the **Primary Official Generator** (`KHAN~...` 8-Digit Pair Code & QR) or the **Secondary Backup Generator**:

| Priority | Session Generator | Format | Link |
| :--- | :--- | :---: | :--- |
| **Primary (Recommended)** | **ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 Official Generator** | `KHAN~...` | [**Open Primary Session Generator →**](https://khan-ai-session-generator-1.onrender.com/) |
| **Secondary (Backup)** | **Backup Session Generator** | `Silva~...` | [Open Secondary Session Generator →](https://www.google.com/search?q=https%3A%2F%2Fsilva-session-selector.vercel.app) |

> **Note:** Never share your `SESSION_ID` or `sessions/creds.json` with anyone.

---

## 🚀 Step 2: Deploy & Run

### Option A: Cloud Deployment (Render / Koyeb / Railway / Panel)

1. **Fork or Clone** this repository: [khanak1/KHAN-AI-BOT-v1](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2Fkhanak1%2FKHAN-AI-BOT-v1)
2. Set the required **Environment Variables** in your hosting dashboard:
   - `SESSION_ID` — Paste your `KHAN~...` (or `Silva~...`) session string
   - `OWNER_NUMBER` — `923556159234`
   - `OWNER_NAME` — `Afzaal Khan`
   - `BOT_NAME` — `ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭`
   - `PREFIX` — `.`
   - `GROQ_API_KEY` *(Optional)* — Free key from Groq Console for `.totext` voice-note transcription
3. Set Build Command to `npm install` and Start Command to `npm start`.
4. A live status & keep-alive dashboard automatically runs on `/` and `/health`.

### Option B: Local / VPS / Termux Setup

```bash
git clone https://github.com/khanak1/KHAN-AI-BOT-v1.git
cd KHAN-AI-BOT-v1
npm install
cp config.env.example config.env
# Edit config.env and paste your SESSION_ID
npm start
```

For 24/7 VPS uptime with PM2:
```bash
npm install -g pm2
pm2 start index.js --name khan-ai-bot
pm2 save
```

---

## ⚡ Core Capabilities (275+ Commands)

### 🤖 Smart Automation & Stealth
- **Auto Status:** Seen, React, Reply, Silent Save (`.silentstatus`) & `.statusdl`
- **Auto React Control:** `.autoreact`, `.reacttarget`, `.addreact`, `.addgpreact`, `.setemoji`
- **Recovery & Privacy:** `.antivv` (View-Once), `.antidelete` (Media + Text), `.antiedit`, `.ghostmode`, `.autoblue`
- **Owner & Access Control:** `.sudo`, `.cmdban`, `.cmdoff`/`.cmdon`, `.afk`, `.autotype`, `.autorecord`, `.bcgc`, `.backup`/`.restore`

### 🕌 Islamic Pro Suite
- **Al-Quran:** `.quran 2:255` — Arabic, Urdu & **Roman Urdu** translation + **8 Qari Audio Tilawat** (`.qari`)
- **Hadith Books:** `.hadith bukhari <no>` & `.hadith muslim <no>` — Any international Hadith number in Arabic, Urdu & Roman Urdu
- **Daily Auto-Posts (PKT):** `.dailyayah`, `.dailyhadith`, `.namazalert`, `.dua` / `.azkar`

### 🎬 Media & AI Studio
- **FFmpeg Studio:** `.trim`, `.splitstatus` (30s parts), `.compress`, `.watermark`, `.reverse`, `.speed`, `.meme`, `.ttp`/`.attp`
- **Zero-Key AI & Tools:** `.imagine` (HD AI image), `.quote` (Status card), `.removebg` (100% local), `.tts` (Urdu/English/Arabic voice note), `.totext` (Groq Whisper)
- **Downloaders:** `.autodl`, YouTube, TikTok, Instagram, Facebook, Spotify & MediaFire

### 🛡️ Group Anti-Raid & Games
- **Raid Protection:** `.lockdown` / `.unlockdown`, `.antispam`, `.antibadword`, `.antitagall`, `.antiforward`, `.antifake`, `.antibot`, `.antisticker`, `.antimedia`
- **PKT Group Timers:** Auto open/close schedule, `.welcome`, `.setrules`/`.rules`, 3-strike `.warn`
- **Engagement:** `.rank`, `.leaderboard`, `.giveaway`, `.tictactoe`, `.quiz`, `.poll`

---

## ⚙️ Configuration Reference (`config.env`)

```env
SESSION_ID=KHAN~your_session_id_here
PREFIX=.
MODE=public
BOT_NAME=ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭
OWNER_NUMBER=923556159234
OWNER_NAME=Afzaal Khan
CHANNEL_INVITE_CODE=0029VaHJSUeC6Zvq89X23w2k
ANTI_DELETE=true
ANTI_VV=true
ANTI_EDIT=true
AUTO_REACT=false
AUTO_STATUS_SEEN=true
AUTO_STATUS_REACT=true
GROQ_API_KEY=
```

---

## 📢 Official Links & Support

- **WhatsApp Channel:** [The'w Khan 🪽💜](https://www.google.com/search?q=https%3A%2F%2Fwhatsapp.com%2Fchannel%2F0029VaHJSUeC6Zvq89X23w2k)
- **Owner WhatsApp:** [+92 355 6159234](https://www.google.com/search?q=https%3A%2F%2Fwa.me%2F923556159234)
- **GitHub Repository:** [khanak1/KHAN-AI-BOT-v1](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2Fkhanak1%2FKHAN-AI-BOT-v1)

---

© 2026 **Afzaal Khan (`ᴹᴿ᭄ᴋʜᴀɴ`)** — **ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭** | Released under the MIT License
