import json, time, urllib.request, os
OUT='/root/bounty/stats-site/build/raw'
bands=['0004','0509','1014','1519','2024','2529','3034','3539','4044','4549','5054','5559','6064','6569','7074','7579','80UP']
def get(url,path):
    if os.path.exists(path) and os.path.getsize(path)>100: return
    for a in range(3):
        try:
            with urllib.request.urlopen(url,timeout=60) as r: b=r.read()
            json.loads(b); open(path,'wb').write(b); return
        except Exception as e: print('retry',path,e); time.sleep(2)
    print('FAIL',path)
n=0
for b in bands:
    for sx in ('FE','MA'):
        ind=f'SP.POP.{b}.{sx}'
        get(f'https://api.worldbank.org/v2/country/IDN/indicator/{ind}?format=json&per_page=200&date=2000:2024', f'{OUT}/pyr_{ind}.json')
        n+=1
        time.sleep(0.1)
print('fetched',n,'total files',len(os.listdir(OUT)))
