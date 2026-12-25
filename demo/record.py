"""Plays a short tour of the game and saves it frame by frame."""
import shutil, subprocess, time, datetime
from playwright.sync_api import sync_playwright

FPS = 10
OUT = 'demo/frames'
subprocess.run(['mkdir', '-p', OUT], check=True)
n = 0

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    page.clock.install()
    page.goto('http://localhost:4173')
    page.wait_for_function("window.__game && window.__game.mode==='title'", timeout=180000)
    ev = page.evaluate
    ev('__game.renderer.setAnimationLoop(null)')
    page.clock.pause_at(datetime.datetime.now() + datetime.timedelta(seconds=30))

    def caption(text):
        ev("""t=>{let c=document.getElementById('cap'); if(!c){c=document.createElement('div');c.id='cap';
          c.style.cssText='position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:999;background:#000c;color:#fff;font:600 20px sans-serif;padding:9px 18px;border-radius:10px;white-space:nowrap;pointer-events:none';
          document.body.appendChild(c)} c.textContent=t}""", text)

    def film(secs):
        global n
        for _ in range(int(secs * FPS)):
            ev(f'__game.step({1/FPS - 0.001}, {1/30}); __game.renderer.render(__game.scene, __game.rig.camera)')
            page.clock.run_for(1000 // FPS)
            page.screenshot(path=f'{OUT}/{n:05d}.jpg', type='jpeg', quality=85)
            n += 1

    def tap(key, secs=1.0):
        page.keyboard.press(key); film(secs)

    def click(sel, secs=1.0):
        page.click(sel); film(secs)

    def tp(x, z, yaw):
        ev(f'(()=>{{const g=__game; g.player.place({x},null,{z},{yaw}); g.rig.snap({yaw})}})()')

    caption('Adventure Quest - new features'); film(3)
    click('button[data-v=new]', 1.5); click('.card[data-v=rogue]', 1); click('#go', 1)
    tap('Enter', 1.5)

    caption('1. Adopt Biscuit the puppy (E)')
    tp(5, 55.8, 0); film(2); tap('KeyE', 2)
    ev('__game.rig.snap(3.14159)'); page.keyboard.down('KeyW'); film(2.5); page.keyboard.up('KeyW'); film(2)

    caption('2. Christmas tree: open your present (E)')
    tp(11, 51.6, 0); film(3); tap('KeyE', 3)

    caption('3. Buy a fishing rod from the shop')
    ev("__game.openModal(()=>__game.menus.shop('Nila', ['bread','water','rod']))"); film(2)
    click('.item[data-v=rod]', 2); click('#done', 0.5)

    caption('4. Equip the rod (I)')
    tap('KeyI', 1.5); click('[data-use=rod]', 2); tap('KeyI', 0.5)

    caption('5. Fishing: cast, wait for the bite, reel in')
    z = ev("(()=>{const t=__game.terrain;for(let z=342;z<440;z+=0.5){if(t.water(16,z+4)-t.height(16,z+4)>0.3 && t.water(16,z)-t.height(16,z)<0.5) return z}})()")
    tp(16, z, 0); film(1.5)
    for _ in range(2):
        ev('__game.input.mouse.click=true'); film(1)
        ev('__game.fishing.line.wait=1.5'); film(2.2)
        ev('__game.input.mouse.click=true'); film(2)

    caption('6. Sell your catch to Old Koa')
    ev("__game.openModal(()=>__game.menus.shop('Old Koa', ['rod','water','bread']))"); film(2)
    click('#sell', 2); click('#done', 0.5)

    caption('7. Fast travel from the map (M)')
    tap('KeyM', 2.5); click('[data-go=village]', 3)

    caption('8. Save a snapshot (O)')
    with page.expect_download():
        tap('KeyO', 2.5)

    caption('Play it: adventure-quest-zdea.onrender.com'); film(3)
    browser.close()

subprocess.run(['ffmpeg', '-y', '-framerate', str(FPS), '-i', f'{OUT}/%05d.jpg', '-c:v', 'libx264', '-crf', '27',
                '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', 'demo/adventure-quest-demo.mp4'], check=True)
