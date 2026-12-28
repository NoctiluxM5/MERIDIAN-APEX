"""Build private Windows x64 previews on Linux. Never publish a release."""
import hashlib, os, shutil, subprocess, sys, zipfile, json, tempfile, struct
from pathlib import Path
from importlib.util import find_spec

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
OUT = ROOT/'dist'
WORK = ROOT/'build'
BASE = 'MERIDIAN-1.6.0-LIVE-win-x64.zip'
PIN = '02e11f3ddbf6191eaf0a93f26c64cbb1b37ab57ee5d586118ddee1af9848a49f'
APP = Path('runtime/resources/app')
HUD = 'MERIDIAN-HUD-Setup.exe'
LAUNCH = 'MERIDIAN APEX.exe'
if not __debug__:
    raise RuntimeError('Do not disable checks with -O')
os.environ.update(PYTHONDONTWRITEBYTECODE='1',GOTOOLCHAIN='local',CGO_ENABLED='0')

def run(*args,cwd=ROOT):
    subprocess.run(args,cwd=cwd,check=True)

def digest(p):
    with p.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def runtime(dest):
    source = os.environ.get('APEX_RUNTIME')
    if not source:
        base = WORK/BASE
        if not base.exists():
            run('curl','-fLsS','--retry','3','-o',base.with_suffix('.part'),
                'https://github.com/NoctiluxM5/MERIDIAN/releases/download/v1.6.0/'+BASE)
            base.with_suffix('.part').replace(base)
        if digest(base)!=PIN:
            raise ValueError('Unexpected runtime archive. Check the file in build/')
        archive = zipfile.ZipFile(base)
        prefixes = [s[:-len('MERIDIAN.exe')] for s in archive.namelist()
                    if s.endswith('runtime/MERIDIAN.exe')]
        assert len(prefixes)==1,prefixes
    for line in Path('tools/runtime.sha256').read_text().splitlines():
        sha,name = line.split('  ')
        p = dest/name
        p.parent.mkdir(parents=True,exist_ok=True)
        if source:
            shutil.copyfile(Path(source)/name,p)
        else:
            with archive.open(prefixes[0]+name) as a,p.open('wb') as b:
                shutil.copyfileobj(a,b)
        assert digest(p)==sha,name
    if not source:
        archive.close()

def compile_all(root):
    zig=Path(find_spec('ziglang').origin).parent/'zig'
    src=root/'Sources/bridge'
    cc=[zig,'cc','-target','x86_64-windows-gnu','-std=c11','-Os','-s','-Wall','-Wextra','-Werror']
    run(*cc,'ACBridge.c','-o',root/APP/'ACBridge.exe','-lwinmm',cwd=src)
    res=root/'Launcher.res'
    run(zig,'rc','/fo',res,'Launcher.rc',cwd=src)
    run(*cc,'Launcher.c',res,'-Wl,--subsystem,windows','-lshell32','-luser32',
        '-o',root/LAUNCH,'-lwinmm',cwd=src)
    res.unlink()
    run('env','GOOS=windows','GOARCH=amd64','go','build','-trimpath',
        '-ldflags=-s -w','-o',HUD,'Setup.go',cwd=root/'HUD')

def test(root):
    suites=sorted((root/'Sources').glob('*.cjs'))
    assert len(suites)>=8 and all(p.name.endswith('.test.cjs') for p in suites)
    report=subprocess.run(['node','--test','--test-reporter=tap',*suites],
                          cwd=root,stdout=subprocess.PIPE,text=True)
    print(report.stdout,flush=True)
    report.check_returncode()
    import re
    counts=dict(re.findall(r'^# (tests|pass|skipped|todo) (\d+)$',report.stdout,re.M))
    assert int(counts['tests'])>=98 and counts['pass']==counts['tests'],counts
    for s in ('Sources/bridge/test.py','Sources/bridge/integration_test.py','HUD/tests/replay.py'):
        run(sys.executable,s,cwd=root)

