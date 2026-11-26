import json, time, urllib.request, os

OUT = '/root/bounty/stats-site/build/raw'
os.makedirs(OUT, exist_ok=True)

IDN = ['SP.POP.TOTL','SP.POP.GROW','SP.DYN.LE00.IN','SP.DYN.TFRT.IN','SP.URB.TOTL.IN.ZS',
 'SP.POP.0014.TO.ZS','SP.POP.65UP.TO.ZS','SP.DYN.CBRT.IN','SP.DYN.CDRT.IN',
 'NY.GDP.MKTP.CD','NY.GDP.PCAP.CD','NY.GDP.MKTP.KD.ZG','NY.GDP.PCAP.KD',
 'NE.CON.PRVT.ZS','NV.IND.MANF.ZS','NV.AGR.TOTL.ZS','NV.SRV.TOTL.ZS','NV.IND.TOTL.ZS',
 'FP.CPI.TOTL.ZG','SL.UEM.TOTL.ZS','SL.TLF.CACT.ZS','SL.EMP.TOTL.SP.ZS',
 'SI.POV.DDAY','SI.POV.NAHC','SE.ADT.LITR.ZS','SE.PRM.NENR','SE.SEC.NENR',
 'SE.XPD.TOTL.GD.ZS','SH.XPD.CHEX.GD.ZS','SH.DYN.MORT','SP.DYN.IMRT.IN',
 'SH.STA.BRTC.ZS','EG.ELC.ACCS.ZS','IT.NET.USER.ZS','IT.CEL.SETS.P2',
 'EN.GHG.CO2.PC.CE.AR5','BX.KLT.DINV.WD.GD.ZS','NE.EXP.GNFS.ZS','NE.IMP.GNFS.ZS',
 'GC.DOD.TOTL.GD.ZS','BN.CAB.XOKA.GD.ZS','AG.LND.FRST.ZS','TG.VAL.TOTL.GD.ZS',
 'FI.RES.TOTL.CD','PA.NUS.FCRF','SP.POP.1564.TO.ZS','SH.MED.BEDS.ZS','SH.MED.PHYS.ZS','SE.TER.ENRR']

ASEAN = ['IDN','MYS','SGP','THA','VNM','PHL','MMR','KHM','LAO','BRN']
CMP = ['SP.POP.TOTL','NY.GDP.MKTP.CD','NY.GDP.PCAP.CD','SP.DYN.LE00.IN','IT.NET.USER.ZS','SP.URB.TOTL.IN.ZS','NY.GDP.MKTP.KD.ZG','SL.UEM.TOTL.ZS']

def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 100: return
    for a in range(3):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                b = r.read()
            json.loads(b)  # validate
            open(path,'wb').write(b); return
        except Exception as e:
            print('retry', path, e); time.sleep(2)
    print('FAIL', path)

for ind in IDN:
    get(f'https://api.worldbank.org/v2/country/IDN/indicator/{ind}?format=json&per_page=200&date=2000:2024', f'{OUT}/idn_{ind}.json')
    time.sleep(0.15)

for ind in CMP:
    get(f'https://api.worldbank.org/v2/country/IDN;MYS;SGP;THA;VNM;PHL;MMR;KHM;LAO;BRN/indicator/{ind}?format=json&per_page=1000&date=2015:2024',
        f'{OUT}/asean_{ind}.json')
    time.sleep(0.15)
print('done', len(os.listdir(OUT)))
