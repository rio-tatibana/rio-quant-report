import sys;sys.path.insert(0,'scripts')
import fetch_market_stress as f, datetime as d
rows=f.parse(f.read_text(['x']));D=d.date.fromisoformat
for a,b in (('2018-01-26','2018-02-08'),('2010-04-23','2010-07-02'),('2011-04-29','2011-10-03')):
  w=[r for r in rows if D(a)<=r['date']<=D(b)];m=max(w,key=lambda r:r['total']);print('P',b,w[-1]['date'],w[-1]['total'],'max',m['date'],m['total'])
g=[r for r in rows if D('2007-10-09')<=r['date']<=D('2009-03-09') and r['total']>=5];print('P first5',g[0]['date'],g[0]['total'],len(g))
