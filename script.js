// API Base URL
const API_BASE_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en/';

// DOM Elements
const searchForm = document.getElementById('search-form');
const wordInput = document.getElementById('word-input');
const searchBtn = document.getElementById('search-btn');
const resultsSection = document.getElementById('results-section');
const favoritesList = document.getElementById('favorites-list');

// State
let favorites = loadFavorites();

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    renderFavorites();
    wordInput.focus();
});

// Event Listeners
searchForm.addEventListener('submit', handleSearch);
wordInput.addEventListener('input', () => {
    // Clear previous error states
    wordInput.style.borderColor = '';
});

/**
 * Handle form submission
 */
async function handleSearch(event) {
    event.preventDefault();
    
    const word = wordInput.value.trim().toLowerCase();
    
    // Validation
    if (!word) {
        showError('Please enter a word to search.');
        return;
    }
    
    // Disable button and show loading
    searchBtn.disabled = true;
    searchBtn.innerHTML = '<span>⏳</span> Searching...';
    showLoading();
    
    try {
        const data = await fetchWordData(word);
        displayWordData(data);
    } catch (error) {
        showError(error.message);
    } finally {
        searchBtn.disabled = false;
        searchBtn.innerHTML = '<span>🔍</span> Search';
    }
}

/**
 * Fetch word data from API
 */