def audit(p,desktop):
    hud=p/'HUD'
    payload=hud/'apps/lua/MERIDIAN_APEX'
    embedded=(hud/HUD).read_bytes()
    assert len(list(payload.iterdir()))==8
    for q in payload.iterdir():
        assert q.read_bytes() in embedded,q.name
    assert '0.1.0-preview.5.2' in (payload/'manifest.ini').read_text()
    assert not (p/'runtime').exists() if not desktop else (p/APP/'main.cjs').is_file()
    expected=[hud/HUD]
    if desktop:
        expected.extend((p/LAUNCH,p/'runtime/MERIDIAN.exe',p/APP/'ACBridge.exe'))
        for dep in ['qrcode-terminal','ws']:
            assert (p/APP/'node_modules'/dep/'LICENSE').is_file()
    assert set(p.rglob('*.exe'))==set(expected)
    for exe in expected:
        with exe.open('rb') as f:
            assert f.read(2)==b'MZ'
            f.seek(60)
            offset=struct.unpack('<I',f.read(4))[0]
            f.seek(offset)
            assert f.read(6)==b'PE\0\0d\x86'
    files=sorted(q for q in p.rglob('*') if q.is_file() and q.name!='SHA256SUMS.txt')
    for q in files:
        assert not q.is_symlink(),q.relative_to(p)
        assert q.name not in ('view.json','remember.json','.env'),q.relative_to(p)
        assert q.suffix not in ('.tmp','.pyc','.log'),q.relative_to(p)
    assert len(files)==len({str(q).casefold() for q in files})
    return ''.join(digest(q)+'  '+q.relative_to(p).as_posix()+'\n' for q in files)

def pack(p,desktop,tmp):
    sums=audit(p,desktop)
    (p/'SHA256SUMS.txt').write_text(sums)
    out=tmp/(p.name+'.zip')
    with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
        for f in sorted(p.rglob('*')):
            if f.is_file():
                z.write(f,f.relative_to(p.parent))
    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None
        z.extractall(tmp/'unpacked')
    check=tmp/'unpacked'/p.name
    if desktop:
        test(check)
    else:
        run(sys.executable,'HUD/tests/replay.py',cwd=check)
    assert audit(check,desktop)==sums==(check/'SHA256SUMS.txt').read_text()
    out.with_suffix('.zip.sha256').write_text(digest(out)+'  '+out.name+'\n')
    print('Verified',out.name,out.stat().st_size,flush=True)

def main():
    OUT.mkdir(exist_ok=True)
    WORK.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=WORK) as d:
        tmp=Path(d)
        desktop=tmp/'MERIDIAN-APEX-Desktop-P5-R2-win-x64'
        hud=tmp/'MERIDIAN-APEX-HUD-P5-R2-win-x64'
        for p in (desktop,hud):
            p.mkdir()
            for name in ('LICENSE','NOTICE','TRADEMARK.md','THIRD_PARTY.md'):
                shutil.copy(name,p)
        for name in ('README.md','README.zh-CN.md','README-中文.txt','实测记录.txt'):
            shutil.copy(name,desktop)
        for name in ('Sources','HUD','docs'):
            shutil.copytree(name,desktop/name,ignore=shutil.ignore_patterns('__pycache__','*.exe'))
        app=desktop/APP
        shutil.copytree('app',app,ignore=shutil.ignore_patterns('node_modules','*.exe'))
        tape=','.join(p.read_text().strip()[1:-1].replace('\n','') for p in sorted(Path('fixtures').glob('drive-*.json')))
        assert len(json.loads('['+tape+']'))==15360
        js=app/'renderer/v5/apex.js'
        marker='/* P5_R2_DRIVE */[]'
        assert js.read_text().count(marker)==1
        js.write_text(js.read_text().replace(marker,'['+tape+']'))
        print('Renderer SHA256',digest(js),flush=True)
        if os.getenv('APEX_MODULES'):
            shutil.copytree(os.environ['APEX_MODULES'],app/'node_modules')
        else:
            run('npm','ci','--no-bin-links','--ignore-scripts','--no-audit','--no-fund',cwd=app)
        compile_all(desktop)
        shutil.copytree(desktop/'HUD',hud/'HUD')
        shutil.copy('docs/HUD.md',hud/'README.md')
        pack(hud,False,tmp)
        runtime(desktop/'runtime')
        pack(desktop,True,tmp)
        for q in tmp.glob('*.zip*'):
            q.replace(OUT/q.name)

if __name__=='__main__':
    main()
