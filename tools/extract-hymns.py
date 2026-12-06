"""Extract public-domain lyric stanzas from an Open Hymnal Raw ZIP Module."""
import html
import json
import re
import sys
import unicodedata
import zipfile

def clean(text):
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', text)).split())

def wrap(text):
    lines, line = [], []
    for word in text.split():
        line.append(word)
        if len(' '.join(line)) >= 43 or (len(line) >= 5 and word.endswith((',', ';', '.', '!', '?'))):
            lines.append(' '.join(line))
            line = []
    if line:
        lines.append(' '.join(line))
    return '\n'.join(lines)

with zipfile.ZipFile(sys.argv[1]) as archive:
    source = next(name for name in archive.namelist() if name.endswith('/openhymnal.bdt'))
    raw = archive.read(source).decode('utf-8', errors='replace')

songs = {}
for title, content in re.findall(r'<h3>(.*?)</h3>(.*?)(?=<h[123]>|\Z)', raw, re.S):
    metadata = re.search(r'<i>(.*?)</i>', content, re.S)
    if not metadata:
        continue
    credit = clean(metadata[1])
    if not re.search(r'(?<![A-Za-z])copyright:\s*public domain\.', credit, re.I):
        continue
    if re.search(r'all rights reserved|may be |licensed under|copyright (?:19|20)\d{2}', credit, re.I):
        continue
    title = clean(title)
    key = re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFKD', title).lower()).strip('-')
    primary = title.split(' (')[0].lower()
    if not key or primary in songs or any(x in title for x in ('\ufffd','\x00')):
        continue
    slides = []
    for part in re.split(r'</?p\b[^>]*>', content[:metadata.start()]):
        stanza = re.match(r'^(?:(\d+)[.)]|(Refrain|Chorus):)\s*(.+)', clean(part), re.I)
        if stanza:
            number, name, body = stanza.groups()
            slides.append({'label': f'Verse {number}' if number else name.title(), 'body': wrap(body), 'theme': 'worship'})
    if not slides or any('\ufffd' in slide['body'] or '\x00' in slide['body'] for slide in slides):
        continue
    author = re.split(r'\b(?:Music|Setting):', re.sub(r'^Words:\s*', '', credit), maxsplit=1)[0]
    author = re.split(r'copyright:', author, flags=re.I)[0].strip()
    songs[primary] = {'id': 'oh-' + key, 'title': title, 'author': author, 'type': 'song', 'source': 'The Open Hymnal Project', 'slides': slides}

print(json.dumps(sorted(songs.values(), key=lambda song: song['title'].casefold()), ensure_ascii=False, separators=(',', ':')))
