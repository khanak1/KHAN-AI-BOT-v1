const axios = require('axios');
const { cmd } = require('../command');
const config = require('../config');
const heavyStore = require('../lib/heavy-store');
const { urduToRoman } = require('../lib/urdu-roman');

const QARI_LIST = {
    alafasy: { id: 'ar.alafasy', name: 'Sheikh Mishary Rashid Alafasy' },
    sudais: { id: 'ar.abdurrahmaansudais', name: 'Sheikh Abdurrahmaan As-Sudais' },
    abdulbasit: { id: 'ar.abdulbasitmurattal', name: 'Qari Abdul Basit (Murattal)' },
    husary: { id: 'ar.husary', name: 'Sheikh Mahmoud Khalil Al-Husary' },
    minshawi: { id: 'ar.minshawi', name: 'Sheikh Muhammad Siddiq Al-Minshawi' },
    maher: { id: 'ar.mahermuaiqly', name: 'Sheikh Maher Al-Muaiqly' },
    shaatree: { id: 'ar.shaatree', name: 'Sheikh Abu Bakr Ash-Shaatree' },
    hudhaify: { id: 'ar.hudhaify', name: 'Sheikh Ali Al-Hudhaify' }
};

function resolveQari(code) {
    const key = String(code || '').toLowerCase().trim();
    if (QARI_LIST[key]) return { key, ...QARI_LIST[key] };
    const defKey = heavyStore.readHeavy().defaultQari || 'alafasy';
    return { key: defKey, ...(QARI_LIST[defKey] || QARI_LIST.alafasy) };
}

// ==================== 1. QARI LIST & DEFAULT QARI ====================
cmd({
    pattern: "qari",
    alias: ["qaris", "reciters", "setqari"],
    desc: "List available Quran Qaris or set default Qari",
    category: "islamic",
    react: "🎙️",
    filename: __filename
}, async (conn, mek, m, { q, isOwner, reply }) => {
    try {
        const arg = (q || '').trim().toLowerCase();
        if (arg) {
            if (!QARI_LIST[arg]) {
                return reply(`❌ *Qari nahi mila!*\nAvailable codes: ${Object.keys(QARI_LIST).map(k => `\`${k}\``).join(', ')}`);
            }
            if (!isOwner) return reply('🚫 Default Qari sirf Owner change kar sakta hai. Aap `.quran 2:255 ' + arg + '` likh kar directly sun sakte hain!');
            heavyStore.setDefaultQari(arg);
            return reply(`✅ *Default Qari Set:* ${QARI_LIST[arg].name} (\`${arg}\`)\nAb har \`.quran\` command par inki tilawat aayegi.`);
        }

        const current = heavyStore.readHeavy().defaultQari || 'alafasy';
        const lines = Object.entries(QARI_LIST).map(([k, v], i) =>
            `${i + 1}. \`${k}\` — ${v.name}${k === current ? ' *(Default ✅)*' : ''}`
        );
        return reply(
            `🎙️ *QURAN AUDIO QARI LIST*\n\n${lines.join('\n')}\n\n` +
            `📌 *Use kaise karein:*\n` +
            `• \`.quran 2:255 sudais\` (Specific Qari ki tilawat)\n` +
            `• \`.setqari abdulbasit\` (Default Qari set karein — Owner)`
        );
    } catch (e) {
        return reply('❌ Qari list error: ' + e.message);
    }
});

