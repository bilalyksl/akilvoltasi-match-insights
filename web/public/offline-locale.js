(() => {
  let language = 'en';
  try { const saved = localStorage.getItem('akilvoltasi.language'); if (saved === 'tr' || saved === 'en') language = saved; } catch {}
  const translations = {
    'Waiting for a connection.': 'Bağlantı bekleniyor.',
    'Live matches, sabotage and the store require an internet connection. Check your connection and try again.': 'Canlı maçlar, sabotajlar ve mağaza için internet bağlantısı gerekiyor. Bağlantını kontrol edip yeniden dene.',
    'Try again': 'Yeniden dene',
    'Back to home': 'Ana sayfaya dön',
    'Your match may still be in progress. Check its status when you reconnect.': 'Maç devam ediyor olabilir. Yeniden bağlandığında güncel durumu kontrol et.'
  };
  document.querySelector('button').addEventListener('click', () => location.reload());
  const elements = [...document.querySelectorAll('h1,p,button,a')];
  const original = elements.map(element => element.textContent);
  function render() {
    document.documentElement.lang = language;
    document.title = language === 'tr' ? 'Bağlantı bekleniyor — AkılVoltası' : 'Waiting for a connection — AkılVoltası';
    elements.forEach((element,index) => { element.textContent = language === 'tr' ? translations[original[index]] ?? original[index] : original[index]; });
  }
  const label = document.createElement('label');
  label.textContent = 'Türkçe / English ';
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Türkçe / English');
  for (const [value, text] of [['tr','Türkçe'],['en','English']]) { const option = document.createElement('option'); option.value = value; option.textContent = text; select.append(option); }
  select.value = language;
  select.onchange = () => { language = select.value; try { localStorage.setItem('akilvoltasi.language',language); } catch {} render(); };
  label.append(select); document.querySelector('main').append(label); render();
})();
