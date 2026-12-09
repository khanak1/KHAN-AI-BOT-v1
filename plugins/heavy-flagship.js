const fs = require('fs');
const path = require('path');
const os = require('os');
const axios = require('axios');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');
const { cmd } = require('../command');
const config = require('../config');
const heavyStore = require('../lib/heavy-store');
const { urduToRoman } = require('../lib/urdu-roman');

try {
    ffmpeg.setFfmpegPath(ffmpegInstaller.path);
} catch (_) {}

// Authentic Masnoon Duain Library (Arabic + Urdu + Roman Urdu)
const DUA_LIBRARY = {
    subah: {
        title: 'Subah ke Azkar (Morning)',
        arabic: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
        urdu: 'ہم نے صبح کی اور اللہ کی بادشاہی نے صبح کی، تمام تعریفیں اللہ کے لیے ہیں، اللہ کے سوا کوئی معبود نہیں وہ اکیلا ہے اس کا کوئی شریک نہیں۔',
        roman: 'Hum ne subah ki aur Allah ki badshahi ne subah ki, tamam tareefein Allah ke liye hain, Allah ke siwa koi mabood nahi woh akela hai uska koi shareek nahi.'
    },
    shaam: {
        title: 'Shaam ke Azkar (Evening)',
        arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
        urdu: 'ہم نے شام کی اور اللہ کی بادشاہی نے شام کی، تمام تعریفیں اللہ کے لیے ہیں، اللہ کے سوا کوئی معبود نہیں۔',
        roman: 'Hum ne shaam ki aur Allah ki badshahi ne shaam ki, tamam tareefein Allah ke liye hain, Allah ke siwa koi mabood nahi.'
    },
    safar: {
        title: 'Safar ki Dua (Travel)',
        arabic: 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ',
        urdu: 'پاک ہے وہ ذات جس نے اس سواری کو ہمارے تابع کر دیا حالانکہ ہم اسے قابو میں لانے والے نہ تھے، اور بے شک ہم اپنے رب کی طرف لوٹنے والے ہیں۔',
        roman: 'Paak hai woh zaat jis ne is sawari ko hamare tabay kar diya halanke hum isay qabu mein lane wale na the, aur beshak hum apne Rab ki taraf lautne wale hain.'
    },
    khana: {
        title: 'Khana Khane se Pehle ki Dua',
        arabic: 'بِسْمِ اللَّهِ وَعَلَى بَرَكَةِ اللَّهِ',
        urdu: 'اللہ کے نام سے اور اللہ کی برکت پر (شروع کرتا ہوں)۔',
        roman: 'Allah ke naam se aur Allah ki barkat par (shuru karta hoon).'
    },
    sone: {
        title: 'Sone ki Dua (Before Sleep)',
        arabic: 'اللَّهُمَّ بِاسْمِكَ أَمُوتُ وَأَحْيَا',
        urdu: 'اے اللہ! تیرے ہی نام کے ساتھ میں مرتا (سوتا) ہوں اور جیتا (جاگتا) ہوں۔',
        roman: 'Ae Allah! Tere hi naam ke saath main marta (sota) hoon aur jeeta (jaagta) hoon.'
    },
    uthne: {
        title: 'Neend se Uthne ki Dua',
        arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
        urdu: 'تمام تعریفیں اللہ کے لیے ہیں جس نے ہمیں مارنے (سلانے) کے بعد زندہ کیا اور اسی کی طرف لوٹ کر جانا ہے۔',
        roman: 'Tamam tareefein Allah ke liye hain jis ne hamein maarne (sulane) ke baad zinda kiya aur usi ki taraf laut kar jana hai.'
    },
    ghar: {
        title: 'Ghar se Nikalne ki Dua',
        arabic: 'بِسْمِ اللَّهِ تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
        urdu: 'اللہ کے نام سے، میں نے اللہ پر بھروسہ کیا، اور گناہ سے بچنے کی طاقت اور نیکی کرنے کی قوت صرف اللہ ہی کی توفیق سے ہے۔',
        roman: 'Allah ke naam se, maine Allah par bharosa kiya, aur gunah se bachne ki taqat aur neki karne ki quwwat sirf Allah hi ki taufeeq se hai.'
    },
    masjid: {
        title: 'Masjid mein Dakhil Hone ki Dua',
        arabic: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ',
        urdu: 'اے اللہ! میرے لیے اپنی رحمت کے دروازے کھول دے۔',
        roman: 'Ae Allah! Mere liye apni rehmat ke darwaze khol de.'
    },
    ilm: {
        title: 'Ilm mein Izafe ki Dua (Study/Exams)',
        arabic: 'رَبِّ زِدْنِي عِلْمًا',
        urdu: 'اے میرے رب! میرے علم میں اضافہ فرما۔',
        roman: 'Ae mere Rab! Mere ilm mein izafa farma.'
    },
    shifa: {
        title: 'Bimari se Shifa ki Dua',
        arabic: 'أَذْهِبِ الْبَاسَ رَبَّ النَّاسِ، اشْفِ وَأَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ',
        urdu: 'اے لوگوں کے رب! تکلیف دور فرما دے، شفا دے دے، تو ہی شفا دینے والا ہے، تیری شفا کے سوا کوئی شفا نہیں۔',
        roman: 'Ae logon ke Rab! Takleef door farma de, shifa de de, Tu hi shifa dene wala hai, Teri shifa ke siwa koi shifa nahi.'
    },
    barish: {
        title: 'Barish ke Waqt ki Dua',
        arabic: 'اللَّهُمَّ صَيِّبًا نَافِعًا',
        urdu: 'اے اللہ! نفع دینے والی بارش برسا۔',
        roman: 'Ae Allah! Nafa dene wali barish barsa.'
    },
    istighfar: {
        title: 'Istighfar (Maafi ki Dua)',
        arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيَّ الْقَيُّومَ وَأَتُوبُ إِلَيْهِ',
        urdu: 'میں اللہ عظیم سے بخشش مانگتا ہوں جس کے سوا کوئی معبود نہیں، وہ زندہ اور ہمیشہ قائم رہنے والا ہے، اور میں اسی کی طرف توبہ کرتا ہوں۔',
        roman: 'Main Allah Azeem se bakhshish mangta hoon jis ke siwa koi mabood nahi, woh zinda aur hamesha qaim rehne wala hai, aur main usi ki taraf tauba karta hoon.'
    }
};

