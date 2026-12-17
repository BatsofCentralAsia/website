#!/usr/bin/env python3
"""Rebuild site-search index after adding or editing pages.
Run from the repository: python3 scripts/build-search-index.py
"""
from html.parser import HTMLParser
from pathlib import Path
import re, json, hashlib
ROOT = Path(__file__).resolve().parents[1]
def clean(s):
    return ' '.join(s.split())
class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.main=False; self.title=False; self.heading=False; self.skip=0
        self.title_parts=[]; self.heading_parts=[]; self.parts=[]; self.description=''; self.language='ru'
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if tag=='html': self.language=attrs.get('lang','ru')
        if tag=='title': self.title=True
        if tag=='meta' and attrs.get('name')=='description': self.description=attrs.get('content','')
        if tag=='main': self.main=True
        if self.main and tag in ('script','style','svg','nav','noscript','template'): self.skip+=1
        if self.main and not self.skip:
            if tag=='h1': self.heading=True
            if tag in ('p','li','br','h1','h2','h3','h4','summary','section','article','div','td','th','dt','dd'):
                self.parts.append(' ')
    def handle_endtag(self, tag):
        if tag=='title': self.title=False
        if tag=='main': self.main=False
        if tag=='h1': self.heading=False
        if self.main and tag in ('script','style','svg','nav','noscript','template'): self.skip=max(0,self.skip-1)
        if self.main and not self.skip and tag in ('p','li','br','h1','h2','h3','h4','summary','section','article','div','td','th','dt','dd'):
            self.parts.append(' ')
    def handle_data(self, data):
        if self.title: self.title_parts.append(data)
        if self.main and not self.skip:
            self.parts.append(data)
            if self.heading: self.heading_parts.append(data+' ')
entries=[]
for path in sorted(ROOT.rglob('*.html')):
    name=path.relative_to(ROOT).as_posix()
    if name in ('search.html','myths2.html') or any(p.startswith('.') for p in Path(name).parts): continue
    parser=Page(); parser.feed(path.read_text(encoding='utf-8'))
    body=clean(''.join(parser.parts))
    if not body: continue
    title=clean(''.join(parser.heading_parts)) or clean(''.join(parser.title_parts)).split(' — ')[0]
    # Scientific names from species URLs improve ranking for exact Latin queries.
    latin=''
    if re.match(r'encyclopedia/\d+-',name):
        latin=re.sub(r'^\d+-','',path.stem).replace('-',' ')
        title += ' — ' + latin[:1].upper()+latin[1:]
    aliases={
        'help/house.html':'домик домики колония чердак крыша кровля убежище купить bat box bat house roost bats in roof',
        'help/indoors.html':'летучая мышь залетела в квартиру комнату помещение bat flew into room bat in house apartment',
        'help/ground.html':'летучая мышь на земле упала нашёл found injured bat on ground',
        'encyclopedia/law.html':'закон законодательство охрана нельзя убивать штраф protection legislation law',
        'encyclopedia/threats.html':'зачем охранять польза полезные важные conservation threats importance',
        'myths.html':'мифы опасны ли летучие мыши боязнь кровь myths',
        'help.html':'помощь спасение реабилитация летучих мышей rescue bat help',
        'encyclopedia/species.html':'виды рукокрылых справочник виды летучих мышей species',
        'about.html':'контакты связь телефоны contact'
    }.get(name,'')
    entries.append([name,title,parser.language,parser.description,aliases,body])
# Chunk by UTF-8 size so each file is small and can be cached.
js_dir=ROOT/'js'
prefix='window.BatsCASearchIndex=(window.BatsCASearchIndex||[]).concat('
groups=[]; group=[]; n=0
for entry in entries:
    size=len(json.dumps(entry,ensure_ascii=False,separators=(',',':')).encode())+1
    if n+size>54000 and group: groups.append(group); group=[]; n=0
    group.append(entry); n+=size
if group: groups.append(group)
tags=[]
for i,group in enumerate(groups,1):
    dest=js_dir/f'search-index-{i}.js'
    data=prefix+json.dumps(group,ensure_ascii=False,separators=(',',':'))+');\n'
    dest.write_text(data,encoding='utf-8')
    digest=hashlib.sha256(data.encode()).hexdigest()[:12]
    tags.append(f'  <script src="js/{dest.name}?v={digest}" defer></script>')
for old in js_dir.glob('search-index-*.js'):
    if old.name not in {f'search-index-{i}.js' for i in range(1,len(groups)+1)}: old.unlink()
page=ROOT/'search.html'
html=page.read_text(encoding='utf-8')
html=re.sub(r'(  <!-- SEARCH_INDEX_START -->).*?(  <!-- SEARCH_INDEX_END -->)',lambda m:m[1]+'\n'+'\n'.join(tags)+'\n'+m[2],html,flags=re.S)
page.write_text(html,encoding='utf-8')
print(f'Indexed {len(entries)} pages in {len(groups)} files.')
