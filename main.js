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
                li.textContent = label.replace(/^-+\s*|\s*-+$/g, '');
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
    else if (hour >= 18 && hour < 22) greetingText = 'Good evening';
    else greetingText = 'Good night';

    greetingEl.textContent = name ? `${greetingText}, ${name}!` : `${greetingText}!`;
}

/**
 * 3. Live Digital Clock (HH:MM)
 */
function startClock() {
    const clockEl = document.getElementById('live-clock');
    if (!clockEl) return;

    function update() {
        const now = new Date();
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        clockEl.textContent = `${hours}:${minutes}`;
    }

    update();
    setInterval(update, 1000);
}

/**
 * 4. Weather Widget (Open-Meteo API)
 */
async function fetchWeather() {
    const weatherEl = document.getElementById('weather-widget');
    if (!weatherEl) return;

    // Kinna / Västra Götaland coordinates
    const lat = 57.50;
    const lon = 12.69;

    try {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
        const data = await res.json();

        if (data && data.current_weather) {
            const temp = Math.round(data.current_weather.temperature);
            const code = data.current_weather.weathercode;

            let condition = "🌤️";
            if (code === 0) condition = "☀️";
            else if (code >= 1 && code <= 3) condition = "⛅";
            else if (code >= 45 && code <= 48) condition = "🌫️";
            else if (code >= 51 && code <= 67) condition = "🌧️";
            else if (code >= 71 && code <= 77) condition = "❄️";

            weatherEl.textContent = `${condition} ${temp}°C`;
        } else {
            weatherEl.textContent = "--°C";
        }
    } catch (err) {
        weatherEl.textContent = "Weather unavailable";
    }
}

/**
 * 5. Two-Key Vim-Style Instant Launcher (active when input is NOT focused)
 */
function clearHintBuffer() {
    hintBuffer = '';
    if (hintTimer) {
        clearTimeout(hintTimer);
        hintTimer = null;
    }
    document.querySelectorAll('.kanban-lane a').forEach(a => {
        a.classList.remove('hint-partial', 'hint-dimmed');
    });
}

function setupVimHints() {
    document.addEventListener('keydown', (e) => {
        const input = document.getElementById('command-input');
        // Ignore when typing in the search bar or holding modifier keys
        if (document.activeElement === input || e.ctrlKey || e.metaKey || e.altKey) {
            return;
        }

        if (e.key === 'Escape') {
            clearHintBuffer();
            return;
        }

        if (e.key === 'Backspace') {
            if (hintBuffer.length > 0) {
                clearHintBuffer();
            }
            return;
        }

        // Only capture single alphanumeric characters
        if (!/^[a-z0-9]$/i.test(e.key)) return;

        e.preventDefault();
        hintBuffer += e.key.toLowerCase();

        // Reset buffer automatically after 1.5s of inactivity
        if (hintTimer) clearTimeout(hintTimer);
        hintTimer = setTimeout(clearHintBuffer, 1500);

        // Exact 2-key match -> launch immediately!
        if (hintBuffer.length === 2) {
            const targetLink = hintMap.get(hintBuffer);
            if (targetLink) {
                launchLink(targetLink.href);
            } else {
                clearHintBuffer();
            }
            return;
        }

        // 1st key pressed -> highlight potential matches & dim the rest
        document.querySelectorAll('.kanban-lane a').forEach(a => {
            const hint = a.dataset.hint || '';
            if (hint.startsWith(hintBuffer)) {
                a.classList.add('hint-partial');
                a.classList.remove('hint-dimmed');
            } else {
                a.classList.remove('hint-partial');
                a.classList.add('hint-dimmed');
            }
        });
    });
}

/**
 * 6. Spotlight Search Input & Auto-Highlight Navigation
 */