// Shared Daily Ayah & Hadith Senders (also invoked by index.js PKT scheduler)
async function sendRandomDailyAyah(conn, jid) {
    const randNum = Math.floor(Math.random() * 6236) + 1;
    const qariCode = heavyStore.readHeavy().defaultQari || 'alafasy';
    const qariMap = {
        alafasy: 'ar.alafasy',
        sudais: 'ar.abdurrahmaansudais',
        abdulbasit: 'ar.abdulbasitmurattal',
        husary: 'ar.husary',
        minshawi: 'ar.minshawi',
        maher: 'ar.mahermuaiqly',
        shaatree: 'ar.shaatree',
        hudhaify: 'ar.hudhaify'
    };
    const qariId = qariMap[qariCode] || 'ar.alafasy';
    const res = await axios.get(`https://api.alquran.cloud/v1/ayah/${randNum}/editions/quran-uthmani,ur.jalandhry,${qariId}`, { timeout: 15000 });
    const arr = res.data?.data;
    if (!Array.isArray(arr) || arr.length < 3) return;
    const [ara, urd, aud] = arr;
    const surahNum = ara.surah?.number;
    const ayahNum = ara.numberInSurah;
    let roman = '';
    try {
        const r = await axios.get(`https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/urd-muhammadjunagar-la/${surahNum}/${ayahNum}.json`, { timeout: 10000 });
        roman = r.data?.text || '';
    } catch (_) {
        roman = await urduToRoman(urd.text || '');
    }
    const text =
        `🌅 *DAILY QURAN AYAT — ${config.BOT_NAME}*\n` +
        `🕌 *Surah:* ${ara.surah?.englishName} (${surahNum}:${ayahNum})\n\n` +
        `✨ *Arabic:*\n${ara.text}\n\n` +
        `🇵🇰 *Urdu Tarjuma:*\n${urd.text}\n\n` +
        `📝 *Roman Urdu:*\n${roman}`;
    await conn.sendMessage(jid, { text }).catch(() => {});
    if (aud.audio) {
        await conn.sendMessage(jid, { audio: { url: aud.audio }, mimetype: 'audio/mpeg', ptt: false }).catch(() => {});
    }
}

