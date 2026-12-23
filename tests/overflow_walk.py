# 手機寬度不能左右超出畫面，輸入框字級不能小於 16px（iPhone 會自動放大整頁）。
# 用法：python3 tests/overflow_walk.py [截圖資料夾]。假的 Supabase + 種子資料，需要 playwright 和 Chrome。
import datetime, functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
FAKE = '''
export function createClient(u,k,o){
  const st=o.auth.storage;
  const sess=()=>st.getItem('fake')?{access_token:'tok',user:{id:'u1',email:'a@b.c'}}:null;
  const rows=(t)=>JSON.parse(localStorage.getItem('fake_'+t)||'[]');
  return {storage:{from:()=>({getPublicUrl:()=>({data:{publicUrl:''}})})},
    auth:{getSession:async()=>({data:{session:sess()}}), onAuthStateChange:()=>{}},
    from:(t)=>{ let one=false;
      const q=new Proxy({}, {get:(_,k)=>{
        if(k==='then') return (ok,no)=>Promise.resolve({data:one?rows(t)[0]||null:rows(t),error:null}).then(ok,no);
        return ()=>{ if(k==='single'||k==='maybeSingle') one=true; return q };
      }});
      return q; }};
}'''

today = datetime.date.today()
day = lambda n: (today - datetime.timedelta(days=n)).isoformat()
PET = {'id': 'p1', 'name': '名字很長的小橘子寶貝', 'species': 'cat', 'adopted_on': day(40), 'weight_kg': 15}
# 新到舊，跟資料庫回傳的順序一樣
LOGS = [{'log_date': day(i), 'water_ml': 22 + i % 9 * 15, 'food_g': 40, 'urine_count': 1 if i == 0 else 4,
         'note': f'體重 {round(15 - i / 50, 2)} kg'} for i in range(40)]
REMINDERS = [{'id': 'r1', 'kind': 'med', 'title': '皮膚炎療程 7 天', 'enabled': True, 'freq': 'daily',
              'next_date': day(0), 'created_at': day(2) + 'T00:00:00Z'}]

# 超出右緣或左緣的元素。.phone 用 overflow:clip，只看 scrollWidth 會漏掉被切掉的東西
OUTSIDE = '''() => [...document.querySelectorAll('#app *')].filter((el) => {
  if (el.closest('.sr-only, svg *')) return false;
  for (let p = el.parentElement; p && !p.classList.contains('phone'); p = p.parentElement)
    if (getComputedStyle(p).overflowX !== 'visible') return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && (r.right > innerWidth + .5 || r.left < -.5);
}).map((el) => el.tagName + '.' + el.getAttribute('class'))'''

SMALL_INPUTS = '''() => [...document.querySelectorAll('input, select, textarea')]
  .filter((el) => !['checkbox', 'radio', 'file', 'hidden'].includes(el.type) && parseFloat(getComputedStyle(el).fontSize) < 16)
  .map((el) => el.tagName + '[' + el.name + ']')'''


def seed(pets, logs):
    data = {'fake': '1', 'installGuide': 'seen', 'fake_pets': pets, 'fake_daily_logs': logs, 'fake_reminders': REMINDERS}
    return ''.join(f'localStorage.setItem({json.dumps(k)},{json.dumps(v if isinstance(v, str) else json.dumps(v))});'
                   for k, v in data.items())


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'
failures = []
# (網址, 寵物, 紀錄, 等到出現的東西, 截圖檔名)
CASES = [('#/review', [PET], LOGS, '.review__stats', 'review-390.png'),
         ('#/review', [PET], [], '.weight__empty', 'review-390-empty.png'),
         ('#/trend/water', [PET], LOGS, '.trend', 'trend-water-390.png'),
         ('#/trend/weight/all', [PET], LOGS, '.trend', 'trend-weight-390.png'),
         ('#/trend/urine', [PET], [], '.trend', None),
         ('#/home', [{**PET, 'adopted_on': day(5)}], LOGS, '.home__quick', 'home-390.png'),
         ('#/pet/new', [], [], '#pet-form', None),
         ('#/graduation', [PET], LOGS, '.phone--nav', None),
         ('#/records', [PET], LOGS, '.phone--nav', None),
         ('#/settings', [PET], LOGS, '.phone--nav', None),
         ('#/record/weight', [PET], LOGS, '.sheet', None),
         ('#/record/water', [PET], LOGS, '.sheet', None)]
if os.environ.get('ONLY'):
    CASES = [c for c in CASES if c[0] in os.environ['ONLY'].split(',')]

with sync_playwright() as p:
    chrome = os.environ.get('CHROME', '/usr/bin/google-chrome')
    browser = p.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
    for width in (375, 390, 430):
        for route, pets, logs, ready, shot in CASES:
            ctx = browser.new_context(viewport={'width': width, 'height': 844}, is_mobile=True, has_touch=True,
                                      device_scale_factor=2, service_workers='block')
            ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(
                content_type='text/javascript', body=FAKE, headers={'access-control-allow-origin': '*'}))
            ctx.add_init_script(seed(pets, logs))
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            try:
                page.goto(url + route)
                page.wait_for_selector(ready, timeout=8000)
                page.wait_for_timeout(300)
                scroll, inner = page.evaluate('[document.documentElement.scrollWidth, innerWidth]')
                outside = page.evaluate(OUTSIDE)
                small = page.evaluate(SMALL_INPUTS)
                ok = scroll <= inner and inner == width and not outside and not small and not errors
                print('ok  ' if ok else 'FAIL', width, route, scroll, inner, outside[:6], small, errors)
                if SHOTS and width == 390 and shot:
                    page.screenshot(path=os.path.join(SHOTS, shot), full_page=True)
            except Exception as e:
                ok = False
                print('FAIL', width, route, str(e).splitlines()[0], errors)
            if not ok: failures.append((width, route))
            ctx.close()
    browser.close()
server.shutdown()
sys.exit(f'{len(failures)} 個畫面沒過' if failures else 0)
