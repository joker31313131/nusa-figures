import json, time, urllib.request, os
OUT='/root/bounty/stats-site/build/raw'
MORE=['SL.AGR.EMPL.ZS','SL.IND.EMPL.ZS','SL.SRV.EMPL.ZS','SI.POV.GINI','EN.POP.DNST','SP.RUR.TOTL.ZS',
 'SP.POP.DPND','BX.TRF.PWKR.CD.DT','EG.FEC.RNEW.ZS','EG.USE.PCAP.KG.OE','SH.H2O.SMDW.ZS','SH.STA.STNT.ZS',
 'SH.STA.OWGH.ZS','SE.PRM.CUAT.ZS','SE.SEC.CUAT.LO.ZS','AG.LND.AGRI.ZS','SP.POP.65UP.TO.ZS','NY.GNP.PCAP.CD',
 'TM.TAX.TCOM.WM','ST.INT.ARVL','IS.AIR.PSGR','IP.JRN.ARTC.SC','GB.XPD.RSDV.GD.ZS','SH.TBS.INCD','SH.DYN.NMRT']
def get(url,path):
    if os.path.exists(path) and os.path.getsize(path)>100: return
    for a in range(3):
        try:
            with urllib.request.urlopen(url,timeout=60) as r: b=r.read()
            json.loads(b); open(path,'wb').write(b); return
        except Exception as e: print('retry',path,e); time.sleep(2)
    print('FAIL',path)
for ind in MORE:
    get(f'https://api.worldbank.org/v2/country/IDN/indicator/{ind}?format=json&per_page=200&date=2000:2024', f'{OUT}/idn_{ind}.json')
    time.sleep(0.12)
print('files', len(os.listdir(OUT)))
