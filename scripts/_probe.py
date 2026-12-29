import sys;sys.path.insert(0,'scripts')
import fetch_market_stress as f, datetime as d
rows=f.parse(f.read_text(['x']));v=sorted(r['total'] for r in rows);n=len(v)
print('P n',n,rows[0]['date'],rows[-1]['date'])
for q in (1,5,10,25,50,75,80,85,90,95,97,99): print('P pct',q,v[int(n*q/100)])
for t in (-2,-1,0,1,2,3,4,5,8,10): print('P share>=',t,round(100*sum(x>=t for x in v)/n,1), 'since2010',round(100*sum(r['total']>=t for r in rows if r['date'].year>=2010)/sum(r['date'].year>=2010 for r in rows),1))
for y in range(2000,2027):
  a=[r for r in rows if r['date'].year==y];m=max(a,key=lambda r:r['total']);l=min(a,key=lambda r:r['total']);print('P year',y,m['date'],m['total'],l['date'],l['total'])
lows=['2002-10-09','2009-03-09','2010-07-02','2011-10-03','2016-02-11','2018-12-24','2020-03-23','2022-10-12','2023-10-27','2025-04-08']
for s in lows:
  t=d.date.fromisoformat(s);r=f.value_on_or_before(rows,t);print('P low',s,r['date'],r['total'])
for a,b in (('2001-09-01','2001-12-31'),('2002-06-01','2003-03-31'),('2008-09-01','2009-06-30'),('2010-04-15','2010-08-31'),('2011-07-15','2012-01-31'),('2015-08-01','2016-03-31'),('2018-10-01','2019-01-31'),('2020-02-15','2020-06-30'),('2022-01-01','2022-12-31'),('2023-03-01','2023-05-31'),('2024-08-01','2024-08-31'),('2025-03-01','2025-05-31'),('2026-01-01','2026-06-30'),('2026-10-01','2026-12-31')):
  w=[r for r in rows if a<=r['date'].isoformat()<=b];m=max(w,key=lambda r:r['total']);print('P peak',a,b,m['date'],m['total'])
