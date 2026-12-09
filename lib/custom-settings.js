const fs = require('fs');
const path = require('path');

const SETTINGS_DIR = path.join(__dirname, '..', 'data');
const SETTINGS_FILE = path.join(SETTINGS_DIR, 'custom-settings.json');

function loadSavedSettings() {
    try {
        if (fs.existsSync(SETTINGS_FILE)) {
            const raw = fs.readFileSync(SETTINGS_FILE, 'utf8');
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') return parsed;
        }
    } catch (err) {
        console.log('Custom settings load error:', err.message);
    }
    return {};
}

function saveSettings(overrides) {
    try {
        if (!fs.existsSync(SETTINGS_DIR)) {
            fs.mkdirSync(SETTINGS_DIR, { recursive: true });
        }
        const current = loadSavedSettings();
        const merged = { ...current, ...overrides };
        fs.writeFileSync(SETTINGS_FILE, JSON.stringify(merged, null, 2), 'utf8');
        return merged;
    } catch (err) {
        console.log('Custom settings save error:', err.message);
        return overrides;
    }
}

function applySavedSettings(config) {
    const saved = loadSavedSettings();
    for (const [key, value] of Object.entries(saved)) {
        if (value !== undefined && value !== null) {
            config[key] = String(value);
        }
    }
    return config;
}

module.exports = {
    loadSavedSettings,
    saveSettings,
    applySavedSettings
};
