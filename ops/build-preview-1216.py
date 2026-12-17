import re, os
SRC='/home/jsprandel/roengine-web/index.html'
s=open(SRC).read()

def one(s,o,n):
    assert s.count(o)==1,o[:60]; return s.replace(o,n)

NOINDEX='<meta name="robots" content="noindex, nofollow">\n'
CSS='''<style>
/* ═══ Preview 2026-12-16: staying-put costs + switching promises ═══ */
.cost,.swp{padding:84px 0}
.cost{background:#fff}
.swp{background:var(--paper)}
.cost .lead,.swp .lead{max-width:760px}
.cg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;margin-top:34px}
.cg>div{background:var(--paper);border:1px solid var(--line);border-radius:18px;padding:22px}
.swp .cg>div{background:#fff}
.cg b.n{display:block;font-family:var(--display);font-weight:900;font-size:30px;letter-spacing:-.02em;color:var(--red);line-height:1.05}
.swp .cg b.n{color:var(--teal)}
.cg h3{font-size:18px;font-weight:800;margin-top:10px}
.cg p{margin:8px 0 0;font-size:15px}
.cg a{color:var(--teal);font-weight:700}
.turn{margin-top:38px;padding:26px 30px;border-radius:20px;background:var(--ink);color:#dbe6f2;max-width:900px}
.turn b{color:#fff}
.turn p{margin:0;font-size:17px;line-height:1.55}
.turn p+p{margin-top:10px}
.fine2{margin-top:18px;font-size:13.5px;color:var(--ink-3);max-width:820px}
.wk{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:30px}
.wk>div{background:#fff;border:1px solid var(--line);border-radius:18px;padding:22px}
.wk .d{font-family:var(--display);font-weight:900;font-size:26px;color:var(--teal)}
.wk p{margin:8px 0 0;font-size:15.5px}
@media (max-width:980px){.cg{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:620px){.cg,.wk{grid-template-columns:1fr}}
</style>
'''

COST='''<!-- ═══ WHAT STAYING PUT COSTS (preview) ═════════════════════════════ -->
<section class="cost" id="staying">
  <div class="wrap">
    <div class="eyebrow rv">The risk nobody prices in</div>
    <h2 class="rv" style="margin-top:12px">Switching feels risky. <span style="color:var(--red)">Staying put costs more.</span></h2>
    <p class="lead rv">The cost of switching is easy to see: the data, the first week, the crew. The cost of staying is harder to see, because it leaks out a little every day.</p>
    <div class="cg">
      <div class="rv"><b class="n">$722</b><h3>On one oil change</h3><p>The work nobody wrote up: what a veteran sees on a car and what a slammed Tuesday misses. RO Engine checks every car against the factory schedule, every time. <a href="#gap">See the two tickets</a></p></div>
      <div class="rv"><b class="n">$5&ndash;25k</b><h3>A year in add-ons</h3><p>An AI phone, texting, booking, reminders, each bolted on with its own bill. RO Engine has them built in, at one price. <a href="/savings/">Run your numbers</a></p></div>
      <div class="rv"><b class="n">Lunch</b><h3>The calls nobody answers</h3><p>A call that rolls to voicemail at noon is a car at the shop down the road by one. RO Engine answers the phone and books the work.</p></div>
      <div class="rv"><b class="n">Hours</b><h3>At the keyboard</h3><p>Typing up estimates, calling for approvals, explaining the same timing belt three times a day. RO Engine does the typing and the explaining, so whoever&rsquo;s at the counter, often you, is talking to customers.</p></div>
    </div>
    <div class="turn rv">
      <p><b>Shop software is changing faster than it has in thirty years.</b> For two decades it kept the records. Now it can do part of the work: write the estimate, explain it, answer the phone.</p>
      <p>The shops that move first will write better tickets in fewer hours. Waiting doesn&rsquo;t keep you safe. It just means you catch up later.</p>
    </div>
  </div>
</section>

'''

PROMISE='''<!-- ═══ SWITCHING IS OUR PROBLEM (preview: moved up, four promises) ═══ -->
<section class="swp" id="switching">
  <div class="wrap">
    <div class="eyebrow rv">Switching, without the risk</div>
    <h2 class="rv" style="margin-top:12px">Switching is our problem, not yours.</h2>
    <p class="lead rv">Every owner worries about the same three things: the data, the learning curve and the first week. We take all three off the table.</p>
    <div class="cg">
      <div class="rv"><b class="n">A weekend</b><h3>We move your shop. Free.</h3><p>Your customers, cars and repair history, from whatever you use now. Close Friday on the old system, open Monday on RO Engine. Share a login or your exports inside RO Engine; it&rsquo;s kept encrypted and deleted when the move is done.</p></div>
      <div class="rv"><b class="n">Familiar</b><h3>Mnemos trains your crew</h3><p>Repair orders, the job board, estimates, invoices: where you&rsquo;d expect them. When someone&rsquo;s stuck, they ask Mnemos, the assistant built in, &ldquo;how do I&hellip;&rdquo; and it walks them through it, on the spot.</p></div>
      <div class="rv"><b class="n">Set up</b><h3>We set up the shop with you</h3><p>Send us your rates, your team and your parts accounts and we build your shop. Questions in the first weeks go straight to the shop owner who built it. <a href="/start/">What to have ready</a></p></div>
      <div class="rv"><b class="n">90 days</b><h3>Free, then month to month</h3><p>No card to start, no contract, no setup fee. Your data stays yours: export all of it, anytime. If it doesn&rsquo;t earn its spot, cancel online.</p></div>
    </div>
    <p class="fine2 rv">At AutoHouse we moved 17,300 repair orders back to 2013, about 5,100 customers, 7,100 vehicles and 52,400 photos. Coming off Shop-Ware? <a href="/shop-ware/" style="color:var(--teal);font-weight:700">See what comes over</a>. Big photo archives can keep arriving into the first week; your customers, cars and history are there Monday.</p>
  </div>
</section>

'''

