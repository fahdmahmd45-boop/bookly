"""Bookly description helper — run inside ChatGPT's Python tool.

Usage (ChatGPT runs these itself):
    from bookly_helper import *
    start('/mnt/data/batch-01.csv')   # once per chat
    show(next_batch())                # the next 10 books to research
    save([...])                       # after researching them: list of result dicts
    status()                          # progress
    finish()                          # at the end: returns the path of the file to download

The script cannot search the web; it keeps results safe, validates them and resumes where work stopped.
"""
import csv, json, os, re
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

STATE = '/mnt/data/bookly_state.json'
AR = re.compile('[؀-ۿ]')
PRAISE = re.compile('رائع|مذهل|لا يفوت|لا يُفوَّت|تحفة|أفضل كتاب')
_s = None


def _load():
    global _s
    if _s is None:
        if not os.path.exists(STATE):
            raise RuntimeError('شغّل start(مسار_الملف) أول.')
        _s = json.load(open(STATE, encoding='utf-8'))
    return _s


def _store():
    json.dump(_s, open(STATE + '.tmp', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    os.replace(STATE + '.tmp', STATE)


def start(csv_path):
    """Load the batch file. Safe to call again: keeps results already saved for the same file."""
    global _s
    rows = list(csv.DictReader(open(csv_path, encoding='utf-8-sig')))
    name = os.path.splitext(os.path.basename(csv_path))[0]
    if os.path.exists(STATE):
        old = json.load(open(STATE, encoding='utf-8'))
        if old.get('name') == name:
            _s = old
            print(f'استكمال {name}: محفوظ {len(_s["results"])} من {len(_s["rows"])}.')
            return
    _s = {'name': name, 'rows': rows, 'results': {}}
    _store()
    print(f'{name}: {len(rows)} كتاب. ابدأ بـ show(next_batch()).')


def next_batch(n=10):
    s = _load()
    return [r for r in s['rows'] if r['id'] not in s['results']][:n]


def show(rows):
    for r in rows:
        bits = [f"{k}={v}" for k, v in r.items() if v and k != 'id']
        print(f"- {r['id']} | " + ' | '.join(bits))
    if not rows:
        print('خلصت كل الكتب. شغّل finish().')


def _clean_url(u):
    u = (u or '').strip()
    if not u:
        return ''
    p = urlsplit(u)
    q = [(k, v) for k, v in parse_qsl(p.query) if not k.startswith('utm_')]
    return urlunsplit((p.scheme, p.netloc, p.path, urlencode(q), ''))


def isbn13_ok(s):
    d = re.sub(r'[^0-9Xx]', '', s or '')
    if len(d) == 10:
        if not re.fullmatch(r'\d{9}[\dXx]', d):
            return None
        d = '978' + d[:9]
        d += str((10 - sum(int(c) * (1 if i % 2 == 0 else 3) for i, c in enumerate(d)) % 10) % 10)
    if len(d) != 13 or not d.isdigit() or not d.startswith(('978', '979')):
        return None
    if sum(int(c) * (1 if i % 2 == 0 else 3) for i, c in enumerate(d)) % 10:
        return None
    return d


def _check(r, ids):
    errs = []
    if r.get('id') not in ids:
        return ['id غير موجود في الملف']
    if r.get('found'):
        d = (r.get('description') or '').strip()
        words = len(d.split())
        if not AR.search(d):
            errs.append('الوصف مو بالعربي')
        if words < 30 or words > 70:
            errs.append(f'طول الوصف {words} كلمة (المطلوب 35-60)')
        if PRAISE.search(d):
            errs.append('فيه كلمات مديح ممنوعة')
        u = r.get('source_url') or ''
        if not u.startswith('http'):
            errs.append('الرابط ناقص (لازم https:// كامل)')
        elif re.search(r'google\.[a-z.]+/search|bing\.com/search|duckduckgo', u):
            errs.append('الرابط صفحة نتائج بحث، مو صفحة الكتاب')
        if r.get('confidence') not in ('high', 'medium'):
            errs.append('confidence لازم high أو medium')
    if r.get('isbn'):
        if not isbn13_ok(r['isbn']):
            errs.append('ISBN غير صحيح (رقم التحقق ما يطابق)')
        if not (r.get('isbn_url') or '').startswith('http'):
            errs.append('ISBN بدون isbn_url (رابط الصفحة اللي فيها الرقم)')
    return errs


def save(results):
    """Validate and store results. Rejected items are listed with the reason and are NOT saved: fix them and save again."""
    s = _load()
    ids = {r['id'] for r in s['rows']}
    ok, bad = 0, []
    for r in results:
        r = dict(r)
        r['found'] = bool(r.get('found'))
        r['source_url'] = _clean_url(r.get('source_url'))
        if not r['found']:
            r['description'], r['source_url'] = '', ''
        errs = _check(r, ids)
        if errs:
            bad.append((r.get('id'), errs))
            continue
        if r.get('isbn'):
            r['isbn'] = isbn13_ok(r['isbn'])
            r['isbn_url'] = _clean_url(r.get('isbn_url'))
        r.setdefault('note', '')
        r.setdefault('confidence', '' if not r['found'] else 'medium')
        s['results'][r['id']] = {k: r.get(k, '') for k in ('id', 'found', 'description', 'source_url', 'confidence', 'isbn', 'isbn_url', 'note')}
        ok += 1
    _store()
    print(f'انحفظ {ok}.' + (f' مرفوض {len(bad)}:' if bad else ''))
    for i, e in bad:
        print(f'  ✗ {i}: ' + '، '.join(e))
    status()


def status():
    s = _load()
    res = s['results'].values()
    found = sum(1 for r in res if r['found'])
    print(f"{s['name']}: تمت مراجعة {len(s['results'])}/{len(s['rows'])} — لقيت {found}، ما لقيت {len(s['results']) - found}.")


def finish():
    """Write the final file in the original order. Books never processed are listed so they can be done first."""
    s = _load()
    left = [r['id'] for r in s['rows'] if r['id'] not in s['results']]
    if left:
        print(f'باقي {len(left)} كتاب ما انراجعت: {left[:15]}{" ..." if len(left) > 15 else ""}')
        print('راجعها أول (show(next_batch())) ثم شغّل finish() مرة ثانية.')
        return None
    out = [s['results'][r['id']] for r in s['rows']]
    path = f"/mnt/data/bookly-{s['name']}-result.json"
    json.dump(out, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    status()
    print('الملف جاهز:', path)
    return path
