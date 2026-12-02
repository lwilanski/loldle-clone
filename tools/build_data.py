"""Build data/champions.json from Data Dragon, the LoL wiki and Universe, plus tools/traits.tsv.
Usage: python3 tools/build_data.py <champion.json> <wiki.json> <universe-search.json>"""
import json, sys, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
dd = json.load(open(sys.argv[1]))['data']
wiki = json.load(open(sys.argv[2]))
uni = {re.sub(r"[’']", "'", c['name']): c.get('associated-faction-slug') for c in json.load(open(sys.argv[3]))['champions']}
REG = {'bandle-city':'Bandle City','bilgewater':'Bilgewater','demacia':'Demacia','freljord':'Freljord','ionia':'Ionia','ixtal':'Ixtal',
       'mount-targon':'Targon','noxus':'Noxus','piltover':'Piltover','shadow-isles':'Shadow Isles','shurima':'Shurima','unaffiliated':'Runeterra','void':'Void','zaun':'Zaun'}
RES = {'None':'Manaless','Health':'Health costs','Crimson Rush':'Health costs','Blood Well':'Blood Well'}
POS = {'Middle':'Mid','Bottom':'Bot'}
BOTH_RANGES = {'Jayce','Nidalee','Elise','Gnar','Kayle'}
traits = {}
for line in open(ROOT/'tools/traits.tsv'):
    if line.startswith('#') or not line.strip(): continue
    p = (line.rstrip('\n').split('\t') + ['']*4)[:4]
    traits[p[0]] = p
out = []
for v in dd.values():
    n = v['name']; w = wiki[n]; t = traits[n]
    regions = [r.strip() for r in t[3].split(',') if r.strip()] or [REG[uni[n]]]
    out.append(dict(
        id=v['id'], name=n,
        gender=t[1],
        positions=[POS.get(x, x) for x in w['cpos']],
        species=[s.strip() for s in t[2].split(',')],
        resource=RES.get(w['res'], w['res']),
        range=['Melee','Ranged'] if n in BOTH_RANGES else [w['range']],
        regions=regions,
        year=int(w['date'][:4]),
    ))
out.sort(key=lambda c: c['name'])
(ROOT/'data').mkdir(exist_ok=True)
def fmt(c):
    # one field per line, lists kept on a single line
    rows = [f'    "{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in c.items()]
    return '  {\n' + ',\n'.join(rows) + '\n  }'
(ROOT/'data/champions.json').write_text('[\n' + ',\n'.join(fmt(c) for c in out) + '\n]\n', encoding='utf-8')
print(len(out), 'champions')
for k in ['gender','resource']: print(k, sorted({c[k] for c in out}))
for k in ['positions','species','range','regions']: print(k, sorted({x for c in out for x in c[k]}))