async function fetchWordData(word) {
    try {
        const response = await fetch(`${API_BASE_URL}${encodeURIComponent(word)}`);
        
        if (!response.ok) {
            if (response.status === 404) {
                throw new Error(`Word "${word}" not found. Please check the spelling and try again.`);
            }
            throw new Error(`API error: ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        
        if (!data || data.length === 0) {
            throw new Error(`No data found for "${word}".`);
        }
        
        return data[0]; // API returns an array, get first result
    } catch (error) {
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            throw new Error('Network error. Please check your internet connection and try again.');
        }
        throw error;
    }
}

/**
 * Display word data in the results section
 */
function displayWordData(data) {
    const { word, phonetic, phonetics, meanings, sourceUrls } = data;
    
    // Find audio URL (prefer US pronunciation, fallback to first available)
    const audioUrl = findAudioUrl(phonetics);
    
    // Check if word is favorited
    const isFavorite = favorites.includes(word.toLowerCase());
    
    // Create word card HTML
    const wordCard = document.createElement('div');
    wordCard.className = `word-card ${isFavorite ? 'favorite' : ''}`;
    wordCard.innerHTML = `
        <div class="word-header">
            <div class="word-title">
                <h2 class="word-name">${escapeHtml(word)}</h2>
                ${phonetic ? `<div class="phonetic">${escapeHtml(phonetic)}</div>` : ''}
            </div>
            <div class="audio-container">
                ${audioUrl ? `
                    <button class="audio-btn" onclick="playPronunciation('${audioUrl}')" aria-label="Play pronunciation">
                        🔊
                    </button>
                ` : ''}
                <button class="favorite-btn ${isFavorite ? 'favorited' : ''}" 
                        onclick="toggleFavorite('${escapeHtml(word.toLowerCase())}')" 
                        aria-label="${isFavorite ? 'Remove from' : 'Add to'} favorites">
                    ${isFavorite ? '⭐' : '☆'} ${isFavorite ? 'Favorited' : 'Favorite'}
                </button>
            </div>
        </div>
        
        <div class="meanings-section">
            ${meanings.map(meaning => createMeaningHTML(meaning)).join('')}
        </div>
        
        ${sourceUrls && sourceUrls.length > 0 ? `
            <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--border-color);">
                <p style="font-size: 0.9em; color: #666;">
                    Source: <a href="${sourceUrls[0]}" target="_blank" rel="noopener noreferrer">${sourceUrls[0]}</a>
                </p>
            </div>
        ` : ''}
    `;
    
    resultsSection.innerHTML = '';
    resultsSection.appendChild(wordCard);
    
    // Update card class if favorite
    if (isFavorite) {
        wordCard.classList.add('favorite');
    }
}

/**
 * Create HTML for a meaning group
 */
function createMeaningHTML(meaning) {
    const { partOfSpeech, definitions, synonyms } = meaning;
    
    let html = `
        <div class="meaning-group">
            <div class="part-of-speech">${escapeHtml(partOfSpeech)}</div>
            <ul class="definitions-list">
    `;
    
    definitions.forEach(def => {
        html += `
            <li class="definition-item">
                <div class="definition-text">${escapeHtml(def.definition)}</div>
                ${def.example ? `<div class="example">"${escapeHtml(def.example)}"</div>` : ''}
            </li>
        `;
    });
    
    html += `</ul>`;
    
    if (synonyms && synonyms.length > 0) {
        html += `
            <div class="synonyms-section">
                <div class="synonyms-title">Synonyms:</div>
                <div class="synonyms-list">
                    ${synonyms.slice(0, 10).map(synonym => `
                        <span class="synonym-tag" onclick="searchWord('${escapeHtml(synonym)}')">
                            ${escapeHtml(synonym)}
                        </span>
                    `).join('')}
                </div>
            </div>
        `;
    }
    
    html += `</div>`;
    return html;
}

/**
 * Find audio URL from phonetics array
 */
function findAudioUrl(phonetics) {
    if (!phonetics || phonetics.length === 0) return null;
    
    // Prefer US audio, fallback to any available
    const usAudio = phonetics.find(p => p.audio && p.audio.includes('us'));
    if (usAudio && usAudio.audio) return usAudio.audio;
    
    const anyAudio = phonetics.find(p => p.audio);
    return anyAudio ? anyAudio.audio : null;
}

/**
 * Play pronunciation audio
 */
function playPronunciation(audioUrl) {
    if (!audioUrl) return;
    
    const audio = new Audio(audioUrl);
    audio.play().catch(error => {
        console.error('Error playing audio:', error);
        // Audio playback failed (user interaction required or network issue)
    });
}

/**
 * Toggle favorite status
 */
function toggleFavorite(word) {
    const wordLower = word.toLowerCase();
    const index = favorites.indexOf(wordLower);
    
    if (index > -1) {
        favorites.splice(index, 1);
    } else {
        favorites.push(wordLower);
    }
    
    saveFavorites();
    renderFavorites();
    
    // Update current card if it's the favorited word
    const wordCard = resultsSection.querySelector('.word-card');
    if (wordCard) {
        const wordName = wordCard.querySelector('.word-name')?.textContent.toLowerCase();
        if (wordName === wordLower) {
            const favoriteBtn = wordCard.querySelector('.favorite-btn');
            const isFavorite = favorites.includes(wordLower);
            
            if (isFavorite) {
                wordCard.classList.add('favorite');
                favoriteBtn.classList.add('favorited');
                favoriteBtn.innerHTML = '⭐ Favorited';
                favoriteBtn.setAttribute('aria-label', 'Remove from favorites');
            } else {
                wordCard.classList.remove('favorite');
                favoriteBtn.classList.remove('favorited');
                favoriteBtn.innerHTML = '☆ Favorite';
                favoriteBtn.setAttribute('aria-label', 'Add to favorites');
            }
        }
    }
}

/**
 * Search for a word (used by synonym tags)
 */
function searchWord(word) {
    wordInput.value = word;
    handleSearch(new Event('submit'));
    wordInput.focus();
}

/**
 * Render favorites list
 */
function renderFavorites() {
    if (favorites.length === 0) {
        favoritesList.innerHTML = '<p class="empty-favorites">No favorites yet. Save words by clicking the star icon!</p>';
        return;
    }
    
    favoritesList.innerHTML = favorites.map(word => `
        <div class="favorite-word-tag">
            <span onclick="searchWord('${escapeHtml(word)}')">${escapeHtml(word)}</span>
            <button class="remove-favorite" onclick="event.stopPropagation(); removeFavorite('${escapeHtml(word)}')" aria-label="Remove ${escapeHtml(word)} from favorites">×</button>
        </div>
    `).join('');
}

/**
 * Remove favorite
 */
function removeFavorite(word) {
    const wordLower = word.toLowerCase();
    const index = favorites.indexOf(wordLower);
    
    if (index > -1) {
        favorites.splice(index, 1);
        saveFavorites();
        renderFavorites();
        
        // Update current card if it's displayed
        const wordCard = resultsSection.querySelector('.word-card');
        if (wordCard) {
            const wordName = wordCard.querySelector('.word-name')?.textContent.toLowerCase();
            if (wordName === wordLower) {
                const favoriteBtn = wordCard.querySelector('.favorite-btn');
                wordCard.classList.remove('favorite');
                favoriteBtn.classList.remove('favorited');
                favoriteBtn.innerHTML = '☆ Favorite';
                favoriteBtn.setAttribute('aria-label', 'Add to favorites');
            }
        }
    }
}

/**
 * Save favorites to localStorage
 */
function saveFavorites() {
    localStorage.setItem('wordly-favorites', JSON.stringify(favorites));
}

/**
 * Load favorites from localStorage
 */
function loadFavorites() {
    try {
        const stored = localStorage.getItem('wordly-favorites');
        return stored ? JSON.parse(stored) : [];
    } catch (error) {
        console.error('Error loading favorites:', error);
        return [];
    }
}

/**
 * Show loading state
 */
function showLoading() {
    resultsSection.innerHTML = '<div class="loading">Searching</div>';
}

/**
 * Show error message
 */
function showError(message) {
    resultsSection.innerHTML = `
        <div class="error-message">
            <strong>⚠️ Error</strong><br>
            ${escapeHtml(message)}
        </div>
    `;
    
    // Highlight input with error
    wordInput.style.borderColor = 'var(--error-color)';
    setTimeout(() => {
        wordInput.style.borderColor = '';
    }, 3000);
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Make functions globally available for onclick handlers
window.playPronunciation = playPronunciation;
window.toggleFavorite = toggleFavorite;
window.searchWord = searchWord;
window.removeFavorite = removeFavorite;

