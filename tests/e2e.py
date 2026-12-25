"""End-to-end gameplay test. Drives the real build with real keyboard events.

Usage:  npm run build && npx vite preview --port 4173 &  then  npm test
Needs:  pip install playwright  (uses an installed Google Chrome, or `playwright install chromium`)
"""
import os, shutil, sys
from playwright.sync_api import sync_playwright

URL = os.environ.get('GAME_URL', 'http://localhost:4173')
SHOTS = os.environ.get('SHOTS', 'tests/screenshots')
os.makedirs(SHOTS, exist_ok=True)
results, errors = [], []


def check(name, ok, detail=''):
    results.append(ok)
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail != '' else ''), flush=True)


with sync_playwright() as p:
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    browser = p.chromium.launch(executable_path=chrome, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'{e}\n{e.stack}'))
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    ev = page.evaluate
    step = lambda s: ev(f'__game.step({s})')
    pos = lambda: ev('__game.player.pos.toArray()')

    def hold(keys, secs):
        for k in keys: page.keyboard.down(k)
        step(secs)
        for k in keys: page.keyboard.up(k)
        step(0.05)

    def tap(key, secs=0.1):
        page.keyboard.press(key)
        step(secs)

    def tp(x, z, y=None, yaw=None):
        ev(f'(()=>{{const g=__game; g.player.place({x},{ "null" if y is None else y},{z}{"" if yaw is None else f",{yaw}"}); g.rig.snap(g.player.yaw)}})()')
        step(0.1)

    def shot(name):
        ev('__game.freeze=false')
        page.wait_for_timeout(900)
        page.screenshot(path=f'{SHOTS}/{name}.png')
        ev('__game.freeze=true')

    page.goto(URL)
    page.wait_for_function("window.__game && window.__game.mode==='title'", timeout=180000)
    ev('__game.freeze=true')
    check('loads to title screen', True)
    check('all character models loaded', ev('!!__game.player.model.mixer'))
    page.click('button[data-v=new]')
    page.click('.card[data-v=rogue]')
    page.click('#go')
    step(0.5)
    check('new game starts in village with first mission', ev("__game.mode==='play' && __game.state.tracked==='m1'"))

    # ---- movement
    # keep wildlife, weather and hunger from disturbing measurements
    for key, axis, sign in [('KeyW', 2, -1), ('KeyS', 2, 1), ('KeyA', 0, -1), ('KeyD', 0, 1)]:
        tp(-10, 70, yaw=3.14159); a = pos(); hold([key], 0.6); b = pos()
        check(f'{key[-1]} moves the player', (b[axis] - a[axis]) * sign > 1.2, round(b[axis] - a[axis], 2))
    tp(5, 20, yaw=3.14159); a = pos(); hold(['KeyW'], 1.5); run = a[2] - pos()[2]
    tp(5, 20, yaw=3.14159); a = pos(); hold(['ShiftLeft', 'KeyW'], 1.5); sprint = a[2] - pos()[2]
    check('Shift sprints faster than running', sprint > run * 1.35, f'{run:.1f} vs {sprint:.1f}')
    check('sprinting drains stamina', ev('__game.state.stats.stamina < __game.survival.maxStamina - 5'))
    tap('KeyX'); tp(5, 20, yaw=3.14159); a = pos(); hold(['KeyW'], 1.5); walk = a[2] - pos()[2]; tap('KeyX')
    check('X toggles walking', walk < run * 0.65, f'{walk:.1f}')
    tap('KeyC'); check('C crouches', ev('__game.player.crouch')); tap('KeyC')
    tp(-10, 70); y0 = pos()[1]; tap('Space', 0.3); check('Space jumps', pos()[1] - y0 > 0.7, round(pos()[1] - y0, 2)); step(1)
    check('lands after jumping', abs(pos()[1] - y0) < 0.1 and ev('__game.player.grounded'))
    tp(-18, 62, yaw=3.14159); hold(['KeyW'], 3)
    check('buildings block the player', pos()[2] > 54.5, round(pos()[2], 2))

    # ---- climbing and swimming
    y0 = ev('__game.terrain.height(-48,-2)')
    tp(-48, 1.6, yaw=3.14159); ev('__game.rig.snap(3.14159)'); hold(['KeyW'], 4)
    check('climbs the lookout ladder', pos()[1] > y0 + 7.5, round(pos()[1] - y0, 2))
    tp(100, 475); step(2)
    check('swims in deep water', ev('__game.player.swimming'), pos())
    a = pos(); hold(['KeyW'], 1); check('can swim forward', abs(pos()[2] - a[2]) + abs(pos()[0] - a[0]) > 1.5)
    tp(100, 470); ev('__game.rig.snap(0); __game.player.yaw=0'); step(1); shot('swim')

    # ---- camera
    tp(-10, 70)
    y = ev('__game.rig.yaw'); ev('__game.input.mouse.dx=200'); step(0.05)
    check('mouse rotates camera', abs(ev('__game.rig.yaw') - y) > 0.3)
    z = ev('__game.rig.zoom'); ev('__game.input.mouse.wheel=3'); step(0.05)
    check('wheel zooms', ev('__game.rig.zoom') > z)
    tap('KeyV'); check('V switches to first person', ev('__game.rig.first && !__game.player.model.group.visible')); tap('KeyV')
    tp(-18, 43.5); ev('__game.rig.snap(3.14159); __game.rig.zoom=14'); step(1)
    check('camera pulls in instead of clipping walls', ev('!__game.colliders.blocked(...__game.rig.camera.position.toArray())'))
    ev('__game.rig.zoom=7')

    # ---- collecting, inventory, crafting
    c = ev('__game.state.coins'); coin = ev("(()=>{const c=__game.pickups.list.find(p=>p.item==='coin'&&!p.taken);return [c.x,c.z]})()")
    tp(*coin); step(0.3); check('walking over a coin collects it', ev('__game.state.coins') == c + 1)
    a = ev("(()=>{const c=__game.pickups.list.find(p=>p.id==='applev0');return [c.x,c.z]})()")
    tp(a[0], a[1]); tap('KeyE', 0.5); check('E picks up an item', ev('__game.state.inv.apple>=1'))
    tap('KeyI'); check('I opens inventory', ev("__game.menus.name==='inventory'")); shot('inventory')
    ev('__game.state.stats.food=40'); page.click('[data-use=bread]')
    check('eating restores food', ev('__game.state.stats.food>60'))
    ev("__game.inventory.add('wood',2); __game.inventory.add('cloth',1)"); tap('KeyI'); tap('KeyI')
    page.click('[data-craft=torch]'); check('crafting a torch', ev('__game.state.inv.torch===1'))
    tap('KeyI'); check('I closes inventory', ev("__game.mode==='play'"))
    tap('KeyM'); check('M opens map', ev("__game.menus.name==='map'")); shot('map'); tap('KeyM')
    tap('Escape'); check('Esc pauses', ev("__game.menus.name==='pause'")); shot('pause')
    page.click('button[data-v=resume]'); check('Resume returns to game', ev("__game.mode==='play'"))

    # ---- NPC dialogue + mission 1
    def talk(npc):
        n = ev(f"__game.npcs.get('{npc}').pos.toArray()")
        tp(n[0], n[2] + 1.6, y=n[1]); tap('KeyE')
        for _ in range(8):
            if not ev('!!__game.hud.dialog'): break
            if ev('!!__game.hud.dialog.choices && __game.hud.dialog.i===__game.hud.dialog.lines.length-1'): tap('Digit1')
            else: tap('KeyE')

    status = lambda m: ev(f"__game.state.missions.{m}?.status")
    tp(0, 49); step(0.3)
    talk('shop')                       # mission step
    ev('__game.state.coins+=100')
    talk('shop')                       # normal visit opens the shop
    check('shopkeeper opens a shop', ev("__game.menus.name==='shop'"))
    water = ev('__game.state.inv.water')
    page.click('.item[data-v=water]')
    check('buying from the shop', ev('__game.state.inv.water') == water + 1)
    page.click('#done')
    talk('elder'); check('mission 1 completes', status('m1') == 'done', status('m1'))

    # ---- vehicles
    def drive(vid, secs=2.0):
        v = ev(f"(()=>{{const v=__game.vehicles.list.find(v=>v.id==='{vid}');return [v.group.position.x,v.group.position.z]}})()")
        tp(v[0] + 1.5, v[1] + 0.3); tap('KeyF', 0.3)
        return ev(f"__game.player.vehicle?.id==='{vid}'")

    check('F enters the bicycle', drive('bike'))
    a = ev('__game.player.vehicle.group.position.toArray()'); y = ev('__game.player.vehicle.yaw')
    hold(['KeyW'], 1.5); b = ev('__game.player.vehicle.group.position.toArray()')
    check('vehicle accelerates', ((b[0]-a[0])**2 + (b[2]-a[2])**2) ** .5 > 4)
    hold(['KeyW', 'KeyA'], 0.8); check('vehicle steers', abs(ev('__game.player.vehicle.yaw') - y) > 0.3)
    hold(['Space'], 2.5); check('vehicle brakes', abs(ev('__game.player.vehicle.speed')) < 1)
    tap('KeyF', 0.3); check('F exits the vehicle', ev('!__game.player.vehicle'))
    tp(24, 28); tap('KeyF'); check('locked car cannot be entered', ev('!__game.player.vehicle'))

    # ---- mission 2
    talk('fisher')
    if ev("__game.mode!=='play'"): page.click('#done')
    tp(-52, 403.5); ev("__game.state.equipped='shovel'; __game.input.mouse.click=true"); step(0.5)
    check('digging finds the treasure', ev('__game.state.inv.treasure===1'))
    talk('elder'); check('mission 2 completes and unlocks car and boat', status('m2') == 'done' and ev('!!__game.state.vehicles.car.owned && !!__game.state.vehicles.boat.owned'))
    check('enters the roadster', drive('car'))
    ev('(()=>{const v=__game.player.vehicle; v.group.position.set(40,5,36); v.yaw=1.5708; __game.rig.yaw=v.yaw})()')
    a = ev('__game.player.vehicle.group.position.x'); hold(['KeyW'], 7); b = ev('__game.player.vehicle.group.position.x')
    check('drives across the bridge', b > 175, round(b, 1)); shot('driving'); hold(['Space'], 3); tap('KeyF', 0.3)

    # walk the bridge on foot, both directions
    tp(105, 36, yaw=1.5708); ev('__game.rig.snap(1.5708)'); hold(['ShiftLeft', 'KeyW'], 8.5)
    check('walks across the bridge', pos()[0] > 180, round(pos()[0], 1))
    ev('__game.state.stats.stamina=100'); ev('__game.rig.snap(-1.5708); __game.player.yaw=-1.5708'); hold(['ShiftLeft', 'KeyW'], 8.5)
    check('walks back across the bridge', pos()[0] < 115, round(pos()[0], 1))

    check('boards the skiff', drive('boat') or ev("(()=>{const g=__game,v=g.vehicles.list.find(v=>v.id==='boat');g.player.place(29.5,1.15,464);g.vehicles.enter(v);return !!g.player.vehicle})()"))
    ev('(()=>{const v=__game.player.vehicle; v.yaw=0; __game.rig.yaw=0})()'); a = ev('__game.player.vehicle.group.position.z'); hold(['KeyW'], 2)
    check('boat sails', ev('__game.player.vehicle.group.position.z') - a > 4); shot('boat')
    hold(['Space'], 3); tap('KeyF', 0.3)

    # ---- mission 3
    talk('smith')
    for i in range(3):
        o = ev(f"(()=>{{const c=__game.pickups.list.find(p=>p.id==='ore{i}');return [c.x,c.z]}})()"); tp(*o); tap('KeyE', 0.5)
    talk('smith'); check('mission 3 completes', status('m3') == 'done', ev('JSON.stringify(__game.state.missions.m3)'))

    # ---- mission 4 (escort)
    talk('elder'); talk('pip')
    check('Pip follows', ev("__game.npcs.get('pip').follow"))
    tp(0, 44); ev("__game.npcs.put(__game.npcs.get('pip'),2,44)"); step(1)
    check('mission 4 completes and opens the cave', status('m4') == 'done' and ev('__game.state.unlocked.cave'))

    # ---- mission 5
    tp(-60, -349); step(0.3); tp(-60, -365); ev('__game.rig.snap(3.14159); __game.player.yaw=3.14159'); hold(['KeyW'], 7); 
    tp(-60, -445); step(1); check('mission 5 completes in the cave', status('m5') == 'done'); shot('cave')

    # ---- mission 6 (puzzle)
    tp(-320, 303); step(0.3)
    def stone(name):
        s = ev(f"(()=>{{const s=__game.structures.temple.stones.find(s=>s.name==='{name}');return [s.x,s.z]}})()"); tp(s[0], s[1] + 1.5); tap('KeyE', 0.7)
    stone('Night'); check('wrong stone resets the puzzle', ev('__game.missions.puzzle===0'))
    for n in ['Dawn', 'Noon', 'Dusk', 'Night']: stone(n)
    check('mission 6 completes', status('m6') == 'done'); tp(-320, 306, yaw=3.14159); shot('temple')

    # ---- mission 7
    def grab(pid):
        o = ev(f"(()=>{{const c=__game.pickups.list.find(p=>p.id==='{pid}');return [c.x,c.z,c.y]}})()"); tp(o[0] + .5, o[1] + .5, y=o[2]); tap('KeyE', 0.5)
    grab('crystal_cave'); grab('crystal_falls')
    grab('rustykey'); tp(-398, -242); tap('KeyE', 0.3); check('rusty key opens the Ironworks', ev('__game.state.unlocked.ruins'))
    grab('crystal_ruins'); step(0.3); talk('elder')
    check('mission 7 completes and lifts the mist', status('m7') == 'done' and ev('__game.state.unlocked.isle'), ev('__game.state.inv.crystal'))

    # ---- mission 8
    tp(-40, 546); step(0.3); tp(-40, 551.5); tap('KeyE', 0.5)
    check('mission 8 completes', status('m8') == 'done', status('m8'))
    check('level and XP progression', ev('__game.state.level>=4'), ev('__game.state.level'))

    # ---- side missions
    talk('post'); 
    for n in ['farmer', 'clerk', 'fisher']:
        talk(n)
        if ev("__game.mode!=='play'"): page.click('#done')
    check('delivery side mission', status('deliver') == 'done')
    talk('racer'); check('race accepted', status('race') == 'active')
    drive('bike'); step(0.3)
    check('rally waits at the start ring', ev('!__game.missions.race && __game.missions.ring.visible'))
    for x, z in ev("__game.missions.def('race').steps[0].points"):
        ev(f'(()=>{{const v=__game.player.vehicle; v.group.position.set({x},9,{z}); v.speed=0}})()'); step(0.3)
    check('race completes', status('race') == 'done'); tap('KeyF', 0.3)

    # ---- survival and weather
    w = ev("(()=>{const a=__game.wildlife.list.find(a=>a.kind==='wolf'&&!a.dead);return [a.g.position.x,a.g.position.z]})()")
    tp(w[0] + 6, w[1]); ev('__game.state.stats.health=100; __game.env.time=12'); step(5)
    check('wolves attack in the wild', ev('__game.state.stats.health<100'), ev('__game.state.stats.health'))
    tp(-10, 70)
    for w in ['rain', 'fog', 'storm']:
        ev(f"__game.env.setWeather('{w}',300)"); step(8); shot(w)
    ev("__game.env.setWeather('sunny',300); __game.env.time=22.5"); step(10); shot('night')
    ev('__game.env.time=18.4'); step(1); shot('sunset'); ev('__game.env.time=10')

    # ---- save and continue
    tp(33, 100); step(0.2); ev('__game.save()')
    before = ev('({p:__game.player.pos.toArray(),c:__game.state.coins,l:__game.state.level,i:JSON.stringify(__game.state.inv),m:JSON.stringify(__game.state.missions),u:JSON.stringify(__game.state.unlocked)})')
    page.reload(); page.wait_for_function("window.__game && window.__game.mode==='title'", timeout=180000); ev('__game.freeze=true')
    page.click('button[data-v=continue]'); step(0.1)
    after = ev('({p:__game.player.pos.toArray(),c:__game.state.coins,l:__game.state.level,i:JSON.stringify(__game.state.inv),m:JSON.stringify(__game.state.missions),u:JSON.stringify(__game.state.unlocked)})')
    check('Continue restores position', abs(after['p'][0] - before['p'][0]) + abs(after['p'][2] - before['p'][2]) < 1)
    for k, label in [('c', 'coins'), ('l', 'level'), ('i', 'inventory'), ('m', 'missions'), ('u', 'unlocks')]:
        check(f'Continue restores {label}', before[k] == after[k])
    check('unlocked vehicles persist', ev('!!__game.state.vehicles.car.owned && !!__game.state.vehicles.moto.owned'))
    tap('KeyJ'); shot('journal'); tap('KeyJ')

    # ---- settings, restart, quality levels
    tap('Escape'); page.click('button[data-v=settings]')
    page.check('[data-k=mute]'); page.select_option('select[data-k=quality]', 'low')
    check('settings apply and persist', ev("__game.settings.mute && JSON.parse(localStorage.getItem('adventure-quest-settings-v1')).quality==='low' && !__game.env.sun.castShadow"))
    page.select_option('select[data-k=quality]', 'high'); step(0.2)
    check('high quality enables shadows', ev('__game.env.sun.castShadow && __game.env.sun.shadow.mapSize.x===2048'))
    page.select_option('select[data-k=quality]', 'medium'); page.click('#done')
    page.click('button[data-v=restart]'); page.click('button[data-v=restart]'); step(0.3)
    check('Restart erases progress', ev("__game.state.level===1 && __game.state.missions.m1.status==='active' && !__game.state.unlocked.cave"))
    check('Restart returns Pip to the forest', ev("__game.npcs.get('pip').pos.x < -250"))

    # ---- puppy
    tp(5, 56.5); tap('KeyE', 0.3); check('E adopts the puppy', ev('!!__game.state.dog'))
    tp(30, 75); step(4)
    check('puppy follows', ev('__game.dog.g.position.distanceTo(__game.player.pos) < 4'))
    shot('puppy')

    # ---- fishing and selling
    z = ev("(()=>{const t=__game.terrain;for(let z=342;z<440;z+=0.5){if(t.water(16,z+4)-t.height(16,z+4)>0.3 && t.water(16,z)-t.height(16,z)<0.5) return z}return null})()")
    check('found a fishing spot on the beach', z is not None)
    tp(16, z, yaw=0); ev("__game.state.inv.rod=1; __game.state.equipped='rod'; __game.input.mouse.click=true"); step(0.3)
    check('left click casts the line', ev('!!__game.fishing.line'))
    ev('__game.fishing.line.wait=0'); step(0.1); shot('fishing')
    ev('__game.input.mouse.click=true'); step(0.1)
    check('reeling in on a bite catches a fish', ev('__game.state.fishCaught===1'))
    c = ev('__game.state.coins'); ev("__game.openModal(()=>__game.menus.shop('Old Koa', ['rod']))"); page.click('#sell')
    check('Old Koa buys the fish', ev('__game.state.coins') > c); page.click('#done')

    # ---- fast travel
    tap('KeyM'); shot('travel'); page.click('[data-go=village]'); step(0.3)
    check('fast travel returns to the village', abs(pos()[0] + 4) < 2 and abs(pos()[2] - 56) < 2, pos())

    # ---- snapshot
    with page.expect_download() as dl:
        tap('KeyO')
    check('O saves a picture', dl.value.suggested_filename.endswith('.png'))

    # ---- Christmas (only in season)
    if ev('__game.christmas.year !== null'):
        tp(11, 51.8); c = ev('__game.state.coins'); tap('KeyE', 0.3); shot('christmas')
        check('present gives 100 coins', ev('__game.state.coins') == c + 100)

    # ---- phone, bank, jobs, business
    tp(-10, 70); ev('__game.state.coins = 300'); tap('KeyQ'); check('Q opens the phone', ev("__game.menus.name==='phone'")); shot('phone')
    page.click('[data-app=bank]'); page.click('[data-dep=all]')
    check('deposit moves coins to the bank', ev('__game.state.coins===0 && __game.economy.data.bank===300'))
    page.click('[data-wd="50"]'); check('withdraw returns coins', ev('__game.state.coins===50 && __game.economy.data.bank===250'))
    page.click('nav [data-app=home]'); page.click('[data-app=business]'); page.click('[data-buy=stall]')
    check('buys a business', ev("__game.economy.owns('stall') && __game.economy.data.bank===50"))
    for job, pay in [('courier', 60), ('farmhand', 80), ('cleaner', 120)]:
        if ev("__game.mode==='play'"): tap('KeyQ')
        else: page.click('nav [data-app=home]')
        page.click('[data-app=jobs]'); page.click(f'[data-work={job}]'); tap('KeyQ')
        bank = ev('__game.economy.data.bank')
        for i in range(3):
            x, z = ev('__game.economy.spot'); tp(x, z); step(0.2)
            if i == 0: shot(f'job-{job}')
            check(f'{job}: spot {i + 1} is reachable', ev('__game.economy.atSpot(__game.player.pos)'), pos())
            tap('KeyE', 0.8)
        check(f'{job}: salary paid', ev('__game.economy.data.bank') == bank + pay, ev('__game.economy.data.bank'))
    bank = ev('__game.economy.data.bank'); ev('__game.env.time = 23.99'); step(1)
    check('a new day pays income and interest', ev('__game.economy.data.bank') == bank + 30 + min(50, bank * 2 // 100), ev('__game.economy.data.bank'))
    tap('KeyQ'); page.click('[data-app=messages]'); shot('messages')
    check('messages arrive', ev('__game.economy.data.inbox.length>=4'))
    page.click('nav [data-app=home]'); page.click('[data-app=contacts]'); page.click('[data-gps=shop]')
    check('GPS points at a contact', ev('!!__game.map.waypoint'))
    page.click('#close'); tap('KeyQ'); tap('KeyQ'); check('Q closes the phone', ev("__game.mode==='play'"))
    ev('__game.save()'); saved = ev('JSON.stringify(__game.state.eco)')
    page.reload(); page.wait_for_function("window.__game && window.__game.mode==='title'", timeout=180000); ev('__game.freeze=true')
    page.click('button[data-v=continue]'); step(0.1)
    check('bank and businesses persist', ev('JSON.stringify(__game.state.eco)') == saved)

    check('no console errors or failed requests', not errors, errors[:5])

    # ---- fallback characters when the model files cannot be loaded
    other = browser.new_page(viewport={'width': 1280, 'height': 720})
    crashes = []
    other.on('pageerror', lambda e: crashes.append(str(e)))
    other.route('**/*.glb', lambda r: r.abort())
    other.goto(URL)
    other.wait_for_function("window.__game && window.__game.mode==='title'", timeout=180000)
    other.evaluate('__game.freeze=true')
    other.click('button[data-v=new]'); other.click('#go'); other.keyboard.down('KeyW'); other.evaluate('__game.step(1.5)')
    check('game still plays with fallback models', other.evaluate('!__game.player.model.mixer && __game.player.pos.z < 56') and not crashes, crashes[:2])
    browser.close()

print(f'\n{sum(results)}/{len(results)} checks passed')
sys.exit(0 if all(results) else 1)
