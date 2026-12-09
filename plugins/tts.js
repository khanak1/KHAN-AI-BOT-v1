const axios = require('axios');
const config = require('../config')
const {cmd , commands} = require('../command')
const googleTTS = require('google-tts-api')

cmd({
    pattern: "trt",
    alias: ["translate"],
    desc: "🌍 Translate text between languages",
    react: "⚡",
    category: "other",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        const args = q.split(' ');
        if (args.length < 2) return reply("❗ Please provide a language code and text. Usage: .translate [language code] [text]");

        const targetLang = args[0];
        const textToTranslate = args.slice(1).join(' ');

        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(textToTranslate)}&langpair=en|${targetLang}`;

        const response = await axios.get(url);
        const translation = response.data.responseData.translatedText;

        const translationMessage = `> *ᴵᴬᴹ ᴛʜᴇ᭄ᴋʜᴀɴ-ᴀɪ 🎭 TRANSLATION*

> 🔤 *Original*: ${textToTranslate}

> 🔠 *Translated*: ${translation}

> 🌐 *Language*: ${targetLang.toUpperCase()}`;

        return reply(translationMessage);
    } catch (e) {
        console.log(e);
        return reply("⚠️ An error occurred data while translating the your text. Please try again later🤕");
    }
});

//____________________________TTS___________________________
cmd({
    pattern: "tts",
    alias: ["say", "voice"],
    desc: "Convert text to Urdu/English/Arabic voice note (100% free)",
    category: "media",
    react: "🗣️",
    filename: __filename
},
async(conn, mek, m, { from, q, reply }) => {
    try {
        if (!q || !q.trim()) {
            return reply("📌 Usage: `.tts Assalam o Alaikum` (Default Urdu)\nLanguage change: `.tts en Hello` | `.tts ar Marhaba` | `.tts hi Namaste`");
        }
        const parts = q.trim().split(/\s+/);
        let lang = 'ur';
        let text = q.trim();
        const langs = ['ur', 'en', 'ar', 'hi', 'fr', 'es', 'tr', 'de'];
        if (parts.length >= 2 && langs.includes(parts[0].toLowerCase())) {
            lang = parts[0].toLowerCase();
            text = parts.slice(1).join(' ');
        }
        const url = googleTTS.getAudioUrl(text.slice(0, 200), {
            lang,
            slow: false,
            host: 'https://translate.google.com',
        });
        await conn.sendMessage(from, { audio: { url }, mimetype: 'audio/mpeg', ptt: true }, { quoted: mek });
    } catch (e) {
        return reply("❌ TTS error: " + e.message);
    }
});
