import json, os, glob

RAW = '/root/bounty/stats-site/build/raw'
OUT = '/root/bounty/stats-site/app/js/data/indicators.js'

def series(ind, countries='IDN', prefix='idn_'):
    path = f'{RAW}/{prefix}{ind}.json'
    d = json.load(open(path))
    rows = d[1] if len(d) > 1 and d[1] else []
    name = rows[0]['indicator']['value'] if rows else ind
    pts = []
    for r in rows:
        if r['value'] is None: continue
        pts.append([int(r['date']), round(float(r['value']), 6)])
    pts.sort()
    return name, pts

# metric id -> (world bank code, label, unit, decimals, topic, note)
M = [
 ('pop.total','SP.POP.TOTL','Population','people',0,'population','Mid-year resident population.'),
 ('pop.growth','SP.POP.GROW','Population growth','% per year',2,'population','Annual change in resident population.'),
 ('pop.density','EN.POP.DNST','Population density','people per km²',1,'population','Residents per square kilometre of land area.'),
 ('pop.urban','SP.URB.TOTL.IN.ZS','Urban population','% of total',1,'population','Share living in areas classified as urban.'),
 ('pop.rural','SP.RUR.TOTL.ZS','Rural population','% of total',1,'population','Share living outside urban areas.'),
 ('pop.age.0_14','SP.POP.0014.TO.ZS','Population aged 0–14','% of total',1,'population','Children under 15 as a share of the population.'),
 ('pop.age.15_64','SP.POP.1564.TO.ZS','Population aged 15–64','% of total',1,'population','Working-age population as a share of the total.'),
 ('pop.age.65up','SP.POP.65UP.TO.ZS','Population aged 65+','% of total',1,'population','Residents aged 65 and over.'),
 ('pop.dependency','SP.POP.DPND','Age dependency ratio','per 100 working-age',1,'population','Dependants per 100 people of working age.'),
 ('pop.fertility','SP.DYN.TFRT.IN','Fertility rate','births per woman',2,'population','Average births per woman over her lifetime.'),
 ('pop.births','SP.DYN.CBRT.IN','Birth rate','per 1,000 people',1,'population','Live births per 1,000 residents in the year.'),
 ('pop.deaths','SP.DYN.CDRT.IN','Death rate','per 1,000 people',1,'population','Deaths per 1,000 residents in the year.'),
 ('pop.life','SP.DYN.LE00.IN','Life expectancy at birth','years',1,'population','Years a newborn would live at current mortality rates.'),

 ('gdp.nominal','NY.GDP.MKTP.CD','Gross domestic product','current US$',0,'economy','Total output of goods and services, market prices.'),
 ('gdp.pc','NY.GDP.PCAP.CD','GDP per capita','current US$',0,'economy','Output per resident, current US dollars.'),
 ('gdp.growth','NY.GDP.MKTP.KD.ZG','GDP growth','% per year',2,'economy','Annual change in real output.'),
 ('gdp.pc.real','NY.GDP.PCAP.KD','GDP per capita, constant prices','constant 2015 US$',0,'economy','Output per resident at 2015 prices, inflation removed.'),
 ('econ.cons','NE.CON.PRVT.ZS','Household consumption','% of GDP',1,'economy','Final consumption by households and non-profits.'),
 ('econ.sector.agri','NV.AGR.TOTL.ZS','Agriculture value added','% of GDP',1,'economy','Farming, forestry and fishing.'),
 ('econ.sector.ind','NV.IND.TOTL.ZS','Industry value added','% of GDP',1,'economy','Mining, manufacturing, utilities and construction.'),
 ('econ.sector.manu','NV.IND.MANF.ZS','Manufacturing value added','% of GDP',1,'economy','Factory production as a share of output.'),
 ('econ.sector.srv','NV.SRV.TOTL.ZS','Services value added','% of GDP',1,'economy','Trade, transport, finance and other services.'),
 ('econ.inflation','FP.CPI.TOTL.ZG','Inflation, consumer prices','% per year',2,'economy','Annual change in the consumer price index.'),
 ('econ.exports','NE.EXP.GNFS.ZS','Exports of goods and services','% of GDP',1,'economy','Sales abroad as a share of output.'),
 ('econ.imports','NE.IMP.GNFS.ZS','Imports of goods and services','% of GDP',1,'economy','Purchases abroad as a share of output.'),
 ('econ.trade','TG.VAL.TOTL.GD.ZS','Merchandise trade','% of GDP',1,'economy','Goods exports plus imports.'),
 ('econ.fdi','BX.KLT.DINV.WD.GD.ZS','Foreign direct investment','% of GDP, net inflows',2,'economy','Net inflows of investment from abroad.'),
 ('econ.reserves','FI.RES.TOTL.CD','Official reserves','current US$',0,'economy','Monetary authority holdings of foreign assets.'),
 ('econ.cab','BN.CAB.XOKA.GD.ZS','Current account balance','% of GDP',2,'economy','Trade, income and transfers with the rest of the world.'),
 ('econ.fx','PA.NUS.FCRF','Exchange rate','rupiah per US$',0,'economy','Official annual average rate.'),
 ('econ.remit','BX.TRF.PWKR.CD.DT','Personal remittances received','current US$',0,'economy','Money sent home by workers abroad.'),

 ('lab.participation','SL.TLF.CACT.ZS','Labour force participation','% of people 15+',1,'labour','People working or looking for work.'),
 ('lab.employment','SL.EMP.TOTL.SP.ZS','Employment to population ratio','% of people 15+',1,'labour','Share of working-age people in work.'),
 ('lab.unemployment','SL.UEM.TOTL.ZS','Unemployment','% of labour force',2,'labour','People without work who are looking for it.'),
 ('lab.emp.agri','SL.AGR.EMPL.ZS','Employment in agriculture','% of employment',1,'labour','Farm, forestry and fishing jobs.'),
 ('lab.emp.ind','SL.IND.EMPL.ZS','Employment in industry','% of employment',1,'labour','Mining, manufacturing, utilities and construction jobs.'),
 ('lab.emp.srv','SL.SRV.EMPL.ZS','Employment in services','% of employment',1,'labour','Trade, transport, finance and other service jobs.'),

 ('soc.poverty.intl','SI.POV.DDAY','Poverty at $3.00 a day','% of population',1,'society','2021 purchasing-power parity line.'),
 ('soc.poverty.nat','SI.POV.NAHC','Poverty at the national line','% of population',1,'society','National poverty line, rupiah based.'),
 ('soc.gini','SI.POV.GINI','Gini index','0–100',1,'society','Inequality of household consumption; higher is more unequal.'),
 ('soc.literacy','SE.ADT.LITR.ZS','Adult literacy','% of people 15+',1,'society','People who can read and write a short statement.'),
 ('soc.enrol.primary','SE.PRM.NENR','Primary enrolment','% net',1,'society','Children of primary age enrolled in primary school.'),
 ('soc.enrol.secondary','SE.SEC.NENR','Secondary enrolment','% net',1,'society','Children of secondary age enrolled in secondary school.'),
 ('soc.enrol.tertiary','SE.TER.ENRR','Tertiary enrolment','% gross',1,'society','Students enrolled in higher education.'),
 ('soc.edu.spend','SE.XPD.TOTL.GD.ZS','Public spending on education','% of GDP',2,'society','Government education expenditure.'),
 ('soc.health.spend','SH.XPD.CHEX.GD.ZS','Health spending','% of GDP',2,'society','Current health expenditure from all sources.'),
 ('soc.under5','SH.DYN.MORT','Under-5 mortality','per 1,000 births',1,'society','Deaths before age five.'),
 ('soc.infant','SP.DYN.IMRT.IN','Infant mortality','per 1,000 births',1,'society','Deaths before age one.'),
 ('soc.neonatal','SH.DYN.NMRT','Neonatal mortality','per 1,000 births',1,'society','Deaths in the first 28 days.'),
 ('soc.births.skilled','SH.STA.BRTC.ZS','Births with skilled staff','% of births',1,'society','Deliveries attended by a doctor, nurse or midwife.'),
 ('soc.beds','SH.MED.BEDS.ZS','Hospital beds','per 1,000 people',2,'society','Inpatient beds in hospitals and clinics.'),
 ('soc.physicians','SH.MED.PHYS.ZS','Physicians','per 1,000 people',3,'society','Practising doctors.'),
 ('soc.stunting','SH.STA.STNT.ZS','Child stunting','% of children under 5',1,'society','Children short for their age.'),
 ('soc.overweight','SH.STA.OWGH.ZS','Child overweight','% of children under 5',1,'society','Children heavy for their height.'),

 ('infra.electricity','EG.ELC.ACCS.ZS','Access to electricity','% of population',1,'infrastructure','Households with an electricity supply.'),
 ('infra.internet','IT.NET.USER.ZS','Internet users','% of population',1,'infrastructure','People who used the internet in the last three months.'),
 ('infra.mobile','IT.CEL.SETS.P2','Mobile subscriptions','per 100 people',1,'infrastructure','Active cellular subscriptions.'),
 ('infra.water','SH.H2O.SMDW.ZS','Safely managed drinking water','% of population',1,'infrastructure','Water free of contamination, on premises.'),
 ('infra.air','IS.AIR.PSGR','Air passengers carried','people per year',0,'infrastructure','Domestic and international airline passengers.'),
 ('infra.tourism','ST.INT.ARVL','International arrivals','people per year',0,'infrastructure','Visitors arriving from abroad.'),

 ('env.co2','EN.GHG.CO2.PC.CE.AR5','CO₂ emissions','tonnes per person',2,'environment','Carbon dioxide from fuel, per resident.'),
 ('env.forest','AG.LND.FRST.ZS','Forest area','% of land',1,'environment','Land under tree cover.'),
 ('env.agri.land','AG.LND.AGRI.ZS','Agricultural land','% of land',1,'environment','Cropland and pasture.'),
 ('env.energy','EG.USE.PCAP.KG.OE','Energy use','kg of oil equivalent per person',0,'environment','Primary energy consumed per resident.'),
 ('env.renewables','EG.FEC.RNEW.ZS','Renewable energy','% of final consumption',1,'environment','Hydro, geothermal, solar, wind and biomass.'),
 ('res.rnd','GB.XPD.RSDV.GD.ZS','Research and development spending','% of GDP',2,'environment','Gross domestic spending on R&D.'),
 ('res.journals','IP.JRN.ARTC.SC','Scientific journal articles','articles per year',0,'environment','Peer-reviewed articles by authors in the country.'),
]

