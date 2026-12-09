const axios = require('axios');

// High-frequency Islamic & Urdu vocabulary for clean local Roman Urdu transliteration fallback
const WORD_MAP = {
    'اللہ': 'Allah',
    'الله': 'Allah',
    'تعالیٰ': 'Taala',
    'تعالی': 'Taala',
    'رسول': 'Rasool',
    'نبی': 'Nabi',
    'صلی': 'Sallallahu',
    'علیہ': 'Alaihi',
    'وسلم': 'Wasallam',
    'ﷺ': '(S.A.W)',
    'رضی': 'RaziAllahu',
    'عنہ': 'Anhu',
    'عنہا': 'Anha',
    'عنہم': 'Anhum',
    'حدیث': 'Hadees',
    'قرآن': 'Quran',
    'آیت': 'Ayat',
    'سورۃ': 'Surah',
    'سورت': 'Surah',
    'بیان': 'bayan',
    'فرمایا': 'farmaya',
    'فرماتے': 'farmate',
    'کہا': 'kaha',
    'کہتے': 'kehte',
    'سنا': 'suna',
    'حضرت': 'Hazrat',
    'امام': 'Imam',
    'صحیح': 'Sahih',
    'بخاری': 'Bukhari',
    'مسلم': 'Muslim',
    'نماز': 'namaz',
    'روزہ': 'roza',
    'زکوٰۃ': 'zakat',
    'زکوۃ': 'zakat',
    'حج': 'hajj',
    'ایمان': 'imaan',
    'اسلام': 'Islam',
    'مسلمان': 'Musalman',
    'مومن': 'Momin',
    'جنت': 'Jannat',
    'جہنم': 'Jahannam',
    'دوزخ': 'Dozakh',
    'قیامت': 'Qayamat',
    'آخرت': 'Aakhirat',
    'دنیا': 'dunya',
    'گناہ': 'gunah',
    'ثواب': 'sawab',
    'نیکی': 'neki',
    'عمل': 'amal',
    'اعمال': 'aamaal',
    'نیت': 'niyyat',
    'نیتوں': 'niyyaton',
    'دارومدار': 'daromadar',
    'مسجد': 'Masjid',
    'نبوی': 'Nabawi',
    'منبر': 'mimbar',
    'شخص': 'shakhs',
    'آدمی': 'aadmi',
    'لوگ': 'log',
    'لوگوں': 'logon',
    'اور': 'aur',
    'ہے': 'hai',
    'ہیں': 'hain',
    'تھا': 'tha',
    'تھی': 'thi',
    'تھے': 'the',
    'ہو': 'ho',
    'ہوتا': 'hota',
    'ہوتی': 'hoti',
    'ہوتے': 'hote',
    'ہوگا': 'hoga',
    'کر': 'kar',
    'کرتا': 'karta',
    'کرتے': 'karte',
    'کی': 'ki',
    'کا': 'ka',
    'کے': 'ke',
    'کو': 'ko',
    'سے': 'se',
    'میں': 'mein',
    'پر': 'par',
    'نے': 'ne',
    'کہ': 'ke',
    'جو': 'jo',
    'جس': 'jis',
    'جن': 'jin',
    'وہ': 'woh',
    'یہ': 'yeh',
    'اس': 'us',
    'ان': 'un',
    'ہم': 'hum',
    'تم': 'tum',
    'آپ': 'aap',
    'اپنے': 'apne',
    'اپنی': 'apni',
    'اپنا': 'apna',
    'نہیں': 'nahi',
    'نہ': 'na',
    'بھی': 'bhi',
    'ہی': 'hi',
    'تو': 'to',
    'پھر': 'phir',
    'جب': 'jab',
    'تب': 'tab',
    'اگر': 'agar',
    'مگر': 'magar',
    'لیکن': 'lekin',
    'کیونکہ': 'kyunki',
    'لیے': 'liye',
    'ساتھ': 'saath',
    'بعد': 'baad',
    'پہلے': 'pehle',
    'پاس': 'paas',
    'طرف': 'taraf',
    'اندر': 'andar',
    'باہر': 'bahar',
    'اوپر': 'oopar',
    'نیچے': 'neeche',
    'سب': 'sab',
    'ہر': 'har',
    'کوئی': 'koi',
    'کچھ': 'kuch',
    'بہت': 'bohat',
    'زیادہ': 'zyada',
    'کم': 'kam',
    'بڑا': 'bada',
    'چھوٹا': 'chhota',
    'اچھا': 'achha',
    'برا': 'bura',
    'سچ': 'sach',
    'جھوٹ': 'jhooth',
    'حق': 'haq',
    'باطل': 'baatil',
    'دل': 'dil',
    'زبان': 'zuban',
    'ہاتھ': 'haath',
    'آنکھ': 'aankh',
    'پانی': 'paani',
    'کھانا': 'khana',
    'گھر': 'ghar',
    'ماں': 'maa',
    'باپ': 'baap',
    'والدین': 'walidain',
    'بھائی': 'bhai',
    'بہن': 'behen',
    'بیوی': 'biwi',
    'بیٹا': 'beta',
    'بیٹی': 'beti',
    'ہجرت': 'hijrat',
    'انہوں': 'unhon',
    'مجھے': 'mujhe',
    'حاصل': 'hasil',
    'ہوئی': 'hui',
    'ہوا': 'hua',
    'بن': 'bin',
    'ابو': 'Abu',
    'عمر': 'Umar',
    'علی': 'Ali',
    'عثمان': 'Usman',
    'عائشہ': 'Aisha',
    'محمد': 'Muhammad',
    'ابراہیم': 'Ibrahim',
    'موسیٰ': 'Moosa',
    'عیسیٰ': 'Eesa'
};