// ==================== 2. QURAN (ARABIC + URDU + ROMAN URDU + AUDIO TILAWAT) ====================
cmd({
    pattern: "quran",
    alias: ["ayah", "ayat", "tilawat"],
    desc: "Get any Quran Ayah with Arabic, Urdu, Roman Urdu & Qari Audio",
    category: "islamic",
    react: "📖",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        const parts = (q || '').trim().split(/\s+/).filter(Boolean);
        let ref = parts[0] || '';
        let qariArg = parts[1] || '';

        if (!ref || ref.toLowerCase() === 'random') {
            // Random Ayah between 1 and 6236
            ref = String(Math.floor(Math.random() * 6236) + 1);
        } else if (/^\d+$/.test(ref) && parts[1] && /^\d+$/.test(parts[1])) {
            // Allow ".quran 2 255 sudais" format too
            ref = `${parts[0]}:${parts[1]}`;
            qariArg = parts[2] || '';
        }

        const qari = resolveQari(qariArg);
        const editions = `quran-uthmani,ur.jalandhry,${qari.id}`;
        const apiUrl = `https://api.alquran.cloud/v1/ayah/${encodeURIComponent(ref)}/editions/${editions}`;

        const res = await axios.get(apiUrl, { timeout: 15000 });
        const dataArr = res.data?.data;
        if (!Array.isArray(dataArr) || dataArr.length < 3) {
            return reply('❌ *Ayat nahi mili!*\nExample: `.quran 2:255` ya `.quran 1:1 sudais` ya `.quran random`');
        }

        const arabicData = dataArr[0];
        const urduData = dataArr[1];
        const audioData = dataArr[2];

        const surahNum = arabicData.surah?.number;
        const ayahNum = arabicData.numberInSurah;
        const surahName = arabicData.surah?.englishName || `Surah ${surahNum}`;
        const surahArabic = arabicData.surah?.name || '';
        const arabicText = arabicData.text || '';
        const urduText = urduData.text || '';
        const audioUrl = audioData.audio || '';

        // Fetch authentic human-written Roman Urdu from fawazahmed0/quran-api CDN
        let romanUrdu = '';
        try {
            const romanUrl = `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/urd-muhammadjunagar-la/${surahNum}/${ayahNum}.json`;
            const rRes = await axios.get(romanUrl, { timeout: 10000 });
            romanUrdu = rRes.data?.text || '';
        } catch (_) {
            romanUrdu = await urduToRoman(urduText);
        }

        const msgText =
            `📖 *AL-QURAN AL-KAREEM*\n` +
            `🕌 *Surah:* ${surahName} (${surahArabic})\n` +
            `🔢 *Reference:* ${surahNum}:${ayahNum} | *Juz:* ${arabicData.juz}\n\n` +
            `✨ *Arabic:*\n${arabicText}\n\n` +
            `🇵🇰 *Urdu Tarjuma:*\n${urduText}\n\n` +
            `📝 *Roman Urdu Tarjuma:*\n${romanUrdu}\n\n` +
            `🎙️ *Qari:* ${qari.name}\n` +
            `_Tip: Qari change karne ke liye \`.qari\` likhein — ${config.BOT_NAME}_`;

        await conn.sendMessage(from, { text: msgText }, { quoted: mek });

        if (audioUrl) {
            await conn.sendMessage(from, {
                audio: { url: audioUrl },
                mimetype: 'audio/mpeg',
                ptt: false
            }, { quoted: mek });
        }
    } catch (e) {
        return reply(
            `❌ *Ayat fetch nahi ho saki!*\n` +
            `Sahi format use karein:\n` +
            `• \`.quran 2:255\` (Ayat-ul-Kursi)\n` +
            `• \`.quran 2:255 sudais\` (Custom Qari)\n` +
            `• \`.quran random\` (Random Ayat)\n` +
            `• \`.qari\` (8 Qari sahibs ki list)`
        );
    }
});

// ==================== 3. HADITH (SAHIH BUKHARI & SAHIH MUSLIM — ANY INTERNATIONAL NUMBER) ====================
async function fetchHadith(book, num) {
    const base = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
    const [araRes, urdRes, engRes] = await Promise.allSettled([
        axios.get(`${base}/ara-${book}/${num}.json`, { timeout: 12000 }),
        axios.get(`${base}/urd-${book}/${num}.json`, { timeout: 12000 }),
        axios.get(`${base}/eng-${book}/${num}.json`, { timeout: 12000 })
    ]);

    const ara = araRes.status === 'fulfilled' ? araRes.value.data : null;
    const urd = urdRes.status === 'fulfilled' ? urdRes.value.data : null;
    const eng = engRes.status === 'fulfilled' ? engRes.value.data : null;

    if (!ara && !urd && !eng) return null;

    const meta = (urd || eng || ara)?.metadata || {};
    const sectionObj = meta.section || {};
    const sectionName = Object.values(sectionObj)[0] || '';

    const araText = ara?.hadiths?.[0]?.text || '';
    const urdText = urd?.hadiths?.[0]?.text || '';
    const engText = eng?.hadiths?.[0]?.text || '';
    const hadithNo = (urd || ara || eng)?.hadiths?.[0]?.hadithnumber || num;

    return {
        bookTitle: book === 'bukhari' ? 'Sahih al-Bukhari' : 'Sahih Muslim',
        hadithNo,
        sectionName,
        araText,
        urdText,
        engText
    };
}