TOPIC_LABEL = {
 'population':'Population','economy':'Economy','labour':'Labour',
 'society':'Society & wellbeing','infrastructure':'Infrastructure','environment':'Environment & research',
}

out = {}
meta = []
for mid, code, label, unit, dec, topic, note in M:
    try:
        wbname, pts = series(code)
    except Exception as e:
        print('SKIP', mid, e); continue
    if len(pts) < 4:
        print('THIN', mid, len(pts)); continue
    out[mid] = pts
    meta.append(dict(id=mid, code=code, label=label, unit=unit, dec=dec, topic=topic, note=note, n=len(pts)))

# --- population pyramid
bands = [(0,4,'0–4'),(5,9,'5–9'),(10,14,'10–14'),(15,19,'15–19'),(20,24,'20–24'),(25,29,'25–29'),
         (30,34,'30–34'),(35,39,'35–39'),(40,44,'40–44'),(45,49,'45–49'),(50,54,'50–54'),
         (55,59,'55–59'),(60,64,'60–64'),(65,69,'65–69'),(70,74,'70–74'),(75,79,'75–79'),(80,200,'80+')]
pyr = {}
for lo, hi, lab in bands:
    key = f'{lo:02d}{hi:02d}' if hi < 100 else f'{lo:02d}UP'
    for sx, sk in (('FE','f'), ('MA','m')):
        wbname, pts = series(f'SP.POP.{key}.{sx}', prefix='pyr_')
        for y, v in pts:
            pyr.setdefault(str(y), {}).setdefault(lab, {})[sk] = round(v)

