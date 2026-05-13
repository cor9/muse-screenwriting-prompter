import { useState, useEffect, useCallback } from 'react';
import './App.css';
import { filters, basePrompts } from './data';

function App() {
  const [currentPrompt, setCurrentPrompt] = useState(null);
  const [fade, setFade] = useState('fade-enter-active');
  const [toast, setToast] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const [provider, setProvider] = useState('gemini');
  const [geminiKey, setGeminiKey] = useState('');
  const [openAiKey, setOpenAiKey] = useState('');
  
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [selectedTone, setSelectedTone] = useState('All');
  const [selectedChar, setSelectedChar] = useState('All');
  const [selectedAge, setSelectedAge] = useState('All');
  const [selectedGender, setSelectedGender] = useState('All');

  useEffect(() => {
    const savedGemini = localStorage.getItem('gemini_api_key');
    const savedOpenAi = localStorage.getItem('openai_api_key');
    const savedProvider = localStorage.getItem('llm_provider');
    
    if (savedGemini) setGeminiKey(savedGemini);
    if (savedOpenAi) setOpenAiKey(savedOpenAi);
    if (savedProvider) setProvider(savedProvider);
    
    // Pick a random base prompt to start
    const randomIndex = Math.floor(Math.random() * basePrompts.length);
    setCurrentPrompt({
      text: basePrompts[randomIndex],
      genre: filters.genres[Math.floor(Math.random() * filters.genres.length)],
      tone: filters.tones[Math.floor(Math.random() * filters.tones.length)],
      characterType: filters.characterTypes[Math.floor(Math.random() * filters.characterTypes.length)],
      age: filters.ages[Math.floor(Math.random() * filters.ages.length)],
      gender: filters.genders[Math.floor(Math.random() * filters.genders.length)]
    });
  }, []);

  const saveGeminiKey = (key) => {
    setGeminiKey(key);
    localStorage.setItem('gemini_api_key', key);
  };

  const saveOpenAiKey = (key) => {
    setOpenAiKey(key);
    localStorage.setItem('openai_api_key', key);
  };
  
  const switchProvider = (newProvider) => {
    setProvider(newProvider);
    localStorage.setItem('llm_provider', newProvider);
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleGenerate = async () => {
    if (provider === 'gemini' && !geminiKey) {
      showToast('Please enter your Gemini API Key first.');
      return;
    }
    if (provider === 'openai' && !openAiKey) {
      showToast('Please enter your OpenAI API Key first.');
      return;
    }

    setIsLoading(true);
    setFade('fade-exit-active');

    const promptInstructions = `
      You are an elite, award-winning screenwriter. Write exactly ONE snippet of dialogue. 
      The dialogue must perfectly match the selected Genre and Tone.
      
      If the Genre or Tone is dramatic, realistic, or "All" is selected, focus heavily on emotional truth, subtext, and unresolved human conflict. Avoid random bizarre elements.
      If the Genre or Tone is comedic, absurd, sci-fi, horror, or fantasy, feel free to lean into highly specific, wild, or genre-appropriate concepts (like sci-fi elements or absurd comedic situations).
      
      Make sure it fits these criteria:
      - Genre: ${selectedGenre !== 'All' ? selectedGenre : 'Drama'}
      - Tone: ${selectedTone !== 'All' ? selectedTone : 'Naturalistic'}
      - Character Type speaking: ${selectedChar !== 'All' ? selectedChar : 'A realistic person'}
      - Age of speaker: ${selectedAge !== 'All' ? selectedAge : 'Adult'}
      - Gender of speaker: ${selectedGender !== 'All' ? selectedGender : 'Any'}
      
      CRITICAL RULES:
      1. YOU MUST OUTPUT ONLY THE RAW DIALOGUE AND ABSOLUTELY NOTHING ELSE.
      2. DO NOT output any preamble, explanations, conversational chatter, or analysis (e.g., "If I'm a sidekick...", "Here is a line:").
      3. Do not use character names, scene descriptions, or parentheses. 
      4. Do not use quotes around the text.
      5. The dialogue must feel like a natural snippet from a larger conversation designed to spark a writer's imagination.
      6. The output must be 15 words or less. Keep it extremely punchy and concise.
    `;

    try {
      let generatedText = '';

      if (provider === 'gemini') {
        let url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${geminiKey}`;
        let response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptInstructions }] }],
            generationConfig: { temperature: 0.9 }
          })
        });

        // Fallback if 2.5-flash-lite doesn't exist on this API key yet
        if (response.status === 404) {
          url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`;
          response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: promptInstructions }] }],
              generationConfig: { temperature: 0.9 }
            })
          });
        }

        if (!response.ok) {
          let errMsg = `API Error ${response.status}`;
          try {
            const errData = await response.json();
            errMsg = errData.error?.message || errMsg;
          } catch(e) {}
          throw new Error(errMsg);
        }

        const data = await response.json();
        generatedText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        
      } else if (provider === 'openai') {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${openAiKey}`
          },
          body: JSON.stringify({
            model: "gpt-4.1-mini",
            messages: [{ role: "user", content: promptInstructions }],
            temperature: 0.9
          })
        });
        
        // Fallback if gpt-4.1-mini doesn't exist on this key
        if (response.status === 404) {
          const fallbackResponse = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${openAiKey}`
            },
            body: JSON.stringify({
              model: "gpt-4o-mini", // Use 4o-mini as a safe fallback
              messages: [{ role: "user", content: promptInstructions }],
              temperature: 0.9
            })
          });
          
          if (!fallbackResponse.ok) {
            let errMsg = `OpenAI API Error ${fallbackResponse.status}`;
            try {
              const errData = await fallbackResponse.json();
              errMsg = errData.error?.message || errMsg;
            } catch(e) {}
            throw new Error(errMsg);
          }
          
          const fallbackData = await fallbackResponse.json();
          generatedText = fallbackData.choices?.[0]?.message?.content || '';
        } else {
          if (!response.ok) {
            let errMsg = `OpenAI API Error ${response.status}`;
            try {
              const errData = await response.json();
              errMsg = errData.error?.message || errMsg;
            } catch(e) {}
            throw new Error(errMsg);
          }
          const data = await response.json();
          generatedText = data.choices?.[0]?.message?.content || '';
        }
      }
      
      // clean up quotes
      generatedText = generatedText.trim().replace(/^["']|["']$/g, '');

      const newPrompt = {
        text: generatedText,
        genre: selectedGenre !== 'All' ? selectedGenre : filters.genres[Math.floor(Math.random() * filters.genres.length)],
        tone: selectedTone !== 'All' ? selectedTone : filters.tones[Math.floor(Math.random() * filters.tones.length)],
        characterType: selectedChar !== 'All' ? selectedChar : filters.characterTypes[Math.floor(Math.random() * filters.characterTypes.length)],
        age: selectedAge !== 'All' ? selectedAge : filters.ages[Math.floor(Math.random() * filters.ages.length)],
        gender: selectedGender !== 'All' ? selectedGender : filters.genders[Math.floor(Math.random() * filters.genders.length)]
      };

      setCurrentPrompt(newPrompt);
      setFade('fade-enter-active');
    } catch (error) {
      console.error(error);
      showToast(`Error: ${error.message}`);
      setFade('fade-enter-active');
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (currentPrompt) {
      navigator.clipboard.writeText(currentPrompt.text);
      showToast('Prompt copied to clipboard!');
    }
  };

  if (!currentPrompt) return null;

  return (
    <div className="app-container">
      <header>
        <h1>Muse Screenwriting Prompts</h1>
        <p className="subtitle">Spark your creativity with AI-powered dialogue generation.</p>
      </header>

      <div className="api-config-section" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', width: '100%', maxWidth: '500px', marginBottom: '1.5rem', background: 'rgba(15, 23, 42, 0.5)', padding: '1rem', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', gap: '1rem', width: '100%', justifyContent: 'center' }}>
          <label style={{ color: provider === 'gemini' ? 'white' : 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input type="radio" checked={provider === 'gemini'} onChange={() => switchProvider('gemini')} />
            Gemini
          </label>
          <label style={{ color: provider === 'openai' ? 'white' : 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input type="radio" checked={provider === 'openai'} onChange={() => switchProvider('openai')} />
            OpenAI
          </label>
        </div>

        {provider === 'gemini' && (
          <div className="api-key-container" style={{ width: '100%' }}>
            {!geminiKey ? (
              <>
                <input type="password" placeholder="Enter Gemini API Key..." onBlur={(e) => saveGeminiKey(e.target.value)} className="api-input" />
                <p className="api-hint" style={{textAlign: 'center', marginTop: '0.5rem'}}>Key stored locally.</p>
              </>
            ) : (
              <button className="clear-api-btn" style={{width: '100%'}} onClick={() => saveGeminiKey('')}>Clear Gemini Key</button>
            )}
          </div>
        )}

        {provider === 'openai' && (
          <div className="api-key-container" style={{ width: '100%' }}>
            {!openAiKey ? (
              <>
                <input type="password" placeholder="Enter OpenAI API Key (sk-...)" onBlur={(e) => saveOpenAiKey(e.target.value)} className="api-input" />
                <p className="api-hint" style={{textAlign: 'center', marginTop: '0.5rem'}}>Key stored locally. Uses GPT-4.1-mini.</p>
              </>
            ) : (
              <button className="clear-api-btn" style={{width: '100%'}} onClick={() => saveOpenAiKey('')}>Clear OpenAI Key</button>
            )}
          </div>
        )}
      </div>

      <div className="filters-container">
        <div className="filter-group">
          <label>Genre</label>
          <div className="select-wrapper">
            <select value={selectedGenre} onChange={e => setSelectedGenre(e.target.value)}>
              <option value="All">Any Genre</option>
              {filters.genres.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>
        
        <div className="filter-group">
          <label>Tone</label>
          <div className="select-wrapper">
            <select value={selectedTone} onChange={e => setSelectedTone(e.target.value)}>
              <option value="All">Any Tone</option>
              {filters.tones.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>

        <div className="filter-group">
          <label>Character</label>
          <div className="select-wrapper">
            <select value={selectedChar} onChange={e => setSelectedChar(e.target.value)}>
              <option value="All">Any Character</option>
              {filters.characterTypes.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="filter-group">
          <label>Age</label>
          <div className="select-wrapper">
            <select value={selectedAge} onChange={e => setSelectedAge(e.target.value)}>
              <option value="All">Any Age</option>
              {filters.ages.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
        </div>

        <div className="filter-group">
          <label>Gender</label>
          <div className="select-wrapper">
            <select value={selectedGender} onChange={e => setSelectedGender(e.target.value)}>
              <option value="All">Any Gender</option>
              {filters.genders.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="prompt-card">
        <div className="actions">
          <button className="icon-btn" onClick={copyToClipboard} title="Copy to clipboard">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
          </button>
        </div>

        <div className={`prompt-text ${fade}`}>
          {isLoading ? "Consulting the Muse..." : `"${currentPrompt.text}"`}
        </div>
        
        <div className={`prompt-meta ${fade}`}>
          <span className="badge">{currentPrompt.genre}</span>
          <span className="badge">{currentPrompt.tone}</span>
          <span className="badge">{currentPrompt.characterType}</span>
          <span className="badge">{currentPrompt.age}</span>
          <span className="badge">{currentPrompt.gender}</span>
        </div>
      </div>

      <div className="controls">
        <button className="primary-btn" onClick={handleGenerate} disabled={isLoading}>
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21.5 2v6h-6M2.13 15.57a10 10 0 1 0 3.43-5.57L2 12"></path>
          </svg>
          {isLoading ? 'Generating...' : 'Generate Spark'}
        </button>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

export default App;