async function sendRandomDailyHadith(conn, jid) {
    const book = Math.random() < 0.5 ? 'bukhari' : 'muslim';
    const num = Math.floor(Math.random() * 2500) + 1;
    const base = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
    const [araR, urdR] = await Promise.allSettled([
        axios.get(`${base}/ara-${book}/${num}.json`, { timeout: 12000 }),
        axios.get(`${base}/urd-${book}/${num}.json`, { timeout: 12000 })
    ]);
    const araTxt = araR.status === 'fulfilled' ? (araR.value.data?.hadiths?.[0]?.text || '') : '';
    const urdTxt = urdR.status === 'fulfilled' ? (urdR.value.data?.hadiths?.[0]?.text || '') : '';
    if (!araTxt && !urdTxt) return;
    const roman = urdTxt ? await urduToRoman(urdTxt.slice(0, 1100)) : '';
    const title = book === 'bukhari' ? 'Sahih al-Bukhari' : 'Sahih Muslim';
    let out = `🕌 *DAILY HADITH — ${title} #${num}*\n\n`;
    if (araTxt) out += `✨ *Arabic:*\n${araTxt.slice(0, 1100)}\n\n`;
    if (urdTxt) out += `🇵🇰 *Urdu Tarjuma:*\n${urdTxt.slice(0, 1100)}\n\n`;
    if (roman) out += `📝 *Roman Urdu:*\n${roman}\n\n`;
    out += `_Powered by ${config.BOT_NAME}_`;
    await conn.sendMessage(jid, { text: out }).catch(() => {});
}