# --- ASEAN peers
PEERS = [('IDN','Indonesia'),('MYS','Malaysia'),('SGP','Singapore'),('THA','Thailand'),('VNM','Vietnam'),
         ('PHL','Philippines'),('MMR','Myanmar'),('KHM','Cambodia'),('LAO','Laos'),('BRN','Brunei')]
PEER_METRICS = [
 ('pop.total','SP.POP.TOTL','Population','people',0),
 ('gdp.nominal','NY.GDP.MKTP.CD','GDP','current US$',0),
 ('gdp.pc','NY.GDP.PCAP.CD','GDP per capita','current US$',0),
 ('gdp.growth','NY.GDP.MKTP.KD.ZG','GDP growth','% per year',2),
 ('pop.life','SP.DYN.LE00.IN','Life expectancy','years',1),
 ('infra.internet','IT.NET.USER.ZS','Internet users','% of population',1),
 ('pop.urban','SP.URB.TOTL.IN.ZS','Urban population','% of total',1),
 ('lab.unemployment','SL.UEM.TOTL.ZS','Unemployment','% of labour force',2),
]
peer = {}
for mid, code, label, unit, dec in PEER_METRICS:
    d = json.load(open(f'{RAW}/asean_{code}.json'))
    rows = d[1] if len(d) > 1 and d[1] else []
    acc = {}
    for r in rows:
        if r['value'] is None: continue
        c = r['countryiso3code']
        acc.setdefault(c, {})[int(r['date'])] = round(float(r['value']), 4)
    peer[mid] = dict(label=label, unit=unit, dec=dec, data=acc)

js = ["// The statistics this site publishes: annual series for Indonesia and its regional peers,",
      "// compiled from the World Bank World Development Indicators (CC BY 4.0), downloaded 2026-11-25.",
      "// Each series is [year, value] pairs, oldest first, with the gaps the source reports left out.",
      "",
      "export const INDICATORS = " + json.dumps(meta, indent=1, ensure_ascii=False) + ";",
      "",
      "export const SERIES = " + json.dumps(out, ensure_ascii=False, separators=(',',':')) + ";",
      "",
      "export const PYRAMID = " + json.dumps(pyr, ensure_ascii=False, separators=(',',':')) + ";",
      "",
      "export const PEERS = " + json.dumps(PEERS, ensure_ascii=False) + ";",
      "",
      "export const PEER_SERIES = " + json.dumps(peer, ensure_ascii=False, separators=(',',':')) + ";",
      "",
      "export const TOPICS = " + json.dumps(TOPIC_LABEL, ensure_ascii=False) + ";",
      "" ]
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT,'w').write("\n".join(js))
print('indicators', len(meta), 'bytes', os.path.getsize(OUT))
print('pyramid years', sorted(pyr)[:3], '...', sorted(pyr)[-3:])