function setupCommandInput() {
    const input = document.getElementById('command-input');
    if (!input) return;

    let selectedIndex = -1;

    // Global Hotkeys: '/' or 'Ctrl+K' / 'Cmd+K' to focus input
    document.addEventListener('keydown', (e) => {
        if ((e.key === '/' || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) && document.activeElement !== input) {
            e.preventDefault();
            clearHintBuffer();
            input.focus();
            input.select();
        }
    });

    // Real-time filtering & Auto-highlighting the first match
    input.addEventListener('input', () => {
        const query = input.value.trim().toLowerCase();
        filterBookmarks(query);

        const matches = getVisibleMatches();
        const isShortcut = /^(yt|r)\s+/i.test(query);

        if (query && !isShortcut && matches.length > 0) {
            selectedIndex = 0;
            updateSelection(matches, selectedIndex);
        } else {
            selectedIndex = -1;
            updateSelection(matches, selectedIndex);
        }
    });

    input.addEventListener('keydown', (e) => {
        const matches = getVisibleMatches();

        if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) {
            e.preventDefault();
            if (matches.length > 0) {
                selectedIndex = (selectedIndex + 1) % matches.length;
                updateSelection(matches, selectedIndex);
            }
        } else if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) {
            e.preventDefault();
            if (matches.length > 0) {
                selectedIndex = (selectedIndex - 1 + matches.length) % matches.length;
                updateSelection(matches, selectedIndex);
            }
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (selectedIndex >= 0 && matches[selectedIndex]) {
                launchLink(matches[selectedIndex].href);
            } else {
                handleSearch(input.value);
            }
        } else if (e.key === 'Escape') {
            resetSearchAndHints();
            input.blur();
        }
    });
}

function getVisibleMatches() {
    return Array.from(document.querySelectorAll('.kanban-lane a')).filter(a => {
        const li = a.closest('li');
        return li && !li.classList.contains('hidden');
    });
}

/**
 * Filter Links & Sub-category Dividers in Kanban Lanes
 */
function filterBookmarks(query) {
    const links = document.querySelectorAll('.kanban-lane a');
    const isShortcut = /^(yt|r)\s+/i.test(query);

    links.forEach(a => {
        const text = a.textContent.toLowerCase();
        const li = a.closest('li');
        a.classList.remove('selected', 'match-dimmed');

        if (!query) {
            li.classList.remove('hidden');
        } else if (isShortcut) {
            li.classList.add('hidden');
        } else if (text.includes(query)) {
            li.classList.remove('hidden');
            a.classList.add('match-dimmed');
        } else {
            li.classList.add('hidden');
        }
    });

    // Hide empty sub-category dividers when filtering
    document.querySelectorAll('.kanban-lane').forEach(lane => {
        const items = Array.from(lane.querySelectorAll('li'));
        let hasVisibleLink = false;

        for (let i = items.length - 1; i >= 0; i--) {
            const item = items[i];
            if (item.classList.contains('sub-category-divider')) {
                if (!hasVisibleLink && query) {
                    item.classList.add('hidden');
                } else {
                    item.classList.remove('hidden');
                }
                hasVisibleLink = false;
            } else if (!item.classList.contains('hidden')) {
                hasVisibleLink = true;
            }
        }
    });
}

/**
 * Highlight Active Selected Link
 */
function updateSelection(matches, index) {
    matches.forEach(a => a.classList.remove('selected'));
    if (index >= 0 && matches[index]) {
        matches[index].classList.add('selected');
        matches[index].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
}

/**
 * Handle Search Prefixes & Default Fallback Search
 */
function handleSearch(query) {
    const trimmed = query.trim();
    if (!trimmed) return;

    const parts = trimmed.split(' ');
    const prefix = parts[0].toLowerCase();
    const prompt = parts.slice(1).join(' ');

    let searchUrl = '';

    if (prefix === 'yt') {
        searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(prompt || trimmed)}`;
    } else if (prefix === 'r') {
        searchUrl = `https://www.reddit.com/search/?q=${encodeURIComponent(prompt || trimmed)}`;
    } else {
        searchUrl = `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
    }

    launchLink(searchUrl);
}