cmd({
    pattern: "hadith",
    alias: ["hadees", "bukhari", "muslim"],
    desc: "Get any Sahih Bukhari or Sahih Muslim Hadith by international number (Arabic + Urdu + Roman Urdu)",
    category: "islamic",
    react: "🕌",
    filename: __filename
}, async (conn, mek, m, { from, command, q, reply }) => {
    try {
        const cmdLower = String(command || '').toLowerCase();
        const parts = (q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);

        let book = 'bukhari';
        let num = null;

        if (cmdLower === 'bukhari' || cmdLower === 'muslim') {
            book = cmdLower;
            if (parts[0] && /^\d+$/.test(parts[0])) num = parseInt(parts[0], 10);
        } else {
            if (parts[0] === 'muslim' || parts[0] === 'm') {
                book = 'muslim';
                if (parts[1] && /^\d+$/.test(parts[1])) num = parseInt(parts[1], 10);
            } else if (parts[0] === 'bukhari' || parts[0] === 'b') {
                book = 'bukhari';
                if (parts[1] && /^\d+$/.test(parts[1])) num = parseInt(parts[1], 10);
            } else if (parts[0] && /^\d+$/.test(parts[0])) {
                book = 'bukhari';
                num = parseInt(parts[0], 10);
            } else {
                book = Math.random() < 0.5 ? 'bukhari' : 'muslim';
            }
        }

        const maxNum = book === 'bukhari' ? 7563 : 7563;
        if (!num) {
            num = Math.floor(Math.random() * 3000) + 1;
        }
        if (num < 1 || num > maxNum) {
            return reply(`❌ Valid international Hadith number dein (1 se ${maxNum} tak).\nExample: \`.hadith bukhari 1\` ya \`.hadith muslim 1\``);
        }

        const data = await fetchHadith(book, num);
        if (!data || (!data.araText && !data.urdText && !data.engText)) {
            return reply(`❌ *${book === 'bukhari' ? 'Sahih Bukhari' : 'Sahih Muslim'} Hadith #${num}* nahi mili. Koi doosra number try karein.`);
        }

        const trimText = (t, max = 1400) => (t && t.length > max ? t.slice(0, max) + '...' : (t || ''));
        const romanUrdu = data.urdText ? await urduToRoman(trimText(data.urdText, 1200)) : '';

        let out = `🕌 *${data.bookTitle.toUpperCase()}*\n`;
        out += `🔢 *International Hadith #:* ${data.hadithNo}\n`;
        if (data.sectionName) out += `📚 *Chapter:* ${data.sectionName}\n`;
        out += `\n`;

        if (data.araText) out += `✨ *Arabic:*\n${trimText(data.araText, 1200)}\n\n`;
        if (data.urdText) out += `🇵🇰 *Urdu Tarjuma:*\n${trimText(data.urdText, 1200)}\n\n`;
        if (romanUrdu) out += `📝 *Roman Urdu Tarjuma:*\n${romanUrdu}\n\n`;
        if (!data.urdText && data.engText) out += `🇬🇧 *English:*\n${trimText(data.engText, 1200)}\n\n`;

        out += `_Examples: \`.hadith bukhari 1\` | \`.hadith muslim 1\` | \`.bukhari 50\` — ${config.BOT_NAME}_`;

        return conn.sendMessage(from, { text: out }, { quoted: mek });
    } catch (e) {
        return reply('❌ Hadith fetch error: ' + e.message);
    }
});
