(function () {
  'use strict';
  function normalize(value) {
    return value.toLowerCase().replace(/ё/g,'е').replace(/[‘’ʻʼ`´']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  }
  function queryTerms(q) {
    var terms = normalize(q).split(' ').filter(Boolean);
    var ignored = ['в','на','и','о','по','у','с','а','к','из','за','ли','для','the','a','of','in','and','to'];
    var filtered = terms.filter(function (t) { return ignored.indexOf(t) < 0; });
    return Array.from(new Set(filtered.length ? filtered : terms));
  }
  function weight(t, text) {
    if (!text) return 0;
    var padded = ' ' + text + ' ';
    if (padded.indexOf(' ' + t + ' ') !== -1) return 3;
    if (t.length >= 3 && padded.indexOf(' ' + t) !== -1) return 2;
    // Russian inflections: use a conservative shared stem for long words.
    if (/[а-я]/.test(t) && t.length >= 5 && padded.indexOf(' ' + t.slice(0,Math.max(4,t.length-3))) !== -1) return 1;
    return 0;
  }
  function rank(index,q,lang) {
    var phrase=normalize(q), terms=queryTerms(q);
    if (!phrase || !terms.length) return [];
    return index.map(function (entry) {
      var heading=normalize(entry[1]), desc=normalize(entry[3]), alias=normalize(entry[4]), body=normalize(entry[5]);
      var score=0, matches=0;
      terms.forEach(function (t) {
        var h=weight(t,heading), a=weight(t,alias), d=weight(t,desc), b=weight(t,body);
        if (h||a||d||b) matches++;
        score+=h*18+a*9+d*5+b*2;
      });
      if (matches!==terms.length) return null;
      if (heading===phrase) score+=90;
      else if (heading.indexOf(phrase)!==-1) score+=52;
      if (alias.indexOf(phrase)!==-1) score+=25;
      if (body.indexOf(phrase)!==-1) score+=5;
      if (entry[2]===lang) score+=8;
      else if (entry[2]!=='ru'&&lang==='ru') score-=12;
      return {entry:entry, score:score};
    }).filter(Boolean).sort(function (a,b) { return b.score-a.score || a.entry[0].localeCompare(b.entry[0]); });
  }
  function excerpt(entry,terms) {
    var body=entry[5], lower=body.toLowerCase().replace(/ё/g,'е'), best=-1;
    for (var k=0;k<terms.length;k++) {
      var i=lower.indexOf(terms[k]); if (i>=0&&(i<best||best<0)) best=i;
    }
    if (best<0) return entry[3]||body.slice(0,210);
    var start=Math.max(0,best-70), end=Math.min(body.length,start+220);
    if (start>0) {var sp=body.indexOf(' ',start); if (sp>=0&&sp<best) start=sp+1;}
    if (end<body.length) {var last=body.lastIndexOf(' ',end); if (last>start) end=last;}
    return (start?'…':'')+body.slice(start,end)+(end<body.length?'…':'');
  }
  if (typeof module==='object' && module.exports) { module.exports={rank:rank,normalize:normalize,queryTerms:queryTerms,excerpt:excerpt}; return; }
  var params=new URLSearchParams(location.search), lang=params.get('lang')||params.get('_x_tr_tl')||'ru';
  var q=(params.get('q')||'').trim().slice(0,150), index=window.BatsCASearchIndex||[];
  var ui={
    ru:['Поиск по сайту','Найти','Ищите по названиям видов, латинским названиям и текстам страниц.','Введите запрос для поиска.','Результаты: ','Ничего не найдено. Попробуйте другой запрос или латинское название вида.','Поиск временно недоступен. Обновите страницу.','Например, нетопырь-карлик'],
    en:['Search the site','Search','Search species names, scientific names and page text.','Enter a search term.','Results: ','No results. Try another search term or a scientific name.','Search is temporarily unavailable. Please reload.','e.g. Pipistrellus pipistrellus'],
    kk:['Сайттан іздеу','Іздеу','Түр атаулары, латынша атаулар және бет мәтіндері бойынша іздеңіз.','Іздеу сөзін енгізіңіз.','Нәтижелер: ','Ештеңе табылмады. Басқа сөзді немесе латынша атауды енгізіңіз.','Іздеу уақытша қолжетімсіз. Бетті жаңартыңыз.','Мысалы, Pipistrellus'],
    ky:['Сайттан издөө','Издөө','Түрлөрдүн аталыштары, латынча аталыштар жана беттин тексти боюнча издеңиз.','Издөө сөзүн жазыңыз.','Натыйжалар: ','Эч нерсе табылган жок. Башка сөздү же латынча аталышты жазыңыз.','Издөө убактылуу жеткиликсиз. Баракты жаңыртыңыз.','Мисалы, Pipistrellus'],
    tg:['Ҷустуҷӯ дар сомона','Ҷустуҷӯ','Аз рӯи номи намуд, номи лотинӣ ва матни саҳифа ҷустуҷӯ кунед.','Калимаи ҷустуҷӯро ворид кунед.','Натиҷаҳо: ','Ҳеҷ чиз ёфт нашуд. Калима ё номи лотинии дигарро санҷед.','Ҷустуҷӯ муваққатан дастнорас аст. Саҳифаро нав кунед.','Масалан, Pipistrellus'],
    tk:['Saýtda gözlemek','Gözle','Görnüşleriň atlary, latynça atlary we sahypalaryň teksti boýunça gözläň.','Gözleg sözüni giriziň.','Netijeler: ','Hiç zat tapylmady. Başga söz ýa-da latynça at synap görüň.','Gözleg wagtlaýyn elýeterli däl. Sahypany täzeläň.','Meselem, Pipistrellus'],
    uz:['Saytdan qidirish','Qidirish','Tur nomlari, lotincha nomlar va sahifa matnlari bo‘yicha qidiring.','Qidiruv so‘zini kiriting.','Natijalar: ','Hech narsa topilmadi. Boshqa so‘z yoki lotincha nomni yozing.','Qidiruv vaqtincha ishlamayapti. Sahifani yangilang.','Masalan, Pipistrellus']
  }[lang];
  if (!ui) {lang='ru';ui=['Поиск по сайту','Найти','Ищите по названиям видов и текстам страниц.','Введите запрос.','Результаты: ','Ничего не найдено.','Поиск недоступен.','Например, нетопырь'];}
  var field=document.getElementById('query'), status=document.getElementById('search-status'), list=document.getElementById('search-results');
  document.getElementById('search-title').textContent=ui[0];
  document.getElementById('search-submit').textContent=ui[1];
  document.getElementById('search-tip').textContent=ui[2];
  field.placeholder=ui[7]; field.setAttribute('aria-label',ui[0]); field.value=q;
  if (lang!=='ru') {
    var hidden=document.createElement('input');hidden.type='hidden';hidden.name='lang';hidden.value=lang;field.form.appendChild(hidden);
    document.getElementById('main').lang=lang;
  }
  var headerField=document.querySelector('.site-header input[name="q"]');if(headerField)headerField.value=q;
  if (!q) {status.textContent=ui[3];return;}
  if (!index.length) {status.textContent=ui[6];return;}
  var results=rank(index,q,lang), categories={help:'Помощь',encyclopedia:'Энциклопедия',materials:'Материалы'};
  status.textContent=results.length?ui[4]+results.length:ui[5];
  var terms=queryTerms(q);
  results.forEach(function (result) {
    var entry=result.entry, li=document.createElement('li'), label=document.createElement('span'), a=document.createElement('a'), p=document.createElement('p');
    li.className='search-result';label.className='result-category';
    var path=entry[0].split('/'), section=path.length===1?path[0].replace('.html',''):path[0];
    label.textContent=(lang==='ru'?(categories[section]||'Bats of Central Asia'):'Bats of Central Asia')+(entry[2]!=='ru'?' · '+entry[2].toUpperCase():lang!=='ru'?' · RU':'');
    a.href=entry[0];a.textContent=entry[1];a.lang=entry[2];p.textContent=excerpt(entry,terms);p.lang=entry[2];
    li.appendChild(label);li.appendChild(a);li.appendChild(p);list.appendChild(li);
  });
}());
