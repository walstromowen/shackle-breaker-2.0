"""
tools/art/stormFrontAssets.py
Storm Front's sound (abilityDefinitions storm_front, which replaced Solar Beam), made from Tempest's so it sits with the other wind spells but is
its own: frontend/src/assets/audio/sfx/abilities/insight/storm_front.mp3, Tempest's roar pitched down with Gust's blast, slowed, breaking in
after a second.
(Its icon and its battle sheet were drawn here once; they are PixelLab art now: tools/art/abilityIcons.py, tools/art/abilityEffectSheets.py.)

    python3 tools/art/stormFrontAssets.py
"""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]
SFX_DIR = ROOT / 'frontend/src/assets/audio/sfx/abilities/insight'


def main():
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(SFX_DIR / 'tempest.mp3'), '-i', str(SFX_DIR / 'gust.mp3'), '-filter_complex',
                    '[0]asetrate=44100*0.8,aresample=44100,volume=1.1[a];[1]asetrate=44100*0.85,aresample=44100,adelay=1100|1100,volume=1.2[b];'
                    '[a][b]amix=inputs=2:duration=longest:normalize=0', '-ar', '44100', str(SFX_DIR / 'storm_front.mp3')], check=True)
    print('storm front: storm_front.mp3')


if __name__ == '__main__':
    main()