// ==================== 1. DAILY AYAH AUTO-POST ====================
cmd({
    pattern: "dailyayah",
    alias: ["autoayah"],
    desc: "Schedule automatic daily Quran Ayat + Audio in this chat/group (PKT)",
    category: "islamic",
    react: "🌅",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, reply }) => {
    if (isGroup && !isAdmins && !isOwner) return reply('🚫 Sirf Group Admins ya Owner set kar sakte hain.');
    if (!isGroup && !isOwner) return reply('🚫 Sirf Owner set kar sakta hai.');
    const parts = (q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (parts[0] === 'off') {
        heavyStore.setDailyAyah(from, null);
        return reply('❌ *Daily Ayat Auto-Post OFF* kar diya gaya.');
    }
    if (parts[0] === 'on') {
        let timeStr = '07:00';
        if (parts[1] && /^\d{1,2}:\d{2}$/.test(parts[1])) {
            const [h, mn] = parts[1].split(':').map(Number);
            if (h <= 23 && mn <= 59) timeStr = `${String(h).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
        }
        heavyStore.setDailyAyah(from, timeStr);
        return reply(`✅ *Daily Quran Ayat ON!*\nHar roz *${timeStr} PKT* par Arabic + Urdu + Roman Urdu + Qari Tilawat automatically bheji jayegi.`);
    }
    const cur = heavyStore.readHeavy().dailyAyah?.[from];
    return reply(`🌅 *Daily Ayat:* ${cur ? `ON (${cur} PKT)` : 'OFF ❌'}\nUse: \`.dailyayah on 07:00\` ya \`.dailyayah off\``);
});

// ==================== 2. DAILY HADITH AUTO-POST ====================
cmd({
    pattern: "dailyhadith",
    alias: ["autohadith"],
    desc: "Schedule automatic daily Sahih Bukhari/Muslim Hadith in this chat/group (PKT)",
    category: "islamic",
    react: "🕌",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, reply }) => {
    if (isGroup && !isAdmins && !isOwner) return reply('🚫 Sirf Group Admins ya Owner set kar sakte hain.');
    if (!isGroup && !isOwner) return reply('🚫 Sirf Owner set kar sakta hai.');
    const parts = (q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (parts[0] === 'off') {
        heavyStore.setDailyHadith(from, null);
        return reply('❌ *Daily Hadith Auto-Post OFF* kar diya gaya.');
    }
    if (parts[0] === 'on') {
        let timeStr = '08:00';
        if (parts[1] && /^\d{1,2}:\d{2}$/.test(parts[1])) {
            const [h, mn] = parts[1].split(':').map(Number);
            if (h <= 23 && mn <= 59) timeStr = `${String(h).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
        }
        heavyStore.setDailyHadith(from, timeStr);
        return reply(`✅ *Daily Hadith ON!*\nHar roz *${timeStr} PKT* par Sahih Bukhari/Muslim ki Hadith (Arabic + Urdu + Roman Urdu) bheji jayegi.`);
    }
    const cur = heavyStore.readHeavy().dailyHadith?.[from];
    return reply(`🕌 *Daily Hadith:* ${cur ? `ON (${cur} PKT)` : 'OFF ❌'}\nUse: \`.dailyhadith on 08:00\` ya \`.dailyhadith off\``);
});

// ==================== 3. AUTO NAMAZ TIME ALERT (PAKISTAN) ====================
cmd({
    pattern: "namazalert",
    alias: ["azanalert", "prayertimealert"],
    desc: "Auto Fajr-to-Isha Namaz Time alerts for any Pakistani city",
    category: "islamic",
    react: "🕌",
    filename: __filename
}, async (conn, mek, m, { from, q, isGroup, isAdmins, isOwner, reply }) => {
    if (isGroup && !isAdmins && !isOwner) return reply('🚫 Sirf Group Admins ya Owner set kar sakte hain.');
    if (!isGroup && !isOwner) return reply('🚫 Sirf Owner set kar sakta hai.');
    const parts = (q || '').trim().split(/\s+/).filter(Boolean);
    const action = (parts[0] || '').toLowerCase();
    if (action === 'off') {
        heavyStore.setNamazAlert(from, null);
        return reply('❌ *Auto Namaz Alert OFF* kar diya gaya.');
    }
    if (action === 'on') {
        const city = parts.slice(1).join(' ') || 'Lahore';
        heavyStore.setNamazAlert(from, city);
        return reply(`🕌 *Auto Namaz Alert ON (${city}, Pakistan)!*\nFajr, Dhuhr, Asr, Maghrib aur Isha ke exact PKT waqt par is chat mein automatic reminder aayega.`);
    }
    const cur = heavyStore.readHeavy().namazAlert?.[from];
    return reply(`🕌 *Auto Namaz Alert:* ${cur ? `ON (${cur})` : 'OFF ❌'}\nUse: \`.namazalert on Lahore\` ya \`.namazalert on Karachi\` ya \`.namazalert off\``);
});

// ==================== 4. MASNOON DUA & AZKAR ====================
cmd({
    pattern: "dua",
    alias: ["azkar", "duain"],
    desc: "Authentic Masnoon Duain with Arabic, Urdu & Roman Urdu",
    category: "islamic",
    react: "🤲",
    filename: __filename
}, async (conn, mek, m, { q, reply }) => {
    const key = (q || '').trim().toLowerCase();
    if (!key) {
        const topics = Object.keys(DUA_LIBRARY).map((k, i) => `${i + 1}. \`.dua ${k}\` — ${DUA_LIBRARY[k].title}`).join('\n');
        return reply(`🤲 *MASNOON DUAIN & AZKAR*\n\n${topics}\n\n_Kisi bhi dua ke liye uska command likhein (e.g. \`.dua safar\` ya \`.dua random\`)_`);
    }
    const chosen = key === 'random'
        ? Object.values(DUA_LIBRARY)[Math.floor(Math.random() * Object.keys(DUA_LIBRARY).length)]
        : DUA_LIBRARY[key];
    if (!chosen) {
        return reply(`❌ Yeh topic nahi mila! Available: ${Object.keys(DUA_LIBRARY).map(k => `\`${k}\``).join(', ')}`);
    }
    return reply(
        `🤲 *${chosen.title}*\n\n` +
        `✨ *Arabic:*\n${chosen.arabic}\n\n` +
        `🇵🇰 *Urdu Tarjuma:*\n${chosen.urdu}\n\n` +
        `📝 *Roman Urdu:*\n${chosen.roman}\n\n` +
        `_Powered by ${config.BOT_NAME}_`
    );
});

// ==================== 5. FREE AI IMAGE GENERATOR (.imagine) ====================
cmd({
    pattern: "imagine",
    alias: ["aiimage", "genimg", "draw"],
    desc: "Generate HD AI image from text prompt (100% free, zero API key)",
    category: "ai",
    react: "🎨",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    const prompt = (q || '').trim();
    if (!prompt) return reply('🎨 Usage: `.imagine cyberpunk Lahore street at night, ultra HD`');
    try {
        await reply('🎨 *AI Image generate ho rahi hai... (5–10 sec)*');
        const seed = Math.floor(Math.random() * 999999);
        const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&seed=${seed}&nologo=true`;
        const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 45000 });
        const buf = Buffer.from(res.data);
        if (!buf || buf.length < 2000) throw new Error('Empty image response');
        await conn.sendMessage(from, {
            image: buf,
            caption: `🎨 *AI Generated Image*\n📝 *Prompt:* ${prompt}\n_${config.BOT_NAME}_`
        }, { quoted: mek });
    } catch (e) {
        return reply('❌ AI Image generate nahi ho saki (free server busy ho sakta hai). Thodi der baad dobara try karein.');
    }
});

