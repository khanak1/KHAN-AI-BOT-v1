const { downloadTiktok, downloadFacebook } = require('./media-dl');

async function compatTiktok(url) {
    const res = await downloadTiktok(url);
    return {
        status: true,
        result: {
            title: res.title,
            dl_link: {
                download_mp4_1: res.video,
                download_mp4_2: res.video,
                download_mp3: res.audio
            }
        }
    };
}

async function compatFacebook(url) {
    try {
        const res = await downloadFacebook(url);
        return {
            status: true,
            result: {
                sd: res.url,
                hd: res.url
            }
        };
    } catch (_) {
        return { status: false, result: { sd: '', hd: '' } };
    }
}

async function sinhalaSub() {
    return { status: false, result: [] };
}

module.exports = {
    downloadTiktok: compatTiktok,
    facebook: compatFacebook,
    sinhalaSub
};