const CHAR_MAP = {
    'ا': 'a', 'آ': 'aa', 'أ': 'a', 'إ': 'i', 'ء': "'",
    'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't', 'ث': 's',
    'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh',
    'د': 'd', 'ڈ': 'd', 'ذ': 'z', 'ر': 'r', 'ڑ': 'r', 'ز': 'z', 'ژ': 'zh',
    'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z', 'ط': 't', 'ظ': 'z',
    'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ک': 'k', 'ك': 'k', 'گ': 'g',
    'ل': 'l', 'م': 'm', 'ن': 'n', 'ں': 'n', 'و': 'o', 'ؤ': 'o',
    'ہ': 'h', 'ھ': 'h', 'ۃ': 't', 'ه': 'h',
    'ی': 'i', 'ي': 'i', 'ئ': 'i', 'ے': 'e',
    '۔': '.', '،': ',', '؟': '?', '؛': ';',
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
    '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9'
};

function localUrduToRoman(urduText) {
    if (!urduText) return '';
    let cleaned = String(urduText)
        .replace(/صلی اللہ علیہ وسلم/g, '(S.A.W)')
        .replace(/رضی اللہ عنہ/g, '(R.A)')
        .replace(/رضی اللہ عنہا/g, '(R.A)')
        .replace(/رضی اللہ عنہم/g, '(R.A)')
        .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, ''); // strip diacritics

    const tokens = cleaned.split(/(\s+|[.,?!؛،۔()\[\]«»"']+)/);
    const out = tokens.map(tok => {
        if (!tok || /^\s+$/.test(tok)) return tok;
        if (WORD_MAP[tok]) return WORD_MAP[tok];
        if (!/[\u0600-\u06FF]/.test(tok)) return tok;
        let res = '';
        for (let i = 0; i < tok.length; i++) {
            const ch = tok[i];
            if (CHAR_MAP[ch] !== undefined) {
                res += CHAR_MAP[ch];
            } else {
                res += ch;
            }
        }
        return res;
    });
    return out.join('').replace(/\s{2,}/g, ' ').trim();
}

async function urduToRoman(urduText) {
    if (!urduText) return '';
    const text = String(urduText).trim();
    // Try Google Translate phonetic Roman Urdu (dt=rm) first with short timeout
    try {
        const chunks = [];
        for (let i = 0; i < text.length; i += 600) {
            chunks.push(text.slice(i, i + 600));
        }
        const results = [];
        for (const chunk of chunks.slice(0, 4)) {
            const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ur&tl=en&dt=rm&q=${encodeURIComponent(chunk)}`;
            const res = await axios.get(url, { timeout: 3500 });
            const romanParts = (res.data?.[0] || [])
                .map(item => (Array.isArray(item) && item.length > 3 && item[3]) ? item[3] : '')
                .filter(Boolean);
            if (!romanParts.length) throw new Error('No roman returned');
            results.push(romanParts.join(' '));
        }
        const joined = results.join(' ').trim();
        if (joined && joined.length > 5) return joined;
    } catch (_) {
        // Fallback to local Urdu-to-Roman transliterator
    }
    return localUrduToRoman(text);
}

module.exports = { urduToRoman, localUrduToRoman };
