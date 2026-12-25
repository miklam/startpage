// ==========================================================================
// main.js - Minimalist CLI / Kanban Startpage Logic (Zen Essential Edition)
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

let hintMap = new Map();       // Maps 'sb' -> <a> element
let hintBuffer = '';           // Current 1-2 character Vim sequence
let hintTimer = null;          // Auto-clears stale single-key buffer

function initializeApp() {
    populateKanban();
    updateGreeting();
    setupCommandInput();
    setupVimHints();
    startClock();
    fetchWeather();
}

/**
 * Generate a unique 2-letter keybind from a bookmark label
 */
function generateHint(label, usedHints) {
    const clean = label.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    const words = clean.split(/\s+/).filter(Boolean);
    const candidates = [];

    // 1. Multi-word initials (e.g. "Proton Mail" -> "pm")
    if (words.length >= 2) {
        candidates.push(words[0][0] + words[1][0]);
        if (words[1].length > 1) candidates.push(words[0][0] + words[1][1]);
    }

    // 2. First two characters (e.g. "Swedbank" -> "sw")
    const joined = words.join('');
    if (joined.length >= 2) {
        candidates.push(joined.slice(0, 2));
    }

    // 3. Fallback combinations from first letter + other characters
    const alpha = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const first = joined[0] || 'x';
    for (let i = 1; i < joined.length; i++) {
        candidates.push(first + joined[i]);
    }
    for (const c of alpha) {
        candidates.push(first + c);
    }

    for (const cand of candidates) {
        if (cand.length === 2 && !usedHints.has(cand)) {
            usedHints.add(cand);
            return cand;
        }
    }
    return 'xx';
}

/**
 * Reset the search input, filters, and hint states
 */
function resetSearchAndHints() {
    const input = document.getElementById('command-input');
    if (input) {
        input.value = '';
    }
    filterBookmarks('');
    clearHintBuffer();
}

/**
 * Launch a link in a new tab and immediately reset the startpage
 */
function launchLink(url) {
    window.open(url, '_blank', 'noopener,noreferrer');
    resetSearchAndHints();
}

/**
 * 1. Build Kanban Columns, Links, and Two-Key Hint Badges from config.js
 */
function populateKanban() {
    if (typeof cards === 'undefined') return;

    hintMap.clear();
    const usedHints = new Set();

    // Reserve custom hints first so auto-generation never collides with them
    const overrides = typeof customHints !== 'undefined' ? customHints : {};
    Object.values(overrides).forEach(h => usedHints.add(h.toLowerCase()));

    cards.forEach(card => {
        const laneId = `box-${card.name.toLowerCase()}`;
        const laneEl = document.getElementById(laneId);
        if (!laneEl) return;

        const ulEl = laneEl.querySelector('ul');
        if (!ulEl) return;

        ulEl.innerHTML = '';

        Object.entries(card.bookmarks).forEach(([label, url]) => {
            const li = document.createElement('li');

            if (url === null || label.startsWith('---')) {
                li.className = 'sub-category-divider';
                li.textContent = label.replace(/^-+\s*|\s*-+\$/g, '');
            } else {
                const a = document.createElement('a');
                a.href = url;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';

                // Use custom hint from config.js if defined, otherwise auto-generate
                const hint = overrides[label]
                    ? overrides[label].toLowerCase()
                    : generateHint(label, usedHints);

                a.dataset.hint = hint;
                hintMap.set(hint, a);

                const badge = document.createElement('span');
                badge.className = 'keybind-badge';
                badge.textContent = hint;

                const text = document.createElement('span');
                text.textContent = label;

                a.appendChild(badge);
                a.appendChild(text);

                // Reset filter/input when left-clicked
                a.addEventListener('click', () => {
                    setTimeout(resetSearchAndHints, 50);
                });

                li.appendChild(a);
            }

            ulEl.appendChild(li);
        });
    });
}

/**
 * 2. Time-based Greeting
 */
function updateGreeting() {
    const greetingEl = document.getElementById('greeting');
    if (!greetingEl) return;

    const hour = new Date().getHours();
    const name = typeof userName !== 'undefined' ? userName : '';
    let greetingText = 'Good day';

    if (hour >= 5 && hour < 12) greetingText = 'Good morning';
    else if (hour >= 12 && hour < 18) greetingText = 'Good afternoon';
    else if (hour >= 18 && hour < 22) greetingText = 'Good evening