// ==================== 6. AESTHETIC STATUS QUOTE CARD (.quote) ====================
cmd({
    pattern: "quote",
    alias: ["quotecard", "qcard"],
    desc: "Render any text/shayari onto a stylish dark 1080x1080 status quote card",
    category: "media",
    react: "🖼️",
    filename: __filename
}, async (conn, mek, m, { from, q, pushname, reply }) => {
    const raw = (q || '').trim();
    if (!raw) return reply('🖼️ Usage: `.quote Waqt sab kuch sikha deta hai | Author Name`');
    const [quoteText, authorRaw] = raw.split('|').map(s => s.trim());
    const author = authorRaw || pushname || config.OWNER_NAME || 'Afzaal Khan';

    // Wrap lines cleanly for 1080x1080 card
    const words = quoteText.slice(0, 220).split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
        if ((cur + ' ' + w).trim().length > 26) {
            if (cur) lines.push(cur);
            cur = w;
        } else {
            cur = (cur + ' ' + w).trim();
        }
    }
    if (cur) lines.push(cur);
    const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'").replace(/%/g, '\\%');
    const bodyEsc = esc(lines.slice(0, 7).join('\n'));
    const authEsc = esc(`— ${author}`);
    const sigEsc = esc('THE KHAN-AI');

    const outFile = path.join(os.tmpdir(), `khan_quote_${Date.now()}.png`);
    try {
        await new Promise((resolve, reject) => {
            ffmpeg()
                .input('color=c=0x0d111d:s=1080x1080:d=1')
                .inputFormat('lavfi')
                .frames(1)
                .videoFilters([
                    'drawbox=x=60:y=60:w=960:h=960:color=0xd4af37@0.55:t=4',
                    `drawtext=text='${bodyEsc}':fontcolor=0xf8fafc:fontsize=50:line_spacing=18:x=(w-tw)/2:y=(h-th)/2-40`,
                    `drawtext=text='${authEsc}':fontcolor=0xd4af37:fontsize=34:x=(w-tw)/2:y=h-180`,
                    `drawtext=text='${sigEsc}':fontcolor=0x94a3b8:fontsize=24:x=(w-tw)/2:y=h-110`
                ])
                .on('end', resolve)
                .on('error', reject)
                .save(outFile);
        });
        await conn.sendMessage(from, {
            image: fs.readFileSync(outFile),
            caption: `🖼️ *Status Quote Card Ready!*`
        }, { quoted: mek });
    } catch (e) {
        return reply('❌ Quote card error: ' + e.message);
    } finally {
        try { if (fs.existsSync(outFile)) fs.unlinkSync(outFile); } catch (_) {}
    }
});

// ==================== 7. ANTI-SPAM DM (INBOX FLOOD SHIELD) ====================
cmd({
    pattern: "antispamdm",
    alias: ["dmshield", "antiflooddm"],
    desc: "Auto-warn and block unknown users flooding your private DM",
    category: "owner",
    react: "🛡️",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner use kar sakta hai.');
    const arg = (q || '').trim().toLowerCase();
    if (arg === 'on') {
        heavyStore.setAntiSpamDm(true);
        return reply('🛡️ *Anti-Spam DM ON!* Agar koi unknown user 6 seconds mein 8+ messages flood karega to warning milegi aur 12+ par auto-block ho jayega.');
    }
    if (arg === 'off') {
        heavyStore.setAntiSpamDm(false);
        return reply('❌ *Anti-Spam DM OFF!*');
    }
    return reply(`🛡️ *Anti-Spam DM:* ${heavyStore.readHeavy().antiSpamDm ? 'ON ✅' : 'OFF ❌'}\nUse: \`.antispamdm on\` ya \`.antispamdm off\``);
});

// ==================== 8. AUTO ERROR-ALERT TO OWNER DM ====================
cmd({
    pattern: "erroralert",
    alias: ["crashalert"],
    desc: "Send plugin error reports automatically to Owner DM",
    category: "owner",
    react: "🚨",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    if (!isOwner) return reply('🚫 Sirf Owner use kar sakta hai.');
    const arg = (q || '').trim().toLowerCase();
    if (arg === 'on') {
        heavyStore.setErrorAlert(true);
        return reply('🚨 *Auto Error-Alert ON!* Kisi bhi plugin mein error aane par summary aap ke Owner DM mein mil jayegi.');
    }
    if (arg === 'off') {
        heavyStore.setErrorAlert(false);
        return reply('❌ *Auto Error-Alert OFF!*');
    }
    return reply(`🚨 *Auto Error-Alert:* ${heavyStore.readHeavy().errorAlert ? 'ON ✅' : 'OFF ❌'}\nUse: \`.erroralert on\` ya \`.erroralert off\``);
});

module.exports = { sendRandomDailyAyah, sendRandomDailyHadith };