# ---------- /new/home/ ----------
h=s
h=one(h,'<link rel="canonical" href="https://roengine.com/">', NOINDEX.strip())
h=one(h,'</head>', CSS+'</head>')
h=one(h,'<p class="fine">Your own live shop in minutes · nothing charges for 90 days · no sales call</p>',
      '<p class="fine"><b style="color:#fff">We move your shop over a weekend, free</b> · 90 days free · month to month, no contract</p>')
# insert the two sections right after the stat strip (before TRY IT)
anchor='<!-- ═══ TRY IT ON YOUR VIN'
h=one(h,anchor,COST+PROMISE+anchor)
# drop the old switching section (now moved up)
a=h.index('<!-- ═══ SWITCHING ══'); b=h.index('<!-- ═══ EVERYTHING ELSE')
h=h[:a]+h[b:]
os.makedirs('/home/jsprandel/roengine-web/new/home',exist_ok=True)
open('/home/jsprandel/roengine-web/new/home/index.html','w').write(h)

# ---------- /new/switch/ ----------
head=s[:s.index('<!-- ═══ HERO')]
head=one(head,'<link rel="canonical" href="https://roengine.com/">', NOINDEX.strip())
head=re.sub(r'<title>.*?</title>','<title>Switch shop software without the risk — RO Engine</title>',head,count=1,flags=re.S)
head=one(head,'</head>', CSS+'''<style>
.sw-hero{margin-top:-72px;padding:170px 0 100px;background:radial-gradient(1200px 600px at 80% -10%,#123a5c,transparent),var(--ink);color:#dbe6f2}
.sw-hero h1{color:#fff;max-width:980px;font-size:clamp(40px,5.2vw,68px);font-weight:900;font-stretch:112%;letter-spacing:-.035em;line-height:.98}
.sw-hero .sub{max-width:760px;font-size:19px;margin-top:18px}
.sw-hero .ctas{margin-top:28px}
.sw-close{padding:84px 0;background:var(--ink);color:#dbe6f2;text-align:center}
.sw-close h2{color:#fff}
.sw-close p{max-width:700px;margin:14px auto 0}
.sw-close .ctas{justify-content:center;margin-top:26px}
</style>
</head>''')
tail=s[s.index('<footer class="on-dark">'):]

WEEKEND='''<section class="cost" id="weekend">
  <div class="wrap">
    <div class="eyebrow rv">How the move works</div>
    <h2 class="rv" style="margin-top:12px">Friday to Monday.</h2>
    <div class="wk">
      <div class="rv"><div class="d">Before</div><p>Start your shop (90 days free). Under Customers &rarr; Import, share a login to your old software or upload its exports. We set the weekend with you.</p></div>
      <div class="rv"><div class="d">The weekend</div><p>Close out Friday. We bring over your customers, cars and repair history and check them against your old system.</p></div>
      <div class="rv"><div class="d">Monday</div><p>Open on RO Engine with your history in place. Keep the old system until you&rsquo;re sure; there&rsquo;s no contract on our side either.</p></div>
    </div>
  </div>
</section>
'''

body='''<header class="sw-hero on-dark" id="top">
  <div class="wrap">
    <div class="eyebrow">For shop owners thinking about switching</div>
    <h1 style="margin-top:14px">The risk isn&rsquo;t switching. <span class="hl">It&rsquo;s standing still.</span></h1>
    <p class="sub">We move your shop over a weekend, free. You try it for 90 days, free. No contract, ever. What&rsquo;s left is the real question: can your shop afford five more years on software that only keeps the records?</p>
    <div class="ctas">
      <a class="btn btn-p" href="https://app.roengine.com/signup">Start 90 days free <svg><use href="#i-arrow"/></svg></a>
      <a class="btn btn-g" href="/demo/">See it live, no sign-up</a>
    </div>
  </div>
</header>
'''+PROMISE.replace('id="switching"','id="switching" style="background:#fff"')+COST.replace('class="cost" id="staying"','class="cost" id="staying" style="background:var(--paper)"').replace('<a href="#gap">See the two tickets</a>','<a href="/#gap">See the two tickets</a>')+WEEKEND+'''<section class="sw-close on-dark">
  <div class="wrap">
    <h2 class="rv">Built in a working shop. Running two of them.</h2>
    <p class="rv">RO Engine runs AutoHouse in Northwest Arkansas and Wood Dale, Illinois, every day. The person who built it answers your questions.</p>
    <div class="ctas rv">
      <a class="btn btn-p" href="https://app.roengine.com/signup">Start 90 days free <svg><use href="#i-arrow"/></svg></a>
      <a class="btn btn-g" href="/#demo">Ask the shop owner who built it</a>
    </div>
  </div>
</section>

'''
os.makedirs('/home/jsprandel/roengine-web/new/switch',exist_ok=True)
tail=tail.replace('}, { threshold: .3 }).observe(gap)', '}, { threshold: .3 }).observe(gap || document.createElement(\'div\'))')
open('/home/jsprandel/roengine-web/new/switch/index.html','w').write(head+body+tail)
print('ok')
